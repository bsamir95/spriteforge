# Canlı xəritə — 25 dekabr

**Ayrı istiqamət:** work/living-map-pro, baza 3658d71541887dab55db68c6ba68ab4bf20b2ff5. Personaj üzrə yeni chop işləri work/human-animation-next-də qalır. Main/release/push yoxdur.

| İş | Həqiqi nəticə | Dürüst məhdudiyyət |
|---|---|---|
| Dar çay axını | Əvvəl 16px çay 6 eyni kadr verirdi; 6 fərqli kadr, 10 qısa hərəkət yolu, 40 namizəd piksel. Maskanın kənarında 0 dəyişiklik. | Bu authored world motion işidir; tam canlı Scene Editor autotile su sisteminə hələ çevrilməyib. Əvvəlki sahil/dayaz su/körpü art-ı dəyişməyib. |
| Külək və kəpənək | 3 fərqli orijinal native prop: toxumlu ot, kiçik mavi kəpənək (qanad + lokal uçuş qövsü), bürünc külək zəngi; 24 native kadr, 6 müxtəlif fazalı instansiya. | Fiziki külək/avtonom fauna deyil; boş bataqlıq səhnəsi premium deyil. |
| Yay → gec payız | 2 fərqli quru qamış, solmuş və cırılmış su zanbağı; 7 səhnə obyektinin native forması dəyişir. 22 əvvəlki asset, 60 blok, su və atlas eynidir. Dəyişən 2 435 piksel yalnız dəyişilən prop sahəsində. | Geniş fəsil təqvimi, bütün map materiallarının dəyişməsi, qar/donma hələ yoxdur. |
| Animasiya olan xəritədə statik fırça | Əvvəllər animasiya prop-u olan səhnədə bütün statik brush bloklanırdı. Mövcud animasiya/faza/anchor dəyişmədən yeni statik prop çəkilir; preview, save, reopen və Undo eyni. | Animasiyalı asset birbaşa statik brush üzvü hələ deyil; variant fırçası, carry/field məhdudiyyətləri qüvvədədir. |

## Yoxlama

- **47/47** birləşmiş fokus reqressiya, 0 fail/skip — waterway, world motion/bridge/waterfall, scene animated props, browser/SDK provider contract, static brush, variant, scene walk və building placement. Tam repository suite bu branch-da təkrar edilməyib.
- Dar çay: 16px hər iki art reviziyası və istiqamət, 24/48px legacy atlas/routing mask byte-exact; actual Godot 4.8 6 frame/717ms, 256 gediş addımı. Python actual mask və loop.
- Canlı dekor: Godot real 160 process tick, 145 boundary, 1830 texture/anchor/Y-sort; actual Phaser bütün 48 frame occurrence/6 instansiya/wrap, 132 boundary, canvas nümunələri; Python 24/24 authored frame və 48/48 exported RGBA.
- Statik brush: browser EN1440 və AZ390 actual preview/save/Undo, animasiya mənbəsində 14 kadr unchanged. Yeni brush müqaviləsinin test-only deyil, faktiki UI tətbiqi var.
- Yay/payız: source native replay hash exact, Godot real production scene 192 cell və 14 props/anchor, 22 əlçatan blocked terrain + 4 world edge; Phaser production startup 192 cell/14 props/60 blocked exact. Representative ümumi checker-in path endpoint və solid prop footprint şərti bu bataqlıq fixture-də yoxdur, ona görə məqsədli runtime proof əlavə edildi, yoxlamalar zəiflədilmədi.

## İstinad

[Slynyrd – Water in Motion](https://www.slynyrd.com/blog/2018/10/12/pixelblog-10-water-in-motion), [Plant Life](https://www.slynyrd.com/blog/2019/3/7/pixelblog-15-plant-life), [Motion Cycles](https://www.slynyrd.com/blog/2020/1/23/pixelblog-25-motion-cycles), [Butterfly Conservation – blue butterflies](https://butterfly-conservation.org/sites/default/files/2020-05/Blue%20butterflies.pdf), [USDA Typha guide](https://plants.usda.gov/DocumentLibrary/plantguide/pdf/pg_tyla.pdf), [RHS waterlilies](https://www.rhs.org.uk/plants/waterlilies/growing-guide), [Tiled animated tile editor](https://doc.mapeditor.org/en/stable/manual/editing-tilesets/). Yalnız prinsiplər və bioloji formalar; third-party sprite köçürülməyib.

## Növbəti real iş

1. World water motion və Scene Editor tilemap arasında açıq ownership müqaviləsi: shallow/deep/shore maska, bridge collision, canlı kadrlar. Köhnə qum zolağı ilə palçıqlı bankın uyğunsuzluğunu ayrıca həll et.
2. Yollar və təbii sahillər saxlanmaqla eyni map arasında fəsil variantları və material sinxronizasiyası, sonra real terrain mövsüm keçidi. Qar, payız yarpağı, bitki fenologiyası üçün yeni native proof.
3. Animasiyalı prop brush üzvlərinin explicit clip/phase, spacing, collision və Undo semantikası; mövcud static brush-u pozmadan.
4. Şəkil cəhətdən böyük boş palçıq, repetitiv tekstura və sərt grid sahili premium deyil. Bunu dekorun uğurlu texniki animasiyası ilə qarışdırma.
