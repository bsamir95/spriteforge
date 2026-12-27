# Native yer kölgəsi — opt-in istehsal aləti

Mövcud Pixel effects workflow-da seçilən **Ground shadow companion** yeni, ayrıca redaktə edilən kölgə asseti yaradır. Köhnə 1 px kontur, layihə konturu, ofset kölgə və daxili istiqamətli kölgə eyni davranışı saxlayır. Yeni MCP tool ID-si yoxdur.

## İstifadə

1. Statik, skeletsiz, ayrı assetdə əvvəlki yarı-şəffaf kölgə qatlarını gizlət.
2. Pixel effects → Ground shadow companion seç.
3. Obyektin hündürlüyünü native piksel vahidində, yerə dayaq koordinatını, işıq istiqamətini, rəngi və opacity-ni təyin et. Upright dik obyekt, Low object on ground yerə yaxın üfüqi forma üçündür. Hündürlük şəkilin ölçüsü deyil.
4. Önbaxış bütün görünən asseti dəyişmədən kölgə ilə kompozit göstərir; sonra ayrıca kölgəni yarat. Mənbə layları dəyişmir. Səhnədə iki assetin anchor nöqtələrini eyni yerə qoy və kölgəni altda çək.

MCP/SDK/CLI mövcud `pixel_effect.preview` və `pixel_effect.apply` çağırışında effect aşağıdakı kimidir (layerId mövcud əməliyyat kontraktı üçündür; yeni rejim bütün görünən asseti istifadə edir):

```json
{"type":"ground-shadow","color":"#282127","light":"top-left","profile":"low-profile","sourceAnchor":[41,23],"height":5,"opacity":70}
```

Apply üçün preview-dan alınan expectedVersion lazımdır. Preview cavabındakı groundShadow metadata-da padded canvas, sourceAnchor, yeni anchor və nativeOffset verilir. Nəticə bağımsız kölgə assetidir; önbaxışdakı bütöv kompozit deyil. Native assetin ölçüsü/referansı, source style scale və anchor-u saxlanılır. 512 px-dən böyük mənbə, rig, animasiya, bağlı style family, tilemap və scene dəstəklənmir; yarı-şəffaf mənbə kompoziti bloklanır. Kilidli palitra qaydası saxlanır.

## Nə həll olundu, nə həll olunmadı

Auditdə hazır material_finish seçilmiş statik material qatının tonlarını, material_relief isə açıq hündürlük guide və rəng rampası ilə səthin relieflərini dəyişdirir; səhnə və building render kontaktları ayrı, yer kölgəsi ümumi height-aware müəllif aləti deyildi. Pixel effect offset shadow kiçik 2D ofsetdir, böyük yıxılmış gövdənin fiziki ölçüsünü şərh etmir. Transform.flip yalnız rasteri güzgüləyir, baked işığı yenidən hesablamır. Əvvəlki V3 avtomatik relight namizədində temporal flicker müşahidə olunub; bu səbəbdən burada body rənginə ümumiyyətlə toxunulmur.

Yeni proyeksiya müəllifin açıq hündürlük qiyməti, dayaq və profilini istifadə edən 2D siluet hesablamasıdır. Yalnız ground texniki kölgəni idarə edir; 3D fiziki işıq, animasiyada avtomatik yenidən işıqlandırma, collider və diffuse relight iddiası yoxdur. Mənbənin native rasterini yeni companion-da surətləmir; renderdə integer canvas, şəffaf alpha və palitra rəngi saxlanır. Asset kölgə ilə birləşdirilmədiyi üçün sonradan sərbəst dəyişdirilə/söndürülə bilər.

İstehsal yoxlamasında real V3 palıd, taxta extension kötük, yıxılmış gövdə və budaq istifadə olunub; qəbul edilmiş mənbələrə yazılmayıb. Sınaq müqayisəsində qəsdən təsvir hündürlüyünü bütün obyektin hündürlüyü kimi götürən sadə namizəd (89/23/39/23 px) və müəllifin 45/12/6/3 px hündürlük seçimi ayrı göstərilib. Sonuncu log və budaqda lazımsız uzun kölgəni aradan qaldırır. Bu, əvvəlki real tool-un məcburi nəticəsi deyil, proyeksiya parametri sınağıdır. Bədii mükəmməllik və dəqiq fiziki ölçü iddiası yoxdur.
