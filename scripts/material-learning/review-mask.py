"""Native editable review-mask IO. No automatic labels or source mutations."""
from pathlib import Path
import cv2
import numpy as np

LABELS=("wood","stone","vegetation","cloth","metal","ceramic","out-of-scope")
# Same colors as the research boards, deliberately distinct and exact.
COLORS=np.array([[184,122,66],[125,145,166],[75,184,89],[208,105,152],[97,178,216],[232,164,88],[91,94,105]],np.uint8)

def export_mask(path:Path, labels:np.ndarray):
    if labels.ndim!=2 or labels.dtype!=np.uint8 or not np.isin(labels,[0,1,2,3,4,5,6,255]).all():
        raise ValueError("Invalid label array")
    if path.exists():raise FileExistsError(path)
    mask=np.zeros((*labels.shape,4),np.uint8);known=labels<7
    mask[known,:3]=COLORS[labels[known]];mask[known,3]=255
    if not cv2.imwrite(str(path),cv2.cvtColor(mask,cv2.COLOR_RGBA2BGRA)):raise OSError(path)

def import_mask(path:Path,source:np.ndarray):
    raw=cv2.imread(str(path),cv2.IMREAD_UNCHANGED)
    if raw is None or raw.dtype!=np.uint8 or raw.shape!=source.shape or raw.ndim!=3 or raw.shape[2]!=4:raise ValueError("Mask must be a native RGBA image at the source size")
    image=cv2.cvtColor(raw,cv2.COLOR_BGRA2RGBA)
    alpha=image[...,3]
    if not np.isin(alpha,[0,255]).all():raise ValueError("Mask alpha must be binary")
    known=alpha==255
    if np.any(known&(source[...,3]!=255)):raise ValueError("Cannot label transparent or partial source pixels")
    labels=np.full(alpha.shape,255,np.uint8)
    for i,c in enumerate(COLORS):labels[known & np.all(image[...,:3]==c,axis=2)]=i
    if np.any(known&(labels==255)):raise ValueError("Only approved exact material RGB colors allowed; unknown is transparent")
    if not known.any():raise ValueError("Empty material mask")
    return labels
