# Native ön-sol diaqonal: iki əllə yükdaşıma

Qəbul edilmiş ön-sol götürmə layihəsinin ayrıca redaktə olunan dublikatı. 4 dövrü yük-saxlama (carry-idle) və 8 dövrü yük-yerimə (carry-walk) kadrı. Əvvəlki 21 kadr, mənbə səkkiz istiqamət və götürmə layihəsinin özü dəyişməyib. İlk carry-idle kompoziti götürmə animasiyasının beldə tutma kadrı ilə piksel üzrə eynidir.

- 315° kanonik proyeksiya və mövcud 4 IK zənciri ilə həqiqi iki əlli təmas; dinamik bədən dərinliyi, başın eyni native klasteri, istiqamətə məxsus çəkmə və qutu layı.
- Qutu 10×8 native, yalnız diskret yerdəyişmə; forma və material xətti dəyişmir. Near və far ovuc nöqtələrinin qutuya nisbəti bütün 12 kadrda dəqiq, 24/24 görünən ovuc əlaqəsi.
- 4px fiziki addım, 125ms/kadr, 8px dünya məsafəsi/dövr. Ekran sürəti −5.657 px/s X, +2.828 px/s Y. 5/5 near və 4/5 far dayaq markeri görünür; görünməyən uzaq ayaq markeri heç vaxt sıfır sürüşmə kimi hesablanmır.
- Davamlı dünya dayaq sürüşməsi: near 3.55e−15 px, far 0 px; iki ox üzrə native kvantlaşdırmadan sonra birinci dayaq nöqtəsinə nisbi maksimum fərq near 0.79057 px, far 0.70971 px. Hər görünən markerin həqiqi davamlı nöqtədən fərqi 0.7072 px-dən azdır. Fərq səbəbi diskret native rastr şəbəkəsidir.
- Maksimum qol/ayaq hissəsi uzunluğu fərqi 2.66e−15 px və maksimum IK kontakt xətası 5.03e−15 px. Bütün kompozitlər tam alfa və bağlı siluetlidir.
- Native proyeksiya primitivləri kanvasdan kənara çıxmır. Carry-walk fazaları 1 və 2-də yaxın ayaq barmağı y31 sərhədinə toxunur: əlavə boşluq riskidir, kəsilmə faktı deyil. Kök, miqyas və animasiyanın sürəti bu riski gizlətmək üçün dəyişdirilməyib.
- 192 bədən layı üzrə həqiqi render və proyeksiya xəritəsi müqayisəsi: 116 eyni, digər fırlanan qol/ayaq seqmentlərində mövcud nearest-neighbor dönüşündən maksimum 6 piksel fərqi. Baş, saç, gövdə, boyun, çəkmələr və ovuc layları bütün 12 kadrda dəqiqdir. Native platforma bütün proyeksiya olunmuş piksel xəritələrini itkisiz fırladır iddia edilmir.
- Müstəqil vizual: **7.8/10**. Qutu və baş sabitdir, yük daşınması oxunur; uzaq ayaq bəzi kadrlarda örtülür. Qutu digər istiqamətlərdə eyni quruluşun daha vahid material/işıqlandırma təsvirinə ehtiyac duyur.

Sübut: proof.json, independent-proof.json, redaktə edilən carry.spriteforge, iki dövrü klip PNG/JSON zip arxivləri, 1×/4× GIF və skelet diaqnostika lövhəsi. Oyundaxili pickup düyməsi və qutu fizikası deyil.

```sh
node sample/character-native-action-pro/pickup-diagonal-left/carry/replay.mjs
node sample/character-native-action-pro/pickup-diagonal-left/carry/independent-check.mjs
python sample/character-native-action-pro/pickup-diagonal-left/carry/presentation.py
```

Runtime: actual Godot 6 concurrent AnimatedSprite2D klip/33 kadr, Phaser 6 klip/33 kadr, 561 native lay renderi. Portable yenidən açma və mühərrik PNG/JSON ixracı eynidir. Sübut runtime/ qovluğundadır.
