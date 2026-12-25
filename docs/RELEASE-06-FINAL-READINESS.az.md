# 0.6 namizədi — son sənəd və istifadə axını auditi

Tarix: 25–26 dekabr 2026. Audit bazası `182b972a` (birləşdirilmiş üçüncü mərhələ), əvvəlki tam reqressiya kod ağacı `a18079a7`. Bu sənəd həmin bazanın müstəqil paket və ilk iş axını yoxlamasını qeyd edir; son birləşdirilmiş namizədin tam test, MCP alət inventarı və yeni vizual pilot hesabatları ayrıca saxlanmalıdır. Hazırkı audit zamanı paket 0.5.0 idi. Lokal namizəd nömrəsinin dəyişməsi öz-özlüyündə buraxılış təsdiqi deyil. Son dərc edilmiş mənbə önizləməsi 0.4.0-dır. GitHub-a göndəriş, main-ə birləşdirmə və npm nəşri edilməyib.

## Faktiki yoxlamalar

| Yoxlama | Nəticə | Məhdudiyyət |
|---|---|---|
| Əvvəlki inteqrasiya bazasında tam reqressiya | 1003/1003, 0 fail/skip/cancel; optional Python və Tileset route aktiv | `a18079a7` üçün əvvəlki sübut, bu auditdə bütün reqressiya təkrar icra edilməyib |
| Təmiz npm istehlakçı layihəsi | KEÇDİ; 6 113 479 sıxılmış bayt, 10 328 011 açılmış bayt, 522 fayl (sənəd dəyişikliklərindən əvvəl) | Lokal Linux; Git checkout-dakı node_modules istifadə edilmədi |
| Native paket istifadəsi | SDK import/render, CLI, MCP stdio compact/lean, HTTP editor, PNG uyğunluğu, Godot/Phaser ZIP | Paket checker struktur/məlumat sübutudur; engine playback ayrı milestone sübutunda |
| Optional Python | KEÇDİ; default söndürülmüş, opt-in health, native inspect, motion/grid/terrain/anatomy review | Python 3.12.16, Pillow 13.0.0, NumPy 2.5.5, OpenCV 5.1.0; bu Linux mühitində ayrıca quraşdırıldı |
| Quraşdırılmış paketdə Quick Start | KEÇDİ; boş canvas, referans hazırlığı, vektor çəkilişi, beş bağlı üslub, map alətləri, dar ekran, AZ light theme | Chromium 158.0.8127.0 avtomatlaşdırması, real yeni istifadəçi müşahidəsi deyil |
| Referans iş axını (mənbə) | 2/2 EN1440 + AZ390; boş layihə → bələdçi → 36×23 orijinal PNG → seçim → review → editable copy → PNG+JSON → arxivi yenidən açma | İstifadə olunan sadə nümunə; avtomatik semantik tanıma sübutu deyil |
| npm audit | Full və production asılılıqları 0 məlum vulnerability, yoxlama anında | Təhlükəsizlik zəmanəti deyil |
| Mənbə ZIP əvvəlki bazada | 8099 entry, SHA256 `2cda6de5a195d2d1954c37e1c9469833519783ed625e14e22d077b4d00e6e7fe`; 11/11 fixture testi, clean extraction/npm ci, MCP ilə Blob47 və engine export | Tam Git test suite üçün vacib tarixi fixture faylları arxivdə yox idi; ayrılmış source-preview gate düzəlişi ayrıca milestone-dur |

Linux x86_64; Node v24.24.0, npm 11.21.3. İlk Chromium cəhdi quraşdırılmış sistem launcher-ının hədəf binary-si mövcud olmadığından dayandı; işlək Chromium ilə paket sınağı tam təkrar icra edilərək keçdi. Native artefaktın xam piksel SHA256-si hər iki dil/viewport axınında eynidir: `d6e48d6610ee4186014261807741403d2bd1eda55509b43efcb74b5b50e168fc`.

Sübutlar (tam Git checkout):
- [Paket sınağı logu](../sample/release-06-docs-audit/runtime-install.txt), [desktop](../sample/release-06-docs-audit/quick-start-desktop.png), [dar ekran](../sample/release-06-docs-audit/quick-start-narrow.png), [AZ](../sample/release-06-docs-audit/quick-start-az.png).
- [Referans nəticəsi](../sample/release-06-docs-audit/reference-report.json), [EN](../sample/release-06-docs-audit/en-material-comparison.png), [AZ](../sample/release-06-docs-audit/az-material-comparison.png), [EN export](../sample/release-06-docs-audit/en-export.png), [AZ export](../sample/release-06-docs-audit/az-export.png).
- [npm audit full](../sample/release-06-docs-audit/sf-docs-npm-audit-all.json), [runtime](../sample/release-06-docs-audit/sf-docs-npm-audit-runtime.json).
- [Mənbə ZIP əvvəlki gate](../sample/release-06-docs-audit/source-before-curation.txt).

Təkrar icra: tam Git checkout-da `npm ci`, `npm test`; `SPRITEFORGE_TEST_PYTHON=/path/to/python SPRITEFORGE_CHROMIUM=/path/to/chromium node scripts/check-runtime-package.js --install --browser`. Mənbə önizləməsinin ayrıca dəstəklənən fixture yoxlaması üçün `npm run test:source` (source-preview düzəlişi ilə birləşdirilən namizəd). Nə runtime tarball, nə də yığcam source ZIP tam tarixi reproduksiya repo-su deyil. Məsələn, full `tests/skeleton-portable-validation.test.js` testinin tarixən istifadə etdiyi `sample/character-compact-rig-pro/art/compact-walk.spriteforge` kimi fayllar əvvəlki release source filtrindən kənarda qalmışdı. Səssiz skip etmək əvəzinə scope açıq göstərilməlidir.

## Nə var, nə hələ yoxdur?

- Reference Studio: lokal PNG/JPEG hazırlığı, manual region seçimi, review edilmiş masklar, qorunmuş region, material-aware və planar/relief variantlar, editable copy və geri qaytarılma. Yeni, ixtiyari şəkildən avtomatik obyekt, hissə, həcmin və görünməyən tərəfin tanınması və bərpası sübut olunmayıb. Rəngi/forma dəyişmək həmişə material və geometriyanı başa düşmək deyil.
- Optional Vision: provider adapterləri və lokal schema/stale/protected-pixel qoruması sınaq fixture-ları ilə. Canlı model hesabı/API açarı və real provider nəticəsi yoxlanmayıb. Default lokal iş axını açarsızdır. Optional Python analitik skriptləri öyrədilmiş generativ model deyil. Yeni material intake 93 native nümunə, 12 müəllif domeni, 31 admission blocker; yeni model fit/deploy edilməyib.
- Character: mövcud skelet, rig redaktəsi, direction/motion pack, frame override, animasiya ixracı. Ayrı yeni human anatomy pilotunda 36 native kadr və 8 klip, Godot 4.8 və Phaser 4 runtime; əvvəlki 350 action artwork/60 klip saxlanılıb. Bütün bədənləri və animasiyaları bu keyfiyyətdə avtomatik yaratmaq sübut edilməyib. Ön/arxa hərəkət hələ sərt görünə bilir; premium artist qəbuluna bərabər deyil.
- Terrain: Edge16 və Blob47, iki materialdan authoring, curated transition/variant sistemləri, Terrain World graph pilotu. Bütün 256 Wang kombinatorikası və sərbəst elevation painter ümumi dəstək kimi təqdim edilməməlidir. Scene World graph mode exact native rastr, routing və static non-colliding level-0 prop; marker navigation, Godot optional animated water, Phaser static. Custom actor/occlusion/animated prop/grid-collision authoring yoxdur. Legacy səhnə workflow-u ayrıca qalır.
- Export: Godot/Phaser sənədləşdirilmiş paketlər, Tiled JSON formatı; birbaşa Unity Editor playback yoxlanmayıb. Native JSON metadata mövcudluğu universal game-engine davranışı demək deyil.
- Sənədlər: EN/AZ Quick Start və roadmap təzələndi; köhnə test sayları və eksperimentlər cari namizədin sübutu kimi qarışdırılmadı. README-dəki görsəllər real, əvvəlki native pilotlardır; yeni qış səhnəsi və art balları ayrıca qiymətləndirilməlidir.

## Xarici sənədlərin tətbiqi

- [Godot TileSets](https://docs.godotengine.org/en/stable/tutorials/2d/using_tilesets.html): native TileSet/TileMapLayer terrain, collision, occlusion və navigation ayrı imkanlardır. Biz bir marker-routing pilotuna hamısının sertifikatı demirik.
- [Godot 4.8 CharacterBody2D](https://docs.godotengine.org/en/4.8/tutorials/physics/kinematic_character_2d.html), [Phaser 4 Arcade Physics](https://docs.phaser.io/api-documentation/4.0.0/class/physics-arcade-arcadephysics), [Arcade Sprite](https://docs.phaser.io/api-documentation/4.0.0/class/physics-arcade-sprite): faktiki collision hərəkəti ölçülməlidir; statik şəkil və qraf koordinatları fiziki aktor sübutu deyil.
- [Tiled Terrain Sets](https://doc.mapeditor.org/en/stable/manual/terrain/), [Tiled JSON formatı](https://doc.mapeditor.org/en/stable/reference/json-map-format/): 47 Blob rolları 256 tam mixed terrain kombinasiyasından fərqlidir; JSON ixracından roundtrip import nəticəsi çıxmır.
- [MCP tool specification](https://modelcontextprotocol.io/specification/2026-07-28/server/tools): tool schema və structured content test client-lə yoxlanmalıdır; hər MCP client-i üçün zəmanət deyil.
- [npm package files](https://docs.npmjs.com/cli/v11/configuring-npm/package-json/), [npm ci](https://docs.npmjs.com/cli/v11/commands/npm-ci/): tarball allowlist, boş consumer və lockfile əsaslı ayrıca test, Git-dəki testlərdən fərqli məqsədlərə xidmət edir.

## Lisenziya və data sərhədi

Runtime allowlist `sample/PROMPTS.md`, `sample/cottage.png`, `sample/woodland.png` daxil olmaqla seçilmiş distributable nümunələrlə məhdudlaşır; research dataset/weights və tarixi fixture-lər paketdə deyil. MIT kod və sənədlərə aiddir, üçüncü tərəf asset hüquqlarını yenidən lisenziyalaşdırmır. [Material dataset lisenziya qeydi](../sample/material-data-pro/LICENSES.md), [research quality lisenziyaları](../sample/material-learning-quality-pro/LICENSES.md) CC0 və CC BY 4.0 mənbələrini, attribution tələblərini ayırır. CraftPix data istifadə edilməyib; [lisenziya §3.1.1](https://craftpix.net/file-licenses/) AI/ML istifadə məhdudiyyətlərini izah edir.

## Buraxılış qərarı

Lokal paket/first-use auditinin gate-i keçib. Son inteqrasiya edilmiş kod üçün tam reqressiya, bütün MCP alətlərinin fail-closed audit, source-preview ayrıca sınağı və original yeni vizual səhnə ayrıca hesabat tələb edir. Bunlar da keçərsə lokal 0.6.0-rc.1 namizədi əsaslandırıla bilər, amma faktiki yeni Windows/macOS clean install, yeni remote CI və 3–5 real creator-un ilk istifadə sınağı bu auditdə aparılmayıb. Unity, live Vision API, geniş model generalization və premium vizual keyfiyyət iddia edilmir. Public release və main yalnız Samirin təsdiqindən sonra.
