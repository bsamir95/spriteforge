# Fərdi insan skeleti üçün bədən nisbətləri

## Real boşluq
`skeleton.retarget_dimensions` IK zəncir ID-lərini sümük ID-ləri kimi qəbul edirdi. Məsələn, bizim redaktə edilmiş native Herbalist aksiyalarında `near-grip` zəncirinin son sümüyü `near-hand`, `near-plant` zəncirinin son sümüyü `near-foot` idi. Hər dörd istiqamətdə mövcud əməliyyat uyğun insan skeletini rədd edirdi. Çanaq, baş və ikiəlli əl/grip hizalanmasında digər hardcode ID-lər də mövcud idi.

## Düzəliş
- Yeni generator və ya animasiya aləti yaradılmadı. Eyni renderer və bədən nisbəti əməliyyatı saxlanıldı.
- Standart baş/çanaq və ətraf **son sümüyü** məlumdursa, zəncir ID-si fərqli ola bilər. Sadəcə ad oxşarlığına görə arbitrary anatomiya təyin olunmur.
- Fərqli sümük/zəncir ID-ləri olan manual humanoid rig üçün `roles` adlı optional parametr var: `head`, `hips` sümük ID-ləri, `nearFoot`, `farFoot`, `nearHand`, `farHand` isə IK zəncir ID-ləri. Dörd müstəqil, ardıcıl, çanaqdan gələn zəncir; ortaq limb/head konflikti və yanlış hierarchy rədd edilir.
- `character.retarget_dimensions_set` də eyni explicit mapping-i bütün view-lar üçün qəbul edir; hər view-də düzgün ID-lər tələb olunur, uyğunsuz view olarsa əməliyyat atomik dayanır. Legacy adlar və girişlər saxlanır.
- Baş həcmi, çanaq korreksiyası, ankle/wrist bucaqları və ikiəlli prop offset-i seçilmiş rollara əsaslanır. Frame-lər ilə yanaşı named pose library də eyni transform alır (köhnə nisbətdə saxlanmır).
- Properties → Fərdi bədən nisbətləri: EN və AZ forması eyni resolver-dən istifadə edir; canonical endpoint olduqda sadə iki ratio; fərqli ad varsa manual 6 seçim. Bu, auto-anatomy deyil. Mənbə, klip order/timing/event və anchor qalır; yeni surət ayrıca redaktə olunur.

Məsələn:
```json
{
  "assetId": "my-art",
  "scaleX": 0.9,
  "scaleY": 0.92,
  "roles": {
    "head": "cranium",
    "hips": "pelvis",
    "nearFoot": "bootA",
    "farFoot": "bootB",
    "nearHand": "graspA",
    "farHand": "graspB"
  }
}
```

## Sübut
Əvvəlki 350 native kadr / 60 kliplik real editable arxivdən, 4 istiqamətdə 0.94×0.94 bədən variantı:
- 350/350 raster dəyişdi; 350/350 native render portable yenidən açılışında fərqsiz; mənbə dəyişmədi və bir Undo/Redo ilə tam geriyə/irəli.
- 792 IK hədəfi, o cümlədən 64 bone-relative hədəf; max hesabi residual 5.617×10⁻¹⁵ px, 0 boş kadr. Mənbədə və variantda eyni üç sərhəd toxunuşu (down/left/right frame index 48); yeni sərhəd toxunuşu yoxdur.
- 1× və 3× native Walk cüt renderlərinə baxılıb (hər istiqamətdə solda orijinal, sağda variant): proporsiya daha kompakt, bədən/ayaq hərəkəti saxlanır. Premium bədii bal, bütün kliplərdə görünən əl/prop təması və actual oyun runtime iddia edilmir.
- 104 native FK kadrının canonical və rename variantında raster və solved pose exact; ayrıca 85 real native right work kadrı alias vs canonical exact, aktiv IK və relative grip yoxlandı.
- Əl ilə yaradılmış 40×40 fərqli id-lərə malik yeni 14 raster laylı, 16 bone/4-chain humanoid fixture; iki müxtəlif görünən poza, named pose, head raster eni/hündürlüyü, source, Undo/Redo və export/import exact. Yanlış/çatışmayan/duplicate declaration atomik rədd olunur. Bu sadə texniki art fixture-dir, premium personaj deyil.
- SDK və real CLI/REST/compact lean MCP variantları eyni frame/rig/saved pose və RGBA verir. EN1440/AZ390 real Chromium: aliased chain avtomatik və explicit mapping yolu keçdi, source PNG exact.
- Fokus: 15 mövcud regression, 4 frozen registry/discovery, 4 yeni test = 23 keçdi, fail/skip yoxdur. Bu branch üzrə tam regression ayrıca qalır. Yeni tool ID yoxdur və optional role input-ları frozen əvvəlki contract-a normallaşdırılıb.

Native replay: `node sample/human-body-roles/native-proof.mjs <əvvəl verilmiş SpriteForge-Chop-Expanded-Native-Pack.zip> <çıxış qovluğu>`. Arxiv SHA256 və hesab nəticələri sample proof JSON-da. Browser replay `SPRITEFORGE_BROWSER_PATH=... node scripts/check-body-roles-browser.js <çıxış>`.

## Sərhəd
Bu, eyni insan anatomiyasının nisbət variantıdır, arbitrary iki rig arasında universal motion retarget deyil; qadın, ork, heyvan və başqa bədən tipi avtomatik qurulmur. Rəsmdən oynaq tanıma yoxdur. Ayrı native canvas ölçüsü, kontaktın görünən raster geometry-si, əl ilə yaradılmış yeni bədənlər və fərqli topology, mənbə qorunması, mesh/advanced metadata workflow ayrıca yoxlanmalıdır. Yeni variant mənbə hərəkətinə mexaniki nisbət verir, onun bədii keyfiyyətini təsdiqləmir. Python train/model əlavə edilməyib; burada əsas JS rig semantikası problemi idi. Main, push və release yoxdur.
