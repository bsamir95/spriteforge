# Spriteforge · Character / Animation Studio genişləndirilməsi

Köhnə hazır personajlar və 24-klip standart dəst saxlanır. Geniş paket və yeni alətlər ayrıca seçimdir. **Texniki keçid dizayn təsdiqi deyil.** Yoxlamanın və sürət ölçməsinin həddi aşağıda ayrıca göstərilir.

## 24 dekabr 2026 — original native pilot

[Character Animation Original Pro](CHARACTER-ANIMATION-ORIGINAL-PRO.az.md): 4 müəllif çəkdiyi native 32×32 görünüş, hərəsində 18 lay, existing rig motion reused və 104 kadr. Explicit Scene Editor walkSpeed/anchor, held playback və Animation Board caption düzəlişi; actual Godot/Phaser 24px/s, Phaser sampled contact 0.24px. Geyim variantları və editable source exact. Bədii məhdudiyyətlər və 85/85 əlaqəli test ayrıca sənəddə.

## Animasiya mərhələsinin yekunu

- **Bone curve editor** seçilmiş sümüyün X, Y və ya dönmə kanalını real kadr vaxtına görə önizləyir. Tətbiq aralıq FK açarlarını yazır; mövcud açarları dəyişmək ayrıca seçimdir. IK həlli və piksel kadrları dəyişmir.
- **Layer mesh** birbaşa sümüyə bağlanan rastr qatını iki sümük arasında 3×3 çəki ilə əyir. Sərbəst vertex quruluşu, avtomatik qat ayırma və parça fizikası deyil. [Təlimat](LAYER-MESH.md)
- **Animasiya yoxlaması** bir kadrda bütün siluetin kiçik piksel sıçrayışını ayrıca namizəd kimi göstərə bilər. Bu, kadrın qüsurlu və ya sənət baxımından zəif olduğunu təsdiqləmir.
- **Ehtiyat nüsxə və bərpa** bütöv iş sahəsinin və tarixçənin nüsxəsini saxlayır. Bərpa seçilmiş layihəni yeni redaktə olunan surət kimi açır, cari layihənin üstünə yazmır. [Təlimat](WORKSPACE-RECOVERY.md)
- **İlk istifadə axını** təmiz brauzerdə bələdçidən başlayaraq PNG, əl ilə kadr dəyişikliyi, diaqonal klip, müddət və hadisə, PNG+JSON və redaktə olunan faylın yenidən açılması ilə yoxlanıb. Bu sınaq müstəqil yeni istifadəçinin müşahidəsini əvəz etmir.
- Unity Editor sınağı bu mərhələyə daxil deyil. Yeni kliplər yalnız konkret oyun və ya istifadəçi ehtiyacı olanda əlavə olunur.

Aşağıdakı cədvəl əvvəlki genişləndirmənin tarixçəsini saxlayır; mesh, sümük əyrisi və bərpa üçün son vəziyyət yuxarıda göstərilib.

| Sahə | Tətbiq olunan iş | Hələ yerində qalan sərhəd |
| --- | --- | --- |
| Hibrid cels | Piksel sıfırlaması qatın mövqe/şəffaflıq açarlarına, skelet pozasına və hadisəyə toxunmur. Tam sıfırlama ayrıca əməliyyatdır. Əlaqəli cels paylaşılmış pikseli yeniləyir, qat mövqeyi və vaxtı paylaşmır. Cari və baza kadrlarının read-only müqayisəsi var. | Birqatlı şəkli avtomatik anatomik hissələrə bölmürük. |
| Personaj qurucusu | Əl ilə hazırlanmış 4/8 görünüşü bir dəstdə bağlama, PNG və mövcud asset mənbəyi, preview və uyğun saylı template. Fermer, döyüşçü, Knight, ork və iki redaktə olunan insan başlanğıc görünüşü; ayrıca qatlı zireh və aksesuarlar. Rəqəmlə bədən nisbəti ayrıca variant yaradır. | Generatorun hazır animasiyaları 4 istiqamətlidir; 8 fokus üçün istifadəçi həqiqi diaqonal rəsmləri gətirir. |
| Rig və poza | FK/IK bucaq limitləri, adlandırılmış və layihə ilə daşınan poza kitabxanası, seçilmiş kadrlara poza tətbiqi, güzgü və açıq sümük xəritəsi, kontaktı dünya sürətinə görə kilidləmə. | Limit/ayaq aləti reach mümkün deyilsə əməliyyatı saxlamır; avtomatik mesh deformasiya və flat-raster rig deyil. |
| Timeline | Mənbə müddətinə toxunmayan oxutma sürəti, çoxkadr seçimi və eyni undo əməliyyatı, Bezier qat interpolation, klip lövhəsi, skelet və piksel keçid önizləməsi. | Keçid önizləmədir, oyun üçün state machine deyil; skelet əyrilərinin tam qraf redaktoru deyil. |
| Kliplər | Standart 24 klipdən ayrıca seçimlə geniş paket: 37 klip, 206 kadr/görünüş. Sprint, ağır zərbə, blok, yayınma, itələmə/dartma, oturma, açma və ifadələr əlavə olunub. | Bunlar oyun hadisələrinin animasiyasıdır, oyun mexanikası deyil. Hər yeni klipə vizual insan təsdiqi verilməyib. |
| Oyun metadata-sı | Adlandırılmış kadr hitbox/hurtbox, sümük və kətana bağlı nöqtələr, düzülüşə uyğun ixrac; yerli layihədə redaktə. PNG+JSON-a geri gətirilən nöqtələrin mövqeyi qalır, skelet süni yaradılmır. | Eyni nöqtənin oyun mühərrikində davranışı layihənin oyun məntiqindən asılıdır. |
| Preview və QA | Per-clip və per-view kadr nömrəsi ilə kənar təması, boş kadr, seçilmiş keçid və qat sırası; müəllifin verdiyi sürət və təmas aralığı ilə ayaq sürüşməsi. Ayrı layer/bone və tutuş yoxlaması. | “Human Review Required” qalır. Hərəkətin keyfiyyətinə avtomatik bədii qiymət, jitter/hiss ölçən model yoxdur. |
| Creator və MCP | Eyni layihə və backend əməliyyatları. Dəyişiklikdən əvvəl PNG preview, versiya konflikti, undo. Compact rejimdə yeni alətləri `system.search` və `system.invoke` ilə tap. | Ayrı bir AI-redaktor məlumat formatı yaratmırıq. |
| İxrac | PNG, ayrı kadrlar, sheet/atlas, hissələr, daşına bilən layihə, Godot/Phaser və Unity paket profili. | Unity paketinin məzmunu yoxlanır; Unity Editor ayrıca faktiki işlədilmədən “run təsdiqləndi” demirik. |
| Performans və davamlılıq | Limitli cache, dəyişən qat/rig üçün etibarlı açarlar, isti render üçün benchmark, SQLite bütövlük yoxlamalı ayrıca backup CLI, proses itkisindən sınaq, saxlanan panel ölçüləri. | İsti render ölçüləri bütün tətbiq sürəti deyil; ayrıca qəza-bərpa sehrbazı və bütün böyük layihələr üçün sertifikat yoxdur. |

İstifadə qaydaları: [personajın qəbul standartı](CHARACTER-CREATOR-STANDARD.az.md), [oyun metadata-sı](GAME-METADATA.az.md). Daxili sınaqları təkrar etmək üçün `npm test`, `npm run test:browser`, Windows Edge olduqda `SPRITEFORGE_BROWSER=msedge` mühit parametri ilə `node scripts/check-pro-character-workflow.js` və `node scripts/check-timeline-workbench.js` işlət. Böyük sınaqlarda ayrı test nəticələrini və konkret mühərrik versiyasını qeyd et. Tətbiqi ilk dəfə görən müstəqil istifadəçi ilə sınaq avtomatik testin əvəzi deyil.

## Yoxlanmış nəticələr

- Bütün Node dəsti: **91/91**. Fərqli istiqamətlərin import/export-u, timeline və hibrid cels, sürüşmə və tutuş diaqnostikası, metadata, rig, SQLite backup/recovery və MCP transport regressiyaları daxildir.
- Həqiqi Edge: timeline seçimi və 4× önizləmə, səkkiz istiqamətli Creator, PNG import/ixrac, ayrıca transition/QA, bədən nisbəti, resize yaddaşı, hitbox və socket redaktəsi. Bu, müstəqil ilk istifadəçi sınağı deyil.
- Godot 4.5.1: fermer, Temple Knight və ork × dörd istiqamət × 13 yeni klip = **156 klip real AnimatedSprite2D oxutmasında**. Kadr sayı, müddət, loop/one-shot və hadisə ardıcıllığı yoxlanıb. Hər üç personajın layihə faylı açılıb və 12 native idle önizləməsi yoxlanıb. Unity-də yalnız ixrac paketi yoxlanıb.
- MSI-də 12 kadrın isti composite medianı: 32 px üçün 804,66 → 2,08 ms; 64 px üçün 2266,74 → 2,07 ms. Render baytları eynidir. Bunlar eyni kadrların təkrar kompozitidir; soyuq start, ümumi UI və ixrac vaxtı deyil.

## 24 dekabr — native personaj V3 vizual düzəlişi

Əvvəlki işlək funksiyalar və V2 personaj qorunur. [Kritik audit](CHARACTER-VISUAL-CRITICAL-AUDIT.az.md) əsasında yeni [V3 anatomiya və yerimə](CHARACTER-ANATOMY-WALK-PRO.az.md) pilotu: 4 native görünüş, 18 redaktə olunan lay, 16 klip/104 kadr. Ön/arxa Walk 3→0 tam örtülən çəkmə; hər iki bud görünməyən 82→0; ön suvarmada çanta tam örtülən 3→0. Optional `quality.audit_animation.anatomy` və Animation quality audit dialog-da seçilmiş layların görünürlük diaqnostikası; təbii örtülmə, FK və şablon fərqi istifadəçi tərəfindən qiymətləndirilir. Real Godot4.8/Phaser4 yerimə sınağı 24px/s, scene Run/Water gameplay deyil. Bədii 7.8 Walk, 7.5 Water: premium qəbul yox; ayrıca branch, main/release/push yoxdur.

Referans əsasında [V4 hərəkət təməli](CHARACTER-MOTION-FOUNDATION-PRO.az.md): 32 native editable mannequin + eyni joint-lər üzərində 32 V4 Walk, 72 digər kadr toxunulmaz. Contact/down/pass/swing fazası, 8/8 projected əks qol, authored sole .44 / actual Phaser onset .6px. Eyni-proporsiya geyim variantı 104 timing/rig exact; SDK/CLI/REST/MCP, EN/AZ UI, real Godot/Phaser. Bədii Walk 8.1/10, premium qəbul açıqdır. İstinad standartı [character-proportion-spec.md](character-proportion-spec.md). Production tools dəyişməyib, ayrıca branch.
