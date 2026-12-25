# Personaj–tikili ölçü uyğunluğu: nativ giriş boşluğu

Bu mərhələ əvvəlki üç tikilinin sadəcə rəngini dəyişmir. Birləşdirilmiş
xəritədə müşahidə olunan əsas problem 18×25/13×28 px personajlar üçün
19–25 px hündür qapılar idi. Əvvəlki üç layihə, resept və şəkil dəyişməyib.

`building_constructor.preview/apply` reseptində yeni **könüllü**
`appearance.doorClearance: {width:18,height:28,margin:1}` parametri
personajın nativ ölçüsünə uyğun qapı konturu hesablayır. Hər tərəfdə bir
piksel boşluq payı, ayrıca bir piksel çərçivə nəzərə alınır. Düz qapı,
ucu sivri və dairəvi tağ ayrı kontur həndəsəsi ilə hesablanır. Qapı
seçilən xanaya və divara sığmırsa, yaxud arxitekturanın qalan hissəsi onu
görünüşdə örtürsə, önizləmə rədd edilir. Böyütməklə gizlədilən uyğunsuzluq
yoxdur. Köhnə reseptlərdə ölçü və piksel çıxışı eynidir.

**Yoxlamanın sərhədi:** 20×30 px çərçivədaxili düzbucaqlı kontur nativ
divar koordinatlarında hesablanır. Cənub fasadında 20×30 piksel, şərq
fasadında proyeksiya təbii sıxıldığı üçün 5×38 px əhatə qutusu (150
nativ piksel) alınır. Renderer hər tələb olunan proyeksiya pikselinin
qapı səthi kimi qalmasını real dərinlik sahibinə görə yoxlayır; giriş
boşluğunun hündürlüyü ümumi şəklin qutusu ilə qarışdırılmır. Qapı bağlıdır,
səhnədə fiziki keçid və daxili otaq oynanışı bu testlə təsdiqlənmir.

| Orijinal nümunə | Qapı konturu | Daxili nativ ölçü | Görünən tələb olunan piksel |
|---|---:|---:|---:|
| Oakridge anbarı | 22×32 | 20×30 | 600/600 |
| Ashford ibadət evi | 22×41 | 20×30 | 600/600 |
| Willowbend emalatxanası | 22×43 | 20×30 | 600/600 |

Nümunələrdə divarlar müvafiq olaraq 37, 46 (vestibül) və 48 piksel
hündürlüyə gətirildi; ibadət evinin əsas daş zalı 40 piksel oldu.
31/40/42 px faktiki görünən qapı hündürlüyü çərçivə və döşəmə
eşiyindən sonra alınır. Əvvəlki struktur nümunələri ayrı arxivdə qalır.
İşıq yuxarı-soldan, piksel 1×, dünya və xana miqyası 32 px.
Siluetləri ayrıca nəzərdən keçirdim: anbarın dar qapısı düzəldi, tağlı
vestibülün fasadında qapı oxunur; emalatxananın divarı daha hündürdür,
lakin boş fasad və dam fakturasının bədii keyfiyyəti hələ premium deyil.
Bu, nisbət/texniki uyğunluq düzəlişidir, ayrıca yeni yüksək bədii bal
iddiası deyil.

## Təkrar yoxlama

```sh
node scripts/fixtures/asset-production/night-building-variations.js output/night-building-clearance sample/night-building-clearance/recipes.json
node --test tests/building-architecture-variations.test.js tests/building-footprint.test.js tests/building-render.test.js tests/building-constructor-independent.test.js tests/building-scene-placement.test.js
SPRITEFORGE_BROWSER_PATH=/tmp/chromium node scripts/check-building-constructor-browser.js output/night-building-clearance-browser
```

- Fokus testləri: **23/23**, uğursuz/skip 0; dörd köhnə və üç əvvəlki
  tikili piksel hash-i eynidir. Yeni cənub və şərq konturları,
  16px dar xana, alçaq divar və örtülmüş giriş rədd ssenariləri ayrıca
  test edildi. Həqiqi CLI, REST, SDK və compact lean MCP nəticələri eyni.
- Chromium: EN 1440 və AZ 390 pəncərələrində dar qapı rədd, uyğun qapı
  önizləmə, resept yüklə/endirmə, yeni laylı qaralama, saxlanmış planı
  yenidən açma və bir Undo keçdi.
- `sample/night-building-clearance/`: orijinal 1×/3× və əvvəl-sonra
  şəkillər, dondurulmuş .spriteforge layihəsi, reseptlər, manifest,
  real UI screenshot-ları və test jurnalları. Laylı layihənin ixracı
  və yenidən açılması piksel-hash səviyyəsində eynidir; təkrar icra
  təsadüfi layihə/asset ID yaradır, piksel çıxışı deterministikdir.
  Dondurulmuş manifestdə ardıcıl yoxlanılan həqiqi ID-lər saxlanır.
- İnteryer, keçid və yeni Godot/Phaser fiziki testləri bu modulun
  iddiasına daxil deyil. Mövcud kanonik collision əvvəlki qaydada qalır.
