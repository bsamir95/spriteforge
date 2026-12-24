# Native suvarma — sol görünüş

8 native animasiya kadrı, 1210 ms: hazır, qaldır, əy, suvar, axın, son damcılar, qaytar, hazır.
`water` tag, direction `left`, loop=false. `pour` hadisəsi 4-cü kadrda (clip zero-based 3). Su yalnız üç aktiv axın kadrında ayrıca `Water drops` layındadır; `Watering can` ayrıca native redaktə edilən laydır. Bütün görünüşü PNG güzgüləmək əvəzinə orijinal **sol** actor-un skeleton həlli və mövcud sol profilin native art primitivləri işləyir; su qabının sol kontur/material cərgələri ekran-sola yönələn işıq və sağ kölgə ilə ayrıca müəllifləşdirilib. Su qabının 3 native forma vəziyyəti var; nominal əyilmə dəyərləri interpolasiya/3D rotasiya iddiası deyil.

- 8/8 faktiki görünən ovuc–su qabı təması; 3/3 aktiv axın kadrında görünən burun və növbəti su pikseli.
- Hər iki ayaq sabit; isolated çəkmə maskaları bütün kadrda exact.
- 9 əvvəlki source kadr, 144 əvvəlki isolated layer renderi, bütün 8 orijinal actor asseti qorunur.
- IK səhvi ≤3.56e-15, ətraf uzunluğu fərqi ≤1.34e-15; native canvas sərhədindən ən azı 1px boşluq.
- Body və body+can bütün kadrda bir əlaqəli siluet; yalnız düşən su intentionally ayrılan effekt.
- 8 frame PNG/JSON və editable portable import exact. Hələ real səhnədə sol torpaq əməliyyatı və oyun engine gameplay inteqrasiyası iddiası deyil; donor clip səviyyəsində irəliləyiş.

Native lövhə və nearest 4× lövhə, bir dəfə oynayan 1×/4× GIF və ayrı rig diaqramı mövcuddur. Vizual self-QA 7.8/10; 32px səhnədə professional istiqamətə uyğun, premium zəmanəti deyil. Source 37ccc5945ec1ec52159293809ea9b2125fbe2ba2c47dfe1b6b19fd107560a42f. Donor d82ddddaf1fcce98f59a755d409226743d54b7f464761b5ef7589a82ce00ae54.

Təkrar:
```sh
node sample/character-native-field-pro/water-left/replay.mjs
node sample/character-native-field-pro/water-left/independent-check.mjs
python sample/character-native-field-pro/water-left/presentation.py
```
