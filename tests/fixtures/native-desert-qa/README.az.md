# Saffron Courtyard — müstəqil QA sübutu

Son inteqrasiya olunmuş native səhnə: 576×448, PNG SHA-256 `3b0cb6fb2c72e1c9175f427bc1d5e0734a7a6f8dc9bf0403560d4f3723eb6c2d`. 11 əl yerləşdirməsi, fırça ilə 4 xurma ağacı (2 ayrı forma, hər biri 2 dəfə), cəmi 15 prop. Hər iki fırça izi (2/2 və 2/2, 11 və 4 cəhd) müstəqil həndəsi skriptlə yoxlanılıb. Əvvəlki obyektlər dəyişməyib; fırça məsafəsi, icazəli terrain xanası, spawn, minimum məsafə və collider kəsişməməsi təsdiqlənib. 17 son footprint düzbucaqlısının hamısı xəritə daxilindədir və fərqli obyektlər arasında üst-üstə düşmə yoxdur. İlk V2-də sol satıcı ilə saxsı qrupu arasında 3×3 collider kəsişməsi tapıldı; saxsı qrupu 4px sağa çəkildikdən sonra son YOXLA keçdi.

## Müstəqil arxiv yoxlaması

8 orijinal native asset-in arxiv məlumatı və rəngləri ayrıca yoxlanılıb: 36 redaktə olunan qat; hər qatın raw RGBA SHA-256 dəyəri arxivdəki hash ilə eynidir. Hər propun bütün tam opaq pikselləri ortaq 26 rənglik palitranın daxili rəngləridir. Yalnız kölgə qatları compositor vasitəsilə yarı şəffaf görünür. Prop siluetləri kətan sərhədində kəsilmir; iki 32px terrain teksturasının sol/sağ və üst/alt kənarları piksel səviyyəsində tam eynidir. Arxiv metadata-sı mənbənin Drawing olduğunu göstərir; ayrı, palitrası kilidli SDK layihəsində 8/8 editable archive preview → restore → tam layihə export/import, son PNG baytları tam eyni. Bu, native redaktə oluna bilən istehsal axınının sübutudur; yalnız şəkil idxalı ilə nümayiş deyil.

## Vizual baxış (subyektiv; texniki keçid bədii qəbul deyil)

- Adobe lodge: 8.4/10 (8.1-dən); seçici aşınma, aydın roof/parapet, arch doorway və firuzə vurğusu.
- Merchant stand: 8.4 (8.1-dən); qalın kontur yumşaldıldı, awning altında aydın material və qablar.
- Amphorae: 7.8; fərqli saxsı formaları, oxunaqlı lip və həcm.
- Windward/twin palms: hər biri 7.5 (6.9-dan); frond klasterləri sakitləşdi, iki native forma fərqli görünür; böyük olive səthləri hələ bir qədər düz.
- Agave: 8.1; kompakt və fərqli firuzə siluet.
- Terrain: 7.2 (6.0-dan); qum sakitləşdi, daşlar daha iri flagstone kimi oxunur; təkrarlanan grout motivi və kvadrat tor pilləsi qalır.
- Son səhnə: 7.8 (ilk 7.2). Asimmetrik, daha istiqamətli plaza yolu; lodge focal point, satıcı və saxsı qrupları, boş qum sahəsi. İşıq/palitra və məkan ölçüsü uyğun. Bəzi bitkilər hələ seyrək, terrain təkrarı görünür; premium kommersiya xəritəsi və ya avtomatik generasiya iddiası yoxdur.

## Təkrar yoxlama

Repository-dəki əvvəlki müstəqil fırça həndəsəsi yoxlayıcısı bu qovluqdakı `desert-palm-plan.json` ilə işləyir:

```sh
python tests/fixtures/native-prop-brush-qa/check-plan.py tests/fixtures/native-desert-qa/desert-palm-plan.json
python tests/fixtures/native-desert-qa/check-final-props.py tests/fixtures/native-desert-qa/desert-palm-plan.json
```

Engine/UI yoxlamaları ayrıca aparılır; bu müstəqil hesabat özü real Godot/Phaser runtime yoxlaması iddiası etmir.
