# Misli Meşə — yeni AI arı pətəyi istinad sınağı

Orijinal GPT ImageGen mənbə şəkli bu sınaq üçün yaradıldı; mövcud oyundan və ya paketdən kopyalanmayıb. Mənbə 1261×1247 RGBA. Məqsəd: hazır bitmapı eyni dünya miqyasında redaktə olunan, material-aware prop-a çevirmək, gizli hissələri uydurmadan.

- Dəqiq və təxmini piksel şəbəkəsi analizləri **abstain**: bu, gerçək native grid deyil; 48×48 qanuni resampling sınağıdır.
- Mövcud Reference Studio prepare_preview/asset ilə alpha 128, 2px boşluq, kilidli 42 rəngli profil. Nəticənin görünən sərhədi 31×44 və 23 istifadə olunan rəng. Mənbənin bytes/provenance-i qorunur.
- Gözlə ayrılmış 3 material komponenti (slate dam, daş dayaq, qızılı giriş) və ayrıca taxta qalıq layı; mövcud multi_preview/apply. 4 laylı kompozit ilkin 48px hazırlanmış rəsmlə tam eyni. Bu **manual mask** işidir, avtomatik semantik tanıma deyil.
- Material ramp əməliyyatı seçilmiş izolyasiya edilmiş hissələrdə 250 pikseli dəyişdi; alpha tam eynidir, palitradan kənar RGB 0. Lakin 149 qonşu kontrastı çökdü, 1 işıq sırası tərsinə çevrildi. Namizəd avtomatik qəbul edilmir: dam teksturası və əyilmiş konstruksiyanın oxunaqlılığı hələ zəifdir.
- Ayrı Python təcrübəsi: təsdiqlənmiş resize hüceyrəsinin 55% səs çoxluğu olduqda palitra rəngi seçildi; qızılı vurğular və ən yaxın qonşu silueti qorundu. 31 dəyişiklik, 475 qeyri-müəyyən hüceyrədə toxunmama, 11 qorunan vurğu, tək-rəngli qonşusu olmayan piksellər 161→153. Vizual fərq cüzidir; avtomatik keyfiyyət artımı deyil. Production API dəyişdirilmədi.
- 3 kompozit və 9 izolyasiya edilmiş lay portable layihədən yenidən açıldıqda byte-exact native RGBA verdi. Orijinal asset və ayrılmış mənbə dəyişmədi.
- Borc qalan: avtomatik, dəqiq material/komponent segmentasiyası; kamera və həcm düzəlişi; detalı qoruyan native resampling. Sınaq yalançı premium iddiası və ya yeni default deyil. Səhnəyə məcburi yerləşdirilmir.

Mənbə, dəqiq maska önizləməsi, namizədlər, portable və yoxlama JSON-u bu qovluqdadır. Təkrar: `node scripts/pro-style-world-f/reference-apiary.mjs` və `python scripts/pro-style-world-f/reference-vote.py`.

Prompt: Orijinal orta əsr meşə kəndi üçün 48×48 native hədəfli, üççərək baxışda taxta arı pətəyi, tünd slate dam, qızılı giriş, iki taxta ayaq və daş dayaq. Yuxarı soldan işıq, aşağı sağda kölgə; seçilmiş material rəngləri, şəffaf fon; vektor, gradient, ağır kontur, sıx xırda tekstura yoxdur. GPT ImageGen mənbə kimi istifadə olunub; rekonstruksiya SpriteForge alətləri ilə ayrıca aparılıb.
