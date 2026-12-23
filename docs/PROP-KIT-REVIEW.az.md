# Eyni səhnədə prop ölçüsü və palitra yoxlaması

`quality.review_prop_kit` oxuma alətidir. Agent və ya rəssam 1–12 statik obyekti hazırkı layihənin palitrası, pixelScale, tileSize, worldScale və perspektiv metadatasına uyğun yoxlayır. Tam qeyri-şəffaf görünən piksellərdən həqiqi görünən çərçivə alınır; yarı-şəffaf yer kölgəsi ölçünü şişirtmir. Palitradan çıxan qeyri-şəffaf piksellərin sayı ayrıca göstərilir. Alət heç bir şəkli və ya metadatanı avtomatik dəyişmir.

Məsələn, 32px dünya tile-ı olan layihədə:
```json
{"items":[{"assetId":"house","widthTiles":[2.2,3.2],"heightTiles":[2.3,3.1]},
{"assetId":"alder","heightTiles":[1.8,3.1]},{"assetId":"juniper","heightTiles":[0.7,1.3]}]}
```
Bunlar yalnız bu konkret art istiqamətinin istifadəçi tərəfindən seçilən ölçü diapazonlarıdır — bütün oyunlara universal metr standartı deyil. Hündürlük və en real oyunda 1× ölçüdə baxışla qiymətləndirilməlidir. Obyektlər arasında eyni piksel şəbəkəsi saxlanır; böyük obyektə daha çox piksel verilir, eyni ölçüyə məcburi sıxılmır.

Bütün obyektlərdə eyni palitra istifadə olunması hər rəngin eyni nisbətdə işlənməsi demək deyil. İşığın həqiqi istiqaməti, kamera uyğunluğu və materialın bədii oxunaqlılığı manual baxış tələb edir. "Passed" yalnız qeyd olunan texniki meyarların uyğunluğunu bildirir.
