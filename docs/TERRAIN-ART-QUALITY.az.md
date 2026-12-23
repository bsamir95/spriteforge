# Terrain World: vizual qəbul qaydaları

Məqsəd: cığır, rampa və qaya fasadı real oyun miqyasında oxunaqlı,
təbii və vahid üslubda görünsün. Renderin texniki olaraq keçməsi təkbaşına
vizual qəbul deyil. İstinadlar yalnız prinsiplər üçündür; hazır piksellər
və ya üçüncü tərəfin assetləri istifadə edilmir.

## İstinadlar

- [SLYNYRD, Top Down Tiles](https://www.slynyrd.com/blog/2019/8/27/pixelblog-20-top-down-tiles):
  sakit sahələr, tutarlı piksel qrupları, məhdud rəng və təkrarlanmayan tekstura.
- [SLYNYRD, Top Down Tiles Part 2](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2):
  üzvi torpaq keçidləri, bucaqlı və ön qaya səthinin əlaqəsi, istiqamətli yığcam kölgə.
- [Kenmi, Cute Fantasy dağ və mağara materialları](https://kenmi-art.itch.io/cute-fantasy-rpg/devlog/676246/cute-fantasy-update-2-ups-and-downs-update):
  material variasiyası və oyun mühitində üslub bütövlüyü.
- [Stardew Valley rəsmi görüntüləri](https://www.stardewvalley.net/media/):
  oyun miqyasında kontrast, material ayrımı və oxunaqlıq üçün vizual istinad.

## Qəbul meyarları

Eyni resept, seed, ölçü və kamera ilə A/B: 1× və nearest-neighbor 2×.
Əlavə əvvəldən görülməmiş hündürlük/iz variantı. Hər bölmə müstəqil
0–10 ekspert qiymətləndirməsi (subyektiv, avtomatik test deyil):

- Kontur və materialın təbiiliyi: 40%.
- Dərinlik, işıq, kölgə: 25%.
- Uclar, kəsişmələr və səthlərin əlaqəsi: 20%.
- Oyun ölçüsündə oxunaqlıq: 15%.

Qəbul üçün heç bir texniki geriləmə olmamalıdır:
köhnə reseptlərin piksel heşləri, hündürlük, marşrut qrafı,
su/körpü pikselləri, kolliziya və fayl saxlama davranışı qorunur.
Yeni üslub seçilə bilən variantdır. Qiymət 8.5-dən yuxarı olduqda
daha çox dəyişiklik məcburi deyil; bundan aşağı nəticə gizlədilmir,
konkret qalan çatışmazlıq yazılır. Bal rəqəmi süni artırılmır.
