# 8-view personaj / 7-view yükdaşıma

Bu **redaktə olunan** master əvvəlki Run actor-un 168 Idle/Walk/Run kadrını (8 istiqamət, 24 klip) pikselə qədər saxlayır. 7 istiqamətin hərəsinə 24 native pickup/putdown/carry kadrı əlavə edilmişdir. Ümumi 336 kadr, 52 klip. Düz arxa (`up`) istiqamətdə yalnız Idle/Walk/Run var; arxa yükdaşıma pilotu bədii səbəbdən qəbul edilməyib və bu fayla əlavə edilməyib.

Reproduksiya (yeni boş çıxış qovluğu):

```sh
node sample/character-native-action-pro/qa/append-native-action.mjs /tmp/sf-actions-new
node sample/character-native-action-pro/qa/check-append-native-action.mjs /tmp/sf-actions-new
node sample/character-native-action-pro/qa/directional-action-board.mjs /tmp/sf-actions-new/directional-actions.spriteforge /tmp/sf-actions-ui
```

Bu fixture-level merger yalnız eyni native rig/üslubdan təsdiqlənmiş donorları birləşdirir; ümumi arbitrary rig retargeting deyil. Mənbə SHA, rig həndəsəsi, laylar, köhnə timing və frame metadata, pixel blobs yoxlanılır. 119/126 asset tam dəyişməz; yalnız 7 mövcud direction-a yeni crate layer/IK/action klipləri əlavə olunur. 168 köhnə +168 yeni kadr, 2688 köhnə +2856 donor izolə layer RGBA exact; 5691 reopen layer; palette və references exact. 10 negative rejection, qalan 168 locomotion export exact. Bütün 52 klip, 336 kadr real Godot 4.8 AnimatedSprite2D və Phaser 4-də işlədi. Source-project playback; standalone oyun build və dinamik pickup/carry fizikasını sübut etmir. Partial 8-way action export qəsdən reject. No push.
