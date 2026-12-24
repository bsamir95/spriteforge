# Native balıq tutma — sağ istiqamətdə atış

32×32 yerli piksellər, eyni stilizə edilmiş personaj və rig. `fish-cast` 7 kadr, 6 fərqli görünüş + bir müddətli son saxlanma. `fishing_cast` 4-cü kadrda (0-based 3): qarmaqçubuq önə hərəkət edir, ip uzanır və üzgəc aşağı doğru buraxılır. `Fishing rod`, `Fishing line`, `Fishing bobber` ayrı redaktə edilən laylardır. Son saxlanma ayrıca gözləmə animasiyası deyil.

Müstəqil PNG/JSON yoxlaması: 7/7 görünən əl tutuşu; 7/7 görünən çubuq ucu–ip–üzgəc bağlantısı; sərhəddə ən azı 1 piksel şəffaf boşluq; bədən, ayaq maskası və rig uzunluqları sabit; əvvəlki 8 istiqamətli mənbə və 9 kadr dəyişməyib; 7/7 PNG və metadata eynidir. Bu, dar 32px kanvasda qısa atış jestidir: su xəritəsi, balıq, oyun hadisələrinə bağlı dünya ipi və tutma nəticəsini simulyasiya etmir.

```sh
node sample/character-native-interaction-pro/fish-right/replay.mjs
node sample/character-native-interaction-pro/fish-right/independent-check.mjs
python sample/character-native-interaction-pro/fish-right/presentation.py
```

Ən son mənbə layihənin SHA256: `a30eeadb6d8ad4acf1ec6ef9caeb233ce3c8b110b0d890a7f034cc3d6deb0da0`.
