# Native sağ profil: yerdən götür və yerə qoy

Bu ayrıca 32×32, sağa baxan animasiya sınağıdır. Ön görünüşü güzgüləmək və ya ölçüsünü dəyişmək əvəzinə, mövcud sağ profilin eyni skeleti, 16 redaktə olunan bədən layı və orijinal baş klasteri saxlanıb. Qutunun yeni 8×8 native yan perspektivi ayrıca laydır. 7 götürmə + 5 yerə qoyma kadrı, ayrı qeyri-dövrü kliplər; hadisələr `crate_grasp`, `crate_lifted`, `crate_grounded`, `crate_release`.

Yoxlanmış nəticələr: 12 real render; dörd IK zəncirinin maksimum kontakt xətası 5.03e-15 px, maksimum proyeksiya olunmuş qol/ayaq seqment uzunluğu fərqi 2.67e-15 px. Hər iki izolə edilmiş çəkmə rasteri bütün 12 kadrda dəyişməzdir. Görünməyən, yaxud örtülən uzaq ayağın piksel səviyyəli vizual kontaktını iddia etmirik. Qutu tutulana qədər və yerə qoyulduqdan sonra eyni koordinat və raster saxlanır. 7 tutulmuş kadrda yaxın və uzaq ovuc qutunun görünən piksellərinə toxunur (uzaq ovuc yalnız 1–4 görünən piksel); 5 digər kadrda yanlış ovuc-qutu təması yoxdur. Tutulmuş mərhələlərdə ovuc koordinatları qutunun yerli koordinatına dəqiq bağlıdır. Mənbənin səkkiz istiqaməti və bütün əvvəlki 9 kadrı qorunub. Native PNG/JSON ixracı və layihənin yenidən açılması eynidir.

Bu, universal 3D deformasiya, bütün istiqamətlərdə yük daşıma və ya oyun daxilində qutu fizikasının təsdiqi deyil. Bədən həcmi yan profildə oxunaqlıdır, lakin hələ stilizə edilmiş animasiyadır. Müstəqil render və ixrac sübutu `independent-proof.json`. Godot paketi yaradılıb; runtime yoxlaması ayrıca aparılmalıdır.

```sh
node sample/character-native-action-pro/pickup-side/replay.mjs
node sample/character-native-action-pro/pickup-side/independent-check.mjs
python sample/character-native-action-pro/pickup-side/presentation.py
```
