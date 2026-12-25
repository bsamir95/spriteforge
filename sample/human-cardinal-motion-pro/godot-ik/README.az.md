# Godot-da canlı IK — məhdud, redaktə olunan insan pilotu

Bu, əvvəlki [FK pilotu](../../human-hybrid-godot-pilot/README.az.md) üzərinə **ayrı sınaqdır**; əsas PNG/JSON ixracını, source project-i və core alətlərini dəyişmir. Giriş: əvvəlki native insan action-pack arxivindəki `77ebc419-f80`, sağ görüntü, 32×32. Yalnız aşağıdakı real müəllif klipləri:

| Klip | Kadr | Ms |
| --- | ---: | ---: |
| floor-pickup | 7 | 1110 |
| floor-putdown | 5 | 780 |
| carry-idle | 4 | 720 |
| carry-walk | 8 | 1000 |

## Necə işləyir?

- Godot-un [TwoBoneIK](https://docs.godotengine.org/en/stable/classes/class_skeletonmodification2dtwoboneik.html) və [modifier stack](https://docs.godotengine.org/en/stable/classes/class_skeletonmodificationstack2d.html) eksperimental API-dir. Bu pilot həmin resursların hazır imkanını tam SpriteForge müqaviləsi kimi təqdim etmir: yerli segment uzunluğu animasiya oluna bilər, hədəf başqa sümüyün yerli koordinatında ola bilər və ikinci əl birinci əlin istiqamətini izləyə bilər.
- `actor.tscn`: 16 real Bone2D, 26 ayrı Sprite2D, 103 native cel PNG. `LiveIK` altında 16 `FK_*` input və dörd `IK_*` hədəf var. AnimationPlayer açarları məhz bu xam müəllif inputlarının position/rotation/active/reference_index/align dəyərlərini saxlayır. Həll edilmiş Bone2D rotasiyaları animasiyaya bake edilmir; 24/24 kadrda canlı analitik həll işləyir. Skelet valideyn ardıcıllığı və asılılıqlar hər dəfə hesablanır.
- `reference_index = -1`: hədəfin position-u native canvas nöqtəsidir; 0 və yuxarı: müvafiq sümüyə nisbi ofset. `align` ikinci əli istinadın bucağında saxlayır. Nisbi hədəfin position-u Inspector-da redaktə edilir (bu pilot onun üçün vizual drag manipulyatoru vermir). Dörd IK zənciri və FK inputları uzaq Inspector-da dəyişilə bilər. Oyun işləyərkən solver avtomatik işləyir. Editor-only `@tool` solver, editor plugini və iki tərəfli layihə roundtrip deyil.
- Əlçatmaz hədəf, sıfır segment, dövrə və qeyri-uyğun topologiya olduqda həll hazırlanmır və əvvəlki Bone2D transformları saxlanır; bu, istənilən timeline inputunun valid olması demək deyil. Son xətanı `last_error` göstərir. Mənbə rig-də rotation limits olmadığı üçün hazır pilot həmin halda fail-closed edir. Mesh/çəki, güzgü, qismən alpha, qeyri-normal blend və əlavə attachment sistemi scope-dan kənardır.

## Faktiki dəlillər

Godot 4.8 həqiqi X11/OpenGL 4.5 llvmpipe framebuffer; 24 unikal/24 occurrence, 24 576 müqayisə edilmiş RGBA pikselində 0 fərq. Bütün 4 faktiki klip sonu/dövr keçidi dəqiqdir, 384 oynaq: maksimum mövqe fərqi 0.0000026974 px; 92 IK təmas nöqtəsi: maksimum eyni; 19 nisbi istiqamət: maksimum 0.0000001491 rad. Müstəqil Pillow PNG raw byte müqayisəsi ayrıca təsdiqləyib. Yeni rəsm çəkilməyib.

Canlı 27-ci kadr əsas əl world Y+1px dəyişdirildi: 23 görünən piksel fərqli, ayrı SpriteForge native referansı ilə 0 fərq. Nisbi ikinci əl X+1px: 5 fərqli piksel, 0 referans fərqi. İki sınaqda ayaq mövqeləri dəqiq saxlanılır, geri çevrilmə byte-exact. Əlçatmaz [500,500] hədəfi rad olunur və əvvəlki render dəyişmir. Bu, qutunun rəsm qatının avtomatik əl ilə hərəkəti və ya oyun dünyasında fiziki ayaqqabı təması deyil. Orijinal mənbə arxivi və project dəyişməyib. Bədii premium iddia edilmir.

## Təkrar icra

Repo kökündən Node 24, Godot 4.8 və müstəqil PNG QA üçün Python/Pillow:

```sh
bash sample/human-cardinal-motion-pro/godot-ik/run.sh ../SpriteForge-Editable-Action-Pack.zip output/human-ik-replay
```

Həqiqi framebuffer üçün non-headless ekran vacibdir. Yalnız izolə edilmiş CI/container və Xorg dummy olduqda `SF_ISOLATED_XORG=1` istifadə edilə bilər. ZIP içində `project.godot`-u Godot ilə açın; F6/F5 işə salmaqla başlanğıc pose göstərilir. Timeline klipləri AnimationPlayer-da, canlı `LiveIK` inputları isə runtime-da saxlanır; təkrar test `godot --path <unpack> --rendering-method gl_compatibility --script verify.gd` ilə mümkündür (import əvvəl). Bu hələ production exporter deyil. Source-only pilot, ZIP və şəkillər output-dadır.
