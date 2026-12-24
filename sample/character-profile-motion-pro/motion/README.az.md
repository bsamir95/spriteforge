# Native body-profile motion study — dondurulmuş namizəd

Mənbə 24 dekabr təsdiqlənmiş **ilkin static V6** bədən prototipləridir. Eyni PNG-ni fırlatmaq və ya kiçik sprite-ı böyütmək əvəzinə per-profile joint recipe və native row-cluster cels işlənib. Existing SpriteForge `skeleton.pose`, `timeline.cel`, `draw.stroke`, `workflow.batch`, `character.duplicate_direction_set`, export və portable import istifadə edilir. Core və köhnə source dəyişmir. Head/Torso/boots/hands original native pixel art olaraq integer translation ilə saxlanır; thigh/shin/upper arm/forearm native cluster-ləri source row enləri və lokal mərkəzlərindən birbaşa çəkilir. Rig pose-ları inspect edilə bilir və cels redaktə olunur. Bu **3D rigid-bone claim deyil**; ekrana proyeksiya olunan qısalma var.

## Ölçü və sürət

| Profil | Canvas | Idle | Walk | Sürət |
|---|---|---|---|---|
| compact-1x1 | 16×16 | 2×350 ms | 4×140 ms | 7.142857px/s |
| adult-1x2 | 16×32 | 2×350 ms | 8×100 ms | 10px/s |
| adult-2x2 | 32×32 | 2×350 ms | 8×100 ms | 10px/s |
| lean-2x2 | 32×32 | 2×350 ms | 8×100 ms | 10px/s |

Dörd cardinal view, mannequin/dressed eyni phase contract. Space/side foot offset depth effect retained; support pose frame onset 1 native pixel world displacement/frame. Compact əvvəlki 3 unique side Walk-dan 4 unique native pose; bütün digər Walk 8 distinct. Idle0 qəbul olunmuş neutral PNG exact; Idle1 bir native upper-body breathing offset.

## Sübut (frozen outputs)

- `proof.json`: 4 profil × iki mode və dörd yön = 288 real kadr, 224 Walk + 64 Idle.
- `qa/independent-proof.json`: 64 source asset bütün layer/rig metadata (import zamanı yeni projectId sahəsi istisna), 288 animated duplicate PNG, 288 Direction ZIP atlas crop (native pixels və meta), 32 Idle0 neutral exact.
- 288/288 original palette, binary alpha, positive margins; 0 kənar toxunması, 0 detached 8-connected components, 0 missing boot layer.
- Tam görünən 184 support sample frame onset 0px drift. 40 side support samples far sole partially occluded/fully hidden və **ölçülə bilmədi**. Compact side hər yön üzrə bir rear boot fully occluded (lay silinməyib); ön/arxa Walk-da hər iki boot görülür. Ölçü yalnız fully-visible sole intervals, sub-frame contact iddiası yoxdur.
- Four editable `.spriteforge` project, per-mode Direction ZIP, actual native sheets 1×/4× and actual Walk GIF exports. Static input and authored output separated.
- İlk preview-də frontal left/right arm placement qeyri-bərabər görünürdü; source actual row centers based correction before final technical replay. **Son user visual feedback**: əl/gövdə ayrımı və pixel material detalları kifayət deyil. 32px broad/lean forearm-lar çox yaxın/örtüşür. Candidate visual approval verilməyib; bu deliverable texniki motion/evidence baseline kimi dondurulub. Sonrakı neutral arm/material correction ayrıca workstream-dir. Bu body profile motion proof-u bədii premium səviyyə elan etmir.

Mövcud dondurulmuş nəticəni yoxla:
```sh
node sample/character-profile-motion-pro/motion/qa/check.mjs
```

Rebuild yalnız scratch clone-də (duplicate asset IDs və yeni project hash yaradır):
```sh
node sample/character-profile-motion-pro/motion/replay.mjs all
```

Bu script test proof-u mutasiya etmir, yalnız yeni output qovluğunda export verir; user source project fayllarını dəyişdirmir.
