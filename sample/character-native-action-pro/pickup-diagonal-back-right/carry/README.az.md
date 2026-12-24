# Arxa-sağ diaqonal: iki əlli yük daşıma

Arxa-sağ yerdən götürmə pilotunun ayrıca duplikatı. Mənbə strukturu, 21 əvvəlki kadr və əvvəlki kliplər eynidir. İlk Carry Idle pikselə qədər son Pickup waist-hold kadrına uyğundur. Hər bir kadr native 32×32, redaktə olunan 17 lay və 4 real 2D IK zənciri üzərindədir.

4 idle (2 fərqli poza), 8 walk (8 fərqli poza) yaradılıb. 9×8 yeşik layı əvvəlki ilə eyni; daşınan obyekt personajdan arxada görünür. Yaxın/sağ əl və uzaq/sol əl crate-relative sabit hədəfdədir. Hər 12 kadrda 2 izolə edilmiş əl təması (24/24), 12/24 görünən yaxın əl təması. Uzaq əl örtülür, onu görünən təmas kimi saymırıq. Obyektin 61 pikselindən 19–21-i görünür. Maksimum IK qalığı 3.97e−15, zəncir uzunluğu fərqi 2.66e−15.

Kanonik 4px addım, 8 faza × 125ms/1s dövr, 8 dünya px/s sürət. 135° proyeksiyada ekran sürəti [5.65685,−2.82843] px/s. Dövr sərhədi daxil 10/10 support marker görünür, maksimum native rastr dünya sürüşməsi yaxın ayaqda 0.7097px, uzaqda 0.7906px; fasiləsiz fiziki koordinatlarda yaxın 0px və uzaq 3.55e−15px. Canvas kənarında 1px boşluq, yalnız 0 və 255 alpha, əlaqəli siluet.

Portativ və atlas/metadata export müqayisəsində 33 kadr, 561 fərdi native lay renderi eyni. İki ayrıca sheet ZIP yoxlanıb. Real Godot və Phaser playback 6 klip və 33 kadr, hər ikisi PASS. Real scene runtime-də əşya daşıma fizikası bu pilotda tətbiq edilməyib.

Vizual qiymət: **7.5/10, şərti**. Gediş və bədən ardıcıllığı yaxşıdır, lakin arxa-sağda görünən taxta səthin açıq hissəsi ilə dəri tonları üst-üstə düşür. Yük kiçik görünə bilər. Qəbul edilmiş Pickup hold kadrını pikselə qədər qorumaq üçün bu versiyada yeni material dəyişikliyi və süni ön lay sırası tətbiq edilməyib. Gələcək dəyişiklik hər iki proyektə ortaq və native olmalıdır.

Reproduksiya: qovluqda `node replay.mjs`, `node independent-check.mjs`, `python presentation.py`; ümumi QA skripti `qa/check-single-master.mjs`.
