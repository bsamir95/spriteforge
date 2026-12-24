# SpriteForge — Workflow Simplification Pro

**Məqsəd:** mövcud işlək alətləri silmədən və yenidən yazmadan istifadəçi və MCP agenti üçün seçim yükünü, axtarış və əməliyyat sayını azaltmaq. Yeni bədii generator mərhələsi deyil. **Baza:** `6ce9df6`. Ayrı branch, main/push/release yalnız Samirin təsdiqi ilə.

## Ölçülən başlanğıc (24 dekabr 2026)

- `public/reference-studio-panel.js`: mənbə kodunda 31 standart əməliyyat düyməsi; seçim varsa əlavə 5, maksimum 36. Bunların 35-i ayrı route-dur; `materialRegions` iki fərqli başlıqdan çağırılır. Bəzi düymələr kontekstdən asılı olaraq disabled olur. Say **statik mənbə auditi**, real ilk istifadəçi vaxtı ölçülməyib.
- `core/index.js` registry: 369 işlək alət kontraktı, təsnifatla reference/pixel-refinement/material-mask namespace-lərində 55. Bütün registry `tools/list`-ə bənzər JSON: 897,996 bayt. Mövcud `--compact` shortlist 19 kontrakt, 52,034 bayt (~94.2% az). Bu **ölçülən JSON baytlarıdır, token və latency deyil**; `--lean` artıq response profilləri tətbiq edir. Mövcud compact/lean təkrar yazılmır.
- `system.search` leksik axtarış: `material` 59, `reference` 48, `style` 41 nəticə; `animation walk` 0; `repair shape` yalnız `tileset.preview`. Bu, agentin lazımi aləti tapması üçün konkret boşluqdur. `system.describe`, `system.invoke`, `workspace.brief`, `workflow.preview` və `workflow.batch` artıq mövcuddur.

## İcra sırası və qəbul meyarları

### 1 — İnventar və həqiqi seçim yükü

UI route və MCP kontraktlarının vahid məqsəd xəritəsini çıxart. Hansı əməliyyat əsas, hansı qabaqcıl, hansı eyni məqsədli variantdır? Route alias-ı ilə ayrı vizual əməliyyat qarışdırılmasın. Mövcud ekranın desktop EN1440/AZ390 və iki test iş axınının klik/sorğu/ötürülən bayt sayını ölç. Qəbul: heç bir funksional route yaddan çıxmır; mövcud 36/35 və 369/19 ölçüləri müqayisə bazasıdır.

### 2 — Reference Studio sadə giriş

5 məqsəd: **Hazırla → Seç → Redaktə et → Yoxla → İxrac et**. Redaktə içində material, forma və detal kimi kontekstli seçimlər; standart ekran 5 əsas mərhələ və cari vəziyyətə uyğun ən çox 3 birbaşa tövsiyə göstərsin. Qabaqcıl seçimlər açılan bölmədə, mövcud alətləri və klaviatura/Undo girişini saxla. Təkrarlanan `materialRegions` girişini eyni mərhələnin aydın adı altında göstər. Preview, explicit approval, version/fingerprint və mənbə qorumasını gizlətmə. Qəbul: yeni istifadəçi maska yaratmaq, materialı uyğunlaşdırmaq və export üçün hansı addımı seçəcəyini tapa bilir; bütün 35 ayrı route uyğun kontekstdə hələ əlçatandır; desktop/AZ390 overflow yoxdur. Real yeni istifadəçi olmadığı halda avtomatik UX sınağını real novice testi kimi təqdim etmə.

### 3 — MCP niyyətə uyğun axtarış

`system.search` və `workspace.brief` üzərində mövcud mexanizmi istifadə et; məqsəd/namespace/effect üzrə yığcam tövsiyələr, synonim və Azərbaycan/ingilis iş məqsədi ifadələrinə dəqiq, deterministik ranking. `animation walk`, `repair shape`, `material match`, `tile seam`, `export Godot` kimi əvvəlcədən dondurulmuş niyyət testləri; mümkün olmayan əməliyyat üçün boş/izahlı nəticə, saxta tövsiyə yox. Full catalog və 19 compact müqaviləsi, `system.describe/invoke`, bütün mövcud tool ID-lər backward-compatible qalır. Qəbul: test niyyətinin real lazımi kontraktı ilk 3 nəticədə; normal exact namespace/effect/pagination dəyişməsin; 19 compact ilkin siyahının JSON yükü artmasın. Yeni `system.*` API-yə sübut olmadan keçmə.

### 4 — Praktik workflow və sərfiyyat

Yeni redundant generator və nizamlanmamış multi-purpose mega-tool yaratma. Mövcud `workflow.preview/batch`, `expectedVersion`, fingerprint və native SDK ilə məqsəddən icraya aydın ardıcıllıq. Read-only preview və approval ayrılıqda saxlanır; batch yalnız uyğun atomik əməliyyatlara. İki ssenaridə A/B: (a) referans → seç → material → native PNG/JSON; (b) blank canvas → qatlar → qaya/prop → game export. Agentin alət axtarış sorğusu, schema yükü, request sayı, cavab baytı və actual ölçülmüş latency ayrı qeyd olunur; hədəf ən azı 30% az axtarış/əməliyyat, **eyni PNG hash, source+undo**. Real latency ölçülmədən sürət faizi və token qənaəti iddia edilmir.

### 5 — Son qəbul və sənədləşmə

EN1440/AZ390, SDK/CLI/REST/lean MCP parity, əvvəlki recipe/project açılması və keçmiş əlaqəli reqressiya. Hər mərhələdən sonra faktiki ekran görüntüsü, test nəticəsi və ölçü; istifadəçi vacib aləti tapa bilmirsə alternativ yanaşma. README/Quick Start və DEVELOPMENT-STATE yenilə. Bu mərhələ bitəndə 5 məqsədli UX və agent discovery nəticəsini qiymətləndir, sonra **Character Animation Pro**-ya qayıt. Heç bir əlavə şablon və məqsədsiz funksiya yoxdur.

**Məhdudiyyət:** bu sənəd plan və faktiki static/registry axtarış auditidir. UI refactor, search ranking, workflow optimizasiyası, actual klik/latency testləri hələ implement edilməyib. Növbəti iş plana görə ayrıca, testlə, tədricən icra olunacaq.
