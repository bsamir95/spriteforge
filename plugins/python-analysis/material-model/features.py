"""Native per-pixel features shared by the training and inference implementations."""
import cv2
import numpy as np

cv2.setNumThreads(1)


def features(rgba):
    rgb = rgba[..., :3].astype(np.float32) / 255.0
    alpha = (rgba[..., 3] > 0).astype(np.float32)
    lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB)
    lab = lab / np.array([100, 128, 128], dtype=np.float32)
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    hue = hsv[..., 0] * np.pi / 180
    channels = [rgb, lab, np.stack([np.sin(hue) * hsv[..., 1], np.cos(hue) * hsv[..., 1], hsv[..., 1], hsv[..., 2]], axis=2)]
    for size in (3, 7):
        weight = cv2.boxFilter(alpha, -1, (size,size), normalize=False, borderType=cv2.BORDER_CONSTANT)
        weight = np.maximum(weight, 1)[..., None]
        def sum_near(x):
            return cv2.boxFilter(x * alpha[...,None], -1, (size,size), normalize=False, borderType=cv2.BORDER_CONSTANT)
        mean = sum_near(lab) / weight
        std = np.sqrt(np.maximum(sum_near(lab**2)/weight - mean**2, 0))
        channels += [mean, std, lab-mean]
    # Distance to alpha edge, never a manually supplied contour or label.
    distance = cv2.distanceTransform(np.pad(alpha.astype(np.uint8),1),cv2.DIST_L2,3)[1:-1,1:-1]
    channels.append(np.minimum(distance,8)[...,None]/8)
    return np.concatenate(channels,axis=-1).astype(np.float32)


def probabilities(x, model):
    x = (x - np.asarray(model['mean'],dtype=np.float32))/np.asarray(model['scale'],dtype=np.float32)
    for layer in model['layers']:
        x = x @ np.asarray(layer['weights'],dtype=np.float32) + np.asarray(layer['bias'],dtype=np.float32)
        if layer['activation']=='relu':
            x=np.maximum(x,0)
    x -= x.max(axis=-1,keepdims=True)
    x=np.exp(x)
    return x/x.sum(axis=-1,keepdims=True)
