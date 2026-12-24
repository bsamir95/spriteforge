# Doğma proporsiya üzrə hərəkət həndəsəsi

Bu nümunə mövcud rig əməliyyatlarına hazırlıq üçündür; animasiyanı render edən ayrıca mühərrik deyil. Dörd istiqamətdə əl ilə təyin edilmiş çiyin, dirsək, əl, omba, diz, topuq və gövdə nöqtələrindən istifadə edir. Mənbə kadrı dəyişmir.

- 16×16 kanvas üçün 4 faza; 16×32 və 32×32 üçün 8 faza (kontakt, enmə, keçid, qalxma və əks ayaq).
- Addım məsafəsi bütün istiqamətlərdəki ən qısa ayaq zəncirinin ölçüsünə uyğundur; standart əmsal 0,65-dir və istiqamət üzrə ayrıca piksel nisbətinə proyeksiya olunur.
- Bütün bədənlə ortaq omba enməsi; dirsək və diz iki hissəli sabit uzunluqlu zəncir kimi həll edilir. Əl və topuq üçün əlçatmaz son nöqtə qəbul edilmir.
- Dayaqdakı ayağın yerli yerdəyişməsi proyeksiya olunmuş dünya yerdəyişməsini kompensasiya edir. Sürət addım məsafəsi və kadr müddətindən hesablanır.
- Çiyin/omba/baş eyni doğma bədən koordinatları əsasında qalır; təsvir pikselləri böyüdülmür və ya kiçildilmir.

**Məhdudiyyət:** Həndəsi ayaq nöqtəsinin sabit qalması PNG-də çəkmə altlığının tam sabit qalmasını sübut etmir. Kəsr koordinatların doğma pikselə yuvarlaqlaşdırılması xüsusilə 16×16 ön/arxa görünüşdə hərəkəti zəiflədə bilər; paltar laylarında sıxlıq, örtüşmə və kontur deformasiyası ayrıca vizual və mühərrik sınağı tələb edir. Bu resept robotvari hərəkətin qarşısını tam təmin edən animator və ya universal 3D retargeting sistemi deyil.

Yoxlama:
`node --test sample/character-balanced-body-pro/qa/motion-profile-check.mjs`
