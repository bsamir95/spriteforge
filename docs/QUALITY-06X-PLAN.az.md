# SpriteForge 0.6.x — bədii keyfiyyət və real iş axını

**Baza:** `8326359530e52f78eb350ca540b370030919037b`, GitHub `main`, `0.6.0-rc.1`. Ayrı `work/quality-06x-integration` və mövzu budaqları. Versiya nömrələri şərtidir; heç bir buraxılış, main merge və ya push sahibin ayrıca razılığı olmadan edilmir. Hazır 0.6.0-rc.1 itch.io önizləməsi dəyişdirilmir.

## Məqsəd

Yeni alətlərin sayı deyil, mövcud alətlərdən faydalanmaq. Heç bir üçüncü tərəf layihəsinin kodu, rəsmi və ya resepti köçürülmür. Referanslar texnika və keyfiyyət meyarları üçündür. Qaydalar məcburi vizual stil deyil; istifadəçi üslub seçir. Python yalnız uyğun diaqnostika, həndəsə, animasiya təhlili və sınaq üçün əlavə komponentdir; gündəlik redaktor offline və Python olmadan işləməyə davam edir.

## Mərhələlər (şərti 0.6.x → 1.0)

| Namizəd | Əsas nəticə | Qəbul şərti |
|---|---|---|
| 0.6.x keyfiyyət mərhələsi A | Mövcud alətlərdən real istifadə; yeni, fərqli formalar, hərəkətlər, səhnələr | Native 1× sübut, redaktə/reopen, mövcud layihələrin regresiyası; həll olunmayan problem açıq yazılır |
| 0.6.x keyfiyyət mərhələsi B | Yalnız A-da aşkar edilən reusable çatışmazlıqların həlli; istifadəçi iş axını, tarixçə və dayanıqlıq | Mənbə qorunması, geri dönə bilən redaktə, cross-interface uyğunluq, əvvəlki formatlar və arxivlər |
| 0.7–0.9 | Dəyişən insan/heyvan/fantaziya anatomiyası, mühit və prop strukturunun realist genişlənməsi, daha yaxşı istifadəçi yolu | Praktik engine ixracı, müxtəlif üslublar və əvvəllər görülməmiş materiallarda real müqayisə |
| 1.0 | Əsl istifadəyə hazır alət; əsas iş axınlarında etibarlılıq və təbii bədii çıxış | Təkrar sınaqlar, quraşdırma/backup, müstəqil istifadəçi testləri, sənədlər; bədii keyfiyyətin ayrıca qəbulu |

## Cari paralel işlərin çərçivəsi

1. **Native forma/material** — yeni daş-taxta yolüstü niş və asimmetrik bazalt qaya. Siluet → həcm → detal; düz və əyri səthlər fərqli; perspektiv, oxunan material, məqsədli klasterlər, istisna kimi tək piksel. Alət sübutu: native çəkim, editable source, replay, alpha/palitra/ölçü, 1×. Sübut olunmamış generativ rəssamlıq yoxdur.
2. **Motion/rig** — əvvəlki personajları yenidən rəngləmə yox, yeni hərəkət və ya heyvan fazası. Skeleton, manual raster override, layer/attachment, timing, contact və fərqli istiqamət; əvvəl/sonra real animasiya. Eyni ölçü qaydası bütün anatomiyalara məcburi deyil. Python yerində istifadə edilə bilər; foot contact görünməyəndə naməlum kimi saxla.
3. **Living terrain** — əvvəlki təsdiqlənmiş su/cığırları dəyişdirmədən yeni səhnə. Sabit tile kənarları, mərkəzdə təbii variasiya; səth, dərinlik, kölgə, su və külək ritmi ayrı. Native səhnə, seam, collision, əgər mümkün actual Godot/Phaser. Materialın vizual qəbulunu mask texniki düzgünlüyündən ayır.
4. **Workflow/UX** — təmiz workspace-də real browser tapşırığı (reference import → edit → save/reopen/export və ya manual ↔ MCP). Problem sübut olunarsa bir dar, istifadəli düzəliş; hazır alətləri silmə. Preview və manual təsdiq, aydın çıxış/geri dönmə. Bu, real yeni istifadəçi araşdırmasının əvəzi sayılmır.
5. **SQLite tarixçəsi** — əvvəlki auditdə beş metadata dəyişikliyi təxminən 10 MB əlavə etdi, raster bloblar dəyişmədi. Geri uyğunluq, köhnə DB, exact revision, Undo/Redo, approved state, portable export və backup/restore bütövlüyü. Təhlükəli format miqrasiyası edilmir; təhlükəsiz qəbul yoxdursa ölçmə və dizaynla dayandır.

## İnteqrasiya və QA

- Hər iş ayrıca worktree/budaqda. Mövcud API, tool schema, default recipe, canvas, layer və tarixi assetləri qorumaq. Alət artıq varsa onunla real sınaq et; sübut edilməmiş zəiflik üçün yeni tool yaratma.
- Yalnız təkrar edilə bilən test və orijinal native sübut. PNG/GIF və log mənbə başlığı, reproduksiya, dəqiq commit; lazımsız iri təkrar arxivlər yox. Heç bir statistik diaqnostika öz-özünə bədii 8.5 balı deyil. Bədii hakim qüsurları və məhdudiyyətləri ayrıca qeyd edir. 5/10-dan aşağı nəticə qəbul olunmuş vitrin kimi göstərilmir.
- Bütün pilotların nəticələrini müqayisə et, yalnız uyğun və test edilmiş commitləri inteqrasiya budağına seç. Qəbul edilməyən namizəd ayrı budaqda qorunur. Tam regression, dəstəklənən export/runtime və mənbə paketinin təmiz quraşdırılması; platforma yoxlamasını həqiqətən icra etmədən iddia etmə.
- Sənədləşdirmə: `docs/DEVELOPMENT-STATE.az.md`-yə commit, sübut, sınaq, ölçmə, açıq qalan məhdudiyyət və növbəti iş. İlkin plan nəticə hesab edilmir.

## Referanslar (texniki/bədii prinsiplər, kod/asset importu deyil)

- [Saint11: pixel-art dərsləri](https://saint11.art/blog/pixel-art-tutorials/), [klaster](https://saint11.art/pixel_art_articles/article2/), [animasiya](https://saint11.art/pixel_art_articles/article3/), [işıq-kölgə](https://saint11.art/pixel_art_articles/article4/), [AA və banding](https://saint11.art/pixel_art_articles/article5/).
- [Dotwright](https://github.com/zaffre001/dotwright): üslub qaydaları, agentin rəsm addımları və vizual review.
- [SpriteCast](https://github.com/Sunghwan0112/spritecast): perspektiv, kamera, ölçü və rig bələdçisi.
- [Fish-gen](https://github.com/JacobKulberg/fish-gen): növ anatomiyası, temporal palitra və təbii hərəkət.
- [PixelDoll](https://github.com/Shilo/PixelDoll): kadrla uyğun slot və geyim, ekspres preview və runtime.
- [PixelKiln](https://github.com/gfargo/pixelkiln): seçilmiş artwork, provenance, user review, atomik paket.
- [Agent Sprite Forge](https://github.com/0x0funky/agent-sprite-forge), [Texel Studio](https://github.com/EYamanS/texel-studio): master still, ölçülmüş frame QA, alətlə çəkim və nəticəni yoxlama. README iddiaları müstəqil sınaqla yoxlanmadan SpriteForge-da dəstəklənən funksiya sayılmır.

## Mərhələ A nəticəsi (26 dekabr)

- 6 ixtisaslaşmış işin nəticələri və məhdudiyyətləri [DEVELOPMENT-STATE.az.md](DEVELOPMENT-STATE.az.md) son qeyddədir.
- 3 real mövcud alət təkmilləşməsi: dar çay/göl üçün opt-in su profili; qorunan sahə seçiminə birbaşa keçid; AZ/EN MCP alət kəşfi. Yeni alət sayı 0.
- 2 orijinal formanın native çəkimi, manual dayaz crouch animasiyası, revision storage ölçümü: texniki sübutlar var; bədii nəticələr 7,2–7,8/10, premium deyil. Aktiv SQLite şişməsi açıqdır.
- Tam reqressiya 1037/1037, əlavə source preview 17/17, təmiz runtime quraşdırma və integrated browser/Godot/Phaser sübutu. Real yeni istifadəçi və cross-platform yoxlamaları hələ açıqdır.
- Növbəti mərhələ: mövcud üsullarla əvvəllər görülməmiş kompleks asset yaratma/redaktə/ixrac; eyni səhnədə stil və animasiya müqavilələrinin praktik testi; SQLite delta riskini ayrıca sınamaq. Bütün hazır alətlər qorunur. Yeni funksiya yalnız real boşluq sübut olunduqda.
