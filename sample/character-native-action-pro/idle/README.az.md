# Native 32×32 — 8 istiqamətli sakit Idle

5 timeline kadrı: original static frame0 (200ms), rest hold380ms, çiyin nəfəs al250ms, sinə1px qalxır460ms, exhale280ms. Dövr1570ms, 3 unikal native silhouette. Orijinal Idle0 və Walk1–8 dəyişmədən saxlanır; yeni kadr9–12 əlavə olur, Idle clip order [0,9,10,11,12]. Eyni baş, üz, saç, boyun, ayaqlar və root. Pure explicit rig keys, əlavə piksel cel override yoxdur. Qol və ovuc nəfəsalma zamanı birlikdə eyni 1px qalxır, dörd anatomik qol linkinin native uzunluğu sabit. İlk fixed-hands variantında forearm/hand link bir piksel uzanırdı, rədd edildi (yalnız visual comparison saxlanılıb). 

Actual `node replay.mjs` 8 linked view source duplicate, `node independent-check.mjs` portable actual reopening:
- 40 native Idle playback kadrı, 160 projected arm segment uzunluğu exact, 360 stationary Head/Hair/Neck/leg layı exact, original source72 və duplicate old72 composites exact.
- 0 yeni edge, 4-connected silhouette; front/back nəfəs zirvəsində 2 enclosed background piksel artır (qaldırılmış ətək/underarm mənfi sahə), qopmuş bədən hissəsi yoxdur. Bu, 1px stilizə edilmiş nəfəs jestidir, tam anatomik nəfəs mesh/3D simulyasiyası deyil.
- `python presentation.py`: labelled 4× board və 8-view GIF (rest hold eyni drawing, 4 sequential images, exact total1570ms). Source native 1× board ayrıca.
- `native-idle.spriteforge`, `native-idle-directional.zip`, `native-idle-godot.zip`, `native-idle-proof.json`, `independent-proof.json`. Original source preserved.

`replay.mjs --fixed-hands` rejected candidate only, final default relaxed whole arm. Bədii nəfəsalma sakit/səlisdir, pro/premium score ayrıca qiymətləndirmədir. Actual runtime root QA; yeni Run və digər hərəkətlər ayrı mərhələdir.
