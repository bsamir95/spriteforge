# Seçilmiş poza kanalları — 4 istiqamətli native insan diaqnostikası

Mövcud `timeline.selection` tam pozanı köçürürdü. Yeni seçimdə istifadəçi bir və ya bir neçə sümüyün **yalnız** X/Y/rotation kanallarını, ayrıca IK zəncirlərini və ya köhnə rotation-group açarlarını dəyişə bilir. `operation:'reset-pose'` seçilmiş kanalları setup/rest dəyərinə qaytarmaq üçün mövcud açarları silir; FK reset etdikdə seçilməmiş IK qalır, onu ayrıca seçmək lazımdır.

```json
{
  "assetId": "<target>",
  "operation": "apply-pose",
  "source": 1,
  "indices": [4, 5],
  "poseScope": {
    "boneIds": ["near-forearm"],
    "channels": ["x", "y"]
  }
}
```

Scope verilməzsə əvvəlki tam copy semantikası dəyişmir. Reset üçün `source` yazılmır. Scope boş və ya uyğunsuz ola bilməz. Mövcud poza/event artı, vaxt, tag, clip order və laylar saxlanılır. Yeni və ya pisləşmiş IK mövqe/istiqamət xətasını əməliyyat atomik rədd edir; əvvəlki dəyişməyən unrelated səhv diaqnostikada qalır. Aktiv IK və rotation-limits tərəfindən idarə olunan seçilmiş FK rotation üçün `poseReview` xəbərdarlığı verilir. Dünya təması və bədii keyfiyyət avtomatik təsdiqlənmir.

```sh
node sample/human-hybrid-authoring-pro/pose-scope/replay.mjs
node --test tests/timeline-pose-scope.test.js tests/timeline-selection.test.js tests/workflow-discovery-independent.test.js
```

Mövcud 32×32 native right/left/down/up insan Walk kliplərindən hər birinin 1-ci indeksli hərəkətindəki near-forearm X/Y açarı 4-cü və 5-ci indeksli iki kadrına köçürüldü; ayrı reset əməliyyatı, Undo və portable reopen yoxlanıldı. Bunlar **8 dəyişmiş mövcud kadr**, yeni animasiyalar deyil. Hər asset 74/60/85/21 kadrdır; 232 seçilməmiş kadrın native kompoziti və seçilmiş 8 kadrdakı 112 əlaqəsiz sümüyə bağlı layer render-i byte-exact eynidir. 195 dəyişmiş kompozit piksel yalnız əl/qol kanalı nəticəsindədir; donor assets, timeline/raster art və skeleton metadata eynidir.

`four-view-native.png` sütunları down/left/right/up, sətirlər kadr 4 əvvəl/copy/reset və kadr 5 əvvəl/copy/reset. Kontakt vərəqə native 1× baxıldı. Kiçik qol pozası fərqi görünür; bu, professional gait və ya bədii 8.5 bal iddiası deyil.
