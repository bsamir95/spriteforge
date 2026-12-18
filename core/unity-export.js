export function unityManifest(clips, image, pixelsPerUnit) {
  return {
    schemaVersion: 1,
    width: image.w,
    height: image.h,
    pixelsPerUnit,
    clips: clips.map((clip) => ({
      ...clip,
      frames: clip.frames.map((frame) => {
        const [x, y, w, h] = frame.rect
        const [px, py] = frame.pivot
        return { ...frame, rect: [x, image.h - y - h, w, h], pivot: [px, 1 - py] }
      }),
    })),
  }
}

export const unityPlayer = `using System;
using System.Collections.Generic;
using UnityEngine;

namespace Spriteforge
{
    [DisallowMultipleComponent]
    [RequireComponent(typeof(SpriteRenderer))]
    public sealed class SpriteforgePlayer : MonoBehaviour
    {
        [Serializable] public sealed class Box
        {
            public string name;
            public float x, y, width, height;
        }

        [Serializable] public sealed class Socket
        {
            public string name;
            public float x, y, angle;
        }

        [Serializable] public sealed class Frame
        {
            public string key, @event;
            public int index, ms;
            public float[] rect, pivot, anchor;
            public Box[] hitboxes, hurtboxes;
            public Socket[] sockets;
        }

        [Serializable] public sealed class Clip
        {
            public string name, tag, direction, assetId;
            public bool loop;
            public Frame[] frames;
        }

        [Serializable] private sealed class Pack
        {
            public int schemaVersion, width, height;
            public float pixelsPerUnit;
            public Clip[] clips;
        }

        [SerializeField] private Texture2D atlas;
        [SerializeField] private TextAsset manifest;
        [SerializeField] private string initialClip;
        [SerializeField] private bool playOnStart = true;
        private SpriteRenderer target;
        private readonly Dictionary<string, Sprite> sprites = new Dictionary<string, Sprite>();
        private Pack pack;
        private Clip current;
        private int index;
        private double elapsedMs;
        private bool playing;

        public Clip CurrentClip => current;
        public Frame CurrentFrame => current == null ? null : current.frames[index];
        public bool IsPlaying => playing;
        public event Action<string> Marker;
        public event Action<Clip> Finished;

        private void Start()
        {
            if (!playOnStart || current != null || !Load()) return;
            if (!Play(string.IsNullOrEmpty(initialClip) ? pack.clips[0].name : initialClip))
                Debug.LogWarning("Spriteforge: initial clip was not found.", this);
        }

        private bool Load()
        {
            if (pack != null) return true;
            target = GetComponent<SpriteRenderer>();
            if (atlas == null || manifest == null)
            {
                Debug.LogError("Spriteforge: assign atlas.png and unity.json in the Inspector.", this);
                return false;
            }
            Pack candidate;
            try { candidate = JsonUtility.FromJson<Pack>(manifest.text); }
            catch (ArgumentException error) { Debug.LogError(error.Message, this); return false; }
            if (candidate == null || candidate.schemaVersion != 1 || candidate.width != atlas.width ||
                candidate.height != atlas.height || candidate.pixelsPerUnit <= 0 ||
                candidate.clips == null || candidate.clips.Length == 0)
            {
                Debug.LogError("Spriteforge: invalid manifest or atlas resized by importer; keep its native width and height.", this);
                return false;
            }
            foreach (Clip clip in candidate.clips)
            {
                if (clip == null || string.IsNullOrEmpty(clip.name) || clip.frames == null || clip.frames.Length == 0)
                {
                    Debug.LogError("Spriteforge: invalid clip.", this);
                    return false;
                }
                foreach (Frame frame in clip.frames)
                {
                    if (frame == null || string.IsNullOrEmpty(frame.key) || frame.ms <= 0 ||
                        frame.rect == null || frame.rect.Length != 4 || frame.pivot == null || frame.pivot.Length != 2 ||
                        frame.rect[0] < 0 || frame.rect[1] < 0 || frame.rect[2] <= 0 || frame.rect[3] <= 0 ||
                        frame.rect[0] + frame.rect[2] > atlas.width || frame.rect[1] + frame.rect[3] > atlas.height)
                    {
                        Debug.LogError("Spriteforge: invalid animation frame.", this);
                        return false;
                    }
                }
            }
            pack = candidate;
            return true;
        }

        public bool Play(string name)
        {
            if (!Load()) return false;
            return Begin(Array.Find(pack.clips, clip => clip.name == name));
        }

        public bool Play(string tag, string direction, string assetId)
        {
            if (!Load()) return false;
            return Begin(Array.Find(pack.clips, clip => clip.tag == tag && clip.direction == direction && clip.assetId == assetId));
        }

        public void Stop() { playing = false; }

        private bool Begin(Clip clip)
        {
            if (clip == null) return false;
            current = clip;
            index = 0;
            elapsedMs = 0;
            playing = true;
            Show();
            return true;
        }

        private void Update()
        {
            if (!playing) return;
            elapsedMs += Time.deltaTime * 1000;
            while (playing && elapsedMs >= CurrentFrame.ms)
            {
                elapsedMs -= CurrentFrame.ms;
                if (index + 1 < current.frames.Length) index++;
                else if (current.loop) index = 0;
                else
                {
                    playing = false;
                    Finished?.Invoke(current);
                    return;
                }
                Show();
            }
        }

        private void Show()
        {
            Frame frame = CurrentFrame;
            if (!sprites.TryGetValue(frame.key, out Sprite sprite))
            {
                float[] r = frame.rect, p = frame.pivot;
                sprite = Sprite.Create(atlas, new Rect(r[0], r[1], r[2], r[3]),
                    new Vector2(p[0], p[1]), pack.pixelsPerUnit, 0, SpriteMeshType.FullRect);
                sprites.Add(frame.key, sprite);
            }
            target.sprite = sprite;
            if (!string.IsNullOrEmpty(frame.@event)) Marker?.Invoke(frame.@event);
        }

        public Vector2 LocalFromCanvas(float x, float y)
        {
            Frame f = CurrentFrame;
            if (f == null) throw new InvalidOperationException("Play a Spriteforge clip first.");
            return new Vector2(x - f.rect[2] * f.pivot[0], f.rect[3] * (1 - f.pivot[1]) - y) / pack.pixelsPerUnit;
        }

        private void OnDestroy()
        {
            foreach (Sprite sprite in sprites.Values) Destroy(sprite);
            sprites.Clear();
        }
    }
}
`

export const unityReadme = `Spriteforge Unity runtime bundle
================================
1. Extract under the Unity project's Assets directory (keep SpriteforgePlayer.cs, atlas.png and unity.json).
2. Select atlas.png: Texture Type = Default, Non Power of 2 = None, Max Size at least the atlas's native
   dimensions, Generate Mip Maps off, Filter Mode = Point, Compression = None, Wrap Mode = Clamp.
   Check platform-specific overrides do not resize it. This runtime does not slice via the Sprite Editor.
3. Add SpriteforgePlayer to an empty GameObject. It adds a SpriteRenderer. Assign atlas.png and unity.json
   in the Inspector; Play mode plays the first clip by default or the imported clip name in Initial Clip.
4. Call Play(tag, direction, assetId) to select a clip from code. Use CurrentFrame.hitboxes/hurtboxes/sockets,
   LocalFromCanvas(x,y) for local Unity units, Marker to hear an authored frame event, and Finished for a one-shot.
   Set the renderer material or camera for pixel-art rendering as needed. Boxes in the manifest are data, not
   automatically generated colliders. CurrentFrame exposes box/socket fields only when they were authored.

unity.json atlas rectangles and pivot use Unity's bottom-left convention. Gameplay points and anchor use
the source sprite's top-left canvas coordinates (socket angles clockwise); animations.json and atlas.json
retain Spriteforge's standard top-left conventions. The asset's pivot positions the texture in Unity.
The package is a runtime player, not an Animator Controller or an automatic ScriptedImporter.
`;
