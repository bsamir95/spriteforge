# Native balıq tutma — gözləmə və sarğı (sağ)

Eyni 32×32 personaj, rig, əl, qarmaqçubuq, ip və üzgəc. Ayrı redaktə edilən laylar: `Fishing rod`, `Fishing line`, `Fishing bobber`.

- `fish-wait`: 4 dövr edən kadr (3 fərqli görünüş, bir təkrarlanan). Üzgəc 1 native piksel qalxır və yana sürüşür; ayaqlar, bədən və qarmaqçubuq sabit qalır.
- `fish-reel`: 6 birdəfəlik kadr; uzaq əl makaraya çatır, ip ardıcıl qısalır və alət ilkin duruşa qayıdır. `fishing_reel` 3-cü kadrda (0-based 2), görünən makara təması və qısalan ip ilə uyğun.
- Atışın son görüntüsü ilə gözləmənin/çəkmənin ilk görüntüsü eynidir. Çəkmənin son görüntüsü ilə atışın ilk görüntüsü eynidir.
- 10/10 görünən yaxın əl tutuşu, 3/3 uzaq əl–görünən makara təması, 10/10 bütöv görünən ip bağlantısı, ən azı 1 piksel sərhəd boşluğu, əvvəlki mənbə dəyişməyib. 10/10 PNG və metadata tam uyğun.
- Godot və Phaser ixracı eyni atlas/JSON: 19 ümumi kadr, 361 ayrı lay renderi portativ layihə açıldıqda byte-exact. Real oyun səhnəsində su/qarmaq xətti və balıq tutma sistemi bu pilotun hissəsi deyil; yalnız native jest, gözləmə və sarğı.

```sh
node sample/character-native-interaction-pro/fish-wait-reel-right/replay.mjs
node sample/character-native-interaction-pro/fish-wait-reel-right/independent-check.mjs
python sample/character-native-interaction-pro/fish-wait-reel-right/presentation.py
```

Portativ donor SHA256: `ab3d866aa404331190efc3464c88ef027cb29578aca477780566e211f5e27ee6`.
