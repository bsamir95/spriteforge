# Sol istiqamət: redaktə olunan yerli animasiya sınağı

Məqsəd sağ tərəfin rastrını avtomatik güzgüləmək deyil, mövcud sol görünüşlü 32×32 personajda üç hərəkəti yerli qat və skeletlə əl ilə qurmaqdır. Əvvəlki sol asset `a57422df-694` (60 kadr/9 klip) toxunulmaz qaldı. Sağın `77ebc419-f80` aktorunda olan hərəkət fazaları, müddətləri və təkrarlanan kadrlar istinad kimi götürüldü, şəkilləri köçürülmədi. Əl sümüklərinin asimmetrik lokal mövqelərinə görə sadə güzgüləmə uyğun gəlmirdi; ikinci əl ilə qurulan sınaqda düşmə klipi kanvasa yerləşdi və tullanmanın yığılma fazası dəqiqləşdirildi.

## Nəticə

| Klip | Yeni unikal kadrlar | Oxunuş sırası |
|---|---:|---|
| Silahsız hücum | 3 | 60,61,61,62 |
| Tullanma | 4 | 63,64,65,65,66 |
| Yıxılma | 3 | 67,68,69 |

`e945f4f9-072`: 70 kadr, 12 klip. Hər yeni klip bir dəfə oynayır; əvvəlki 60 kadrın məlumatı və RGBA pikseli, skelet, qatlar və 9 klip dəyişməyib. Yeni 10 kadrda kənardan kəsilmə, yarımşəffaf piksel, yeni rəng və ayrılmış komponent müşahidə edilmədi. Hücumda 6 çəkmə-qat müqayisəsi bayt səviyyəsində eyni qaldı. Tullanmada yaxın çəkmənin alt sırası 30→30→29→28→30 oldu; bu yalnız yerli qatın ölçüsüdür, fizika və dünya koordinatları deyil.

`new-native-1x.png` orijinal miqyasda müqayisədir. 4× önizləmə və redaktə olunan layihə ilə hər iki ixrac ayrıca `output/human-cardinal-left/` altında yaradılır. Artıq olan qat və skelet qorunub; nəticə generator deyil, konkret yerli personaj üzərində redaktə edilən pose sınağıdır. Oyun mühərriklərinin işləməsi bədii premium təsdiqi hesab edilmir. Sol balıqçılıq/odun kəsmə üçün ayrıca alət, bilək təması və örtülmə işi tələb olunur; bu pilot onları ehtiva etmir.

## Təkrar icra

Layihənin kökündən:
```sh
node sample/human-cardinal-motion-pro/left/author-left.mjs
GODOT=/usr/local/bin/godot CHROMIUM=/tmp/chromium node sample/character-native-interaction-pro/runtime/verify.mjs output/human-cardinal-left output/human-cardinal-left/runtime
```

Yeni dublikat ID təkrar icrada dəyişə bilər. `proof.json` faktiki 87 müəllif əməliyyatı, mənbə və donor hash-ləri, portativ bərpa və atlas müqayisəsi, piksel ölçülərini qeyd edir. `summary.json` ilə hər mühərrikin faktiki oxunuş protokolu 12 klip/72 kadr oxunuşunu, müddətləri, indeks sıralarını və hadisələri təsdiqləyir. Hərəkətlərin fiziki toqquşması, hücum zərəri və oyun mexanikası yoxlanmayıb.
