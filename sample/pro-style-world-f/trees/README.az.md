# Misli Meşə — müəllifin iki yeni ağacı, mövsüm və canlı külək

Məqsəd yeni generator deyil. Orijinal iki fərqli native siluet mövcud asset.create/duplicate, layer.create/update, draw.stroke, workflow.batch, timeline.frame/clip və SDK export ilə çəkilib. **Misli Meşə** opt-in, 42 rəng locked profil, 32 px tile, 1 native pixel, üç-dörddəbir perspektiv, yuxarı-sol işıq/aşağı-sağ kölgə. Kənardan raster/üçüncü tərəf asset kopyası yoxdur.

- **Riverbank elm** 86×94, native ground anchor [41,85], local collision [35,80,12,10]: yay küləyi, gec payız küləyi + ayrıca tökülən yarpaq layı, qışda çılpaq budaqlar + qar və 1px terminal budaq küləyi, ayrıca qırılmış gövdə. Eyni kök/gövdə və major limb materialı; qırılmış variantda üst budaq layı gizlənir, yox edilmir.
- **Windward pine** 52×102, native ground anchor [25,93], local collision [21,88,8,10]: yay və qarlı eyni iynə gövdəsi; yuxarı və yan iynə ucları fərqli fazada yalnız 1–2px əyilir. Qarın hərəkətli qatı ayrı native cels, eyni ucların üzərində; hərəkətli qarın 1455 opaque occurrence yoxlamasında iynədən >1px ayrılan piksel yoxdur.
- 5 ayrı breeze klip, 8 occurrence, 1300ms müəllif timing [190,120,130,150,180,150,150,230]. Qırılmış statik. Fərqli yarpaq packet-lərin yerli vertex deformasiyası, bütün ağacın sağa-sola daşınması deyil. Gec payızda üç ayrı yarpaq trayektoriyası y 48→71, 47→58, 57→75 (Pillow centroid); fall layı loop seam-də boş.
- İlk fərqli siluet candidate ddcc81c Git milestone-da saxlanıb. Vizual QA-dan sonra bir struktur keçidi: təcrid edilmiş yumru leaf packet-lər əvəzinə overlapped, daha yastı qeyri-bərabər daxili kölgə müstəviləri, payızın qızılı dairə deyil, uzanan yarpaq formaları, pine middle needle mass birləşdirildi. Kök/gövdə RGBA, anchor/collision, animasiya müddəti eyni; qış/broken bütün native frame-ləri exact. before-after-lineup-native.png yuxarıda ilkin, aşağıda yekun (1×, eyni yer xətti). Böyük ləpələrdə hələ stilizə olunmuş formalar var; premium və avtomatik təlim/reward iddiası yoxdur.

## Native yoxlama və material rolları

proof.json layihə import/reopen, actual frame RGBA, hər layın material rolu, rəngləri, ID, anchor/collision və loop timing. python-qa.json müstəqil native lay yoxlaması. 41/41 görünən vəziyyət frame, 371/371 layer-frame, 43/43 portable frame və 388/388 layer-frame (iki base daxil). Bütün əsas tree shape hər frame 1 bağlı 8-neighbor komponent; 0 edge clipping və alpha/palette pozuntusu; hər frame-də yalnız seçilmiş moving-lay union daxilində dəyişiklik, ground rows exact. 2855 → 1607 nümunə elm foliage opacity (yay→payız), qış/broken 0 yarpaq; yay/qış pine needle laylarının hər frame RGBA tam eyni. Yer dəyişməsə də yarpaq yuxarı hissəsi həqiqətən əyilir.

Lay adı " · role" dəqiq manual material rolu: grass cast shadow, bark trunk/major limbs (+ #d2a36a wood accent), leaves yalnız 4 leaf-ramp, autumn xüsusi 5 isti profile rəngi (#794441 #9c543b #ac6550 #cf874a #e2b765; fall/litter daxil), snow 4 snow rəngi, wood fracture (+ #302b2b bark edge və #f1cba0 açıq qırıq). Boş mövsüm layları gələcək redaktə üçün qəsdən boş saxlanılıb. Rol avtomatik tanıma deyil.

trees.spriteforge: 6 source-preserved state və 2 editable structural base. Native yekun ID-lər:
- elm yay 6458d30c-9f7, gec payız 999fc8b7-ba9, qış a8bd4361-f4a, qırılmış 4d77da04-514;
- pine yay b5fead18-de6, qarlı 3f289ce4-8fe.

Native elementlər *-native.png, *-frames-native.png, falling-leaves-only-native.png, lineup-native.png, lineup-3x.png. GIF-lər düzəldilmiş native SDK exporter ilə həmin portable project-dən (code 32e6aef descendant 1758f92) yenidən export edildi, 5 klip × 1× və 3×: 0 visible RGBA fərqi, 1300ms, 8 occurrence. gif-before-fix-proof.json əvvəlki buffered encoder ilə real 707/283/32/2102/525 visible RGBA mismatch; gif-qa.json corrected 10/10 actual export exact. İlkin qüsurlu GIF-lər yekun istifadəyə daxil deyil.

**Məhdudiyyət:** animation cels və local collision metadata real, amma stock scene animated decorator collision məhdudiyyəti ayrıca engine işi; bu source pilot runtime və yeni fiziki külək simulyasiyası iddia etmir. Səhnə və mühərrik inteqrasiyası komandanın ayrıca işi.

## Reproduksiya

Repo kökündən:
```sh
node scripts/pro-style-world-f/trees/author.mjs output/style-world-trees-f
python scripts/pro-style-world-f/trees/native-qa.py output/style-world-trees-f
node scripts/pro-style-world-f/trees/gif-export-fixed.mjs output/style-world-trees-f
python scripts/pro-style-world-f/trees/gif-qa.py output/style-world-trees-f
```
Təkrar author yeni asset UUID-ləri yaradır; native art RGBA eyni. Final portable faylda manifest-dəki ID-lər hazırdır.
