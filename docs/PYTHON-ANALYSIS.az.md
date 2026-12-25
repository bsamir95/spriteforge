# İstəyə bağlı Python Analysis — ilkin inteqrasiya

SpriteForge-un əsas Node.js/SQLite mühərriki, editoru və mövcud alətləri dəyişdirilmir. Python ayrıca, lokal və istəyə bağlı OpenCV/NumPy analiz modulu kimi qoşulur. Standart npm quraşdırması Python və bu Python asılılıqlarını quraşdırmır, heç bir Python prosesi açmır. Modul sönükdürsə əlavə UI düyməsi və MCP alətləri görünmür. Modul açılıb, amma interpreter/asılılıq tapılmırsa `python_analysis.health` bunu bildirir; Node.js nüvəsi əvvəlki kimi işləyir.

## Windows (PowerShell)

Layihənin kök qovluğunda (Python 3.12 və Node 24 test edilmiş əsas versiyalardır):

```powershell
py -3.12 -m venv .venv-python-analysis
.\.venv-python-analysis\Scripts\python.exe -m pip install -r plugins\python-analysis\requirements.txt
$env:SPRITEFORGE_PYTHON_ANALYSIS = '1'
$env:SPRITEFORGE_PYTHON_EXECUTABLE = (Resolve-Path .\.venv-python-analysis\Scripts\python.exe).Path
node cli.js python_analysis.health '{}'
npm start
```

Söndürmək üçün həmin terminalda `Remove-Item Env:SPRITEFORGE_PYTHON_ANALYSIS` və proqramı yenidən başladın. Heç bir asset silinmir.

## Linux/macOS (sh)

```sh
python3 -m venv .venv-python-analysis
.venv-python-analysis/bin/python -m pip install -r plugins/python-analysis/requirements.txt
export SPRITEFORGE_PYTHON_ANALYSIS=1
export SPRITEFORGE_PYTHON_EXECUTABLE="$PWD/.venv-python-analysis/bin/python"
node cli.js python_analysis.health '{}'
npm start
```

Actual Linux Python 3.12.16, OpenCV 5.1.0 və NumPy 2.5.5 ilə sınaqdan keçirilib. Windows/macOS-da quraşdırma və native wheel əlçatanlığı ayrıca yoxlanmalıdır; test edilmiş status kimi təqdim olunmur. Asılılıqların ilkin `pip install`-ı şəbəkədən paket endirə bilər; analiz özü lokal işləyir. Python virtual mühiti Git-ə/release paketinə daxil edilmir.

## İstifadə

- **UI:** AI Assistant → AI Control Center → Python analysis (optional). Seçilmiş asset üzrə kadr aralığını və alpha həddini təyin et, Analyze frames; mənbə piksellərini və revision-u dəyişdirmədən nəticəyə bax.
- **CLI:** `node cli.js python_analysis.inspect '{"assetId":"cottage","frames":[0],"alphaThreshold":128}'`.
- **MCP:** konfiqurasiyada yalnız istədiyin halda bu iki environment dəyişənini əlavə et. `--compact --lean` saxlanılır; `system.search {"namespace":"python_analysis"}` ilə alətləri tap, `system.invoke {"tool":"python_analysis.inspect","args":{"assetId":"cottage","frames":[0]}}` istifadə et. Modul 19 compact birbaşa alətin sayını artırmır.
- **SDK/REST:** eyni aktivləşdirilmiş server və core registry; `studio().call('python_analysis.inspect',{assetId:'cottage',frames:[0]})` və eyni REST tool call. Sağlamlıq yoxlaması modeli və ya asılılığı avtomatik endirmir.

## Nə ölçür və nə ölçmür?

- Native RGBA-dan görünən, opaque və qismən şəffaf piksellər; alpha həddinə görə maska.
- 8-connected komponentlər, bounding box, centroid, 4-connected qapalı boşluqlar, dəqiq grid perimetri; say və ən böyük 12 komponent.
- Dəqiq RGB rəng tezliyi və 16 əsas rəng; sol-sağ maska IoU.
- İstifadəçinin seçdiyi kadrlarda ilk kadrla siluet IoU, fərqlənən maska pikselləri, centroid və baseline dəyişməsi. Yerimə, zərbə və başqa məqsədli hərəkətdə fərq normal ola bilər. Animasiya avtomatik dəyişdirilmir, vizual keyfiyyət balı və ya semantik material identifikasiyası iddia olunmur.

Native frame hash Node və Python arasında yoxlanılır. Worker yalnız stdout JSON qaytarır, qapalı sabit komanda, shell olmadan lokal Python executable, 512×512 per-frame / maksimum 8 frame / 1 megapiksel ümumi, 6 MiB stdin, 64 KiB stdout (anatomy rejimi 256 KiB), 5 saniyə timeout. Kənar fayl yolu, URL, shell əmri, model yolu və ya kod input kimi qəbul olunmur; provider açarları subprocess-ə ötürülmür. İlk pilot kiçik bounded read-only əməliyyatdır; bundan sonra daha uzun model inference üçün ayrıca async worker/queue lazım ola bilər, UI/server-i uzun müddət bloklamamalıdır.

## Test

```sh
SPRITEFORGE_TEST_PYTHON="$PWD/.venv-python-analysis/bin/python" node --test tests/optional-python-analysis.test.js
SPRITEFORGE_TEST_PYTHON="$PWD/.venv-python-analysis/bin/python" node scripts/check-python-analysis-browser.js
```

İkinci komanda Playwright Chromium tələb edir (`SPRITEFORGE_BROWSER_PATH` ilə mövcud executable seçilə bilər). Standart `npm test` Python olmadan da işləyir, real Python testini yalnız `SPRITEFORGE_TEST_PYTHON` göstəriləndə icra edir. Eksperimental model, PyTorch, avtomatik segmentasiya və prompt-to-asset ayrıca gələcək mərhələlərdir; əsas editor və mövcud JavaScript QA qorunur.

### Faktiki pilot nəticəsi (25 dekabr 2026)

- 8×8 məşq forması: 2 bağlı komponent, 1 qapalı boşluq, 20 grid kənarı; bir piksellik məqsədli horizontal sürüşmə `centroidDelta=[1,0]`, baseline dəyişmir. Alpha həddi dəyişəndə spek ayrıca düzgün seçilir. SDK/CLI/REST/compact lean MCP eyni JSON nəticəsini qaytardı; revision/blob/audit sayı dəyişmədi.
- Əvvəlki real native 32×32 `Native-cluster herbalist Walk down` (`6daefe06-d4e`), mövcud cultivation arxivindən 8 animasiya kadrı: hər kadrda 21 rəng, bir bağlı komponent, baseline 28–29 px; ilk kadrla siluet örtüşməsi 81,79–94,29%. Bir lokal ölçüdə səkkiz kadrın bütöv analizi 278 ms (performans zəmanəti deyil). Mənbə layihə dəyişmədi. Bu fərqlərin animasiyada məqsədli olub-olmadığını insan qiymətləndirməlidir.
- Python söndürüləndə heç bir əlavə alət/UI yoxdur; səhv interpreter konfiqurasiyası normal render-i pozmur. Actual Python-focused 3/3; browser EN1440 və AZ390, actual OpenCV cavabı; clean npm tarball 5 408 480 B (sınaq anında), default disabled, optional enabled halda quraşdırılmış CLI health/inspect, Quick Start və Godot/Phaser export yoxlanılıb. Source ZIP inventory Python fayllarını daxil edir, venv-i daxil etmir.
- Bu, öyrədilmiş model deyil. İlk məqsəd native şəkil və animasiya ölçülərinin etibarlı ayrı backend-ə çıxarılmasıdır.

Yekun tam reqressiya (Python test interpreter-i explicit aktiv): **805 total, 804 pass, 0 fail, 0 cancelled, 1 əvvəlki optional skip** (`npm test`, 180078.96 ms). Standart tool kataloqu və audit branch qorunub.

Lokal öyrətmə araşdırması: [Material Learning Pro](MATERIAL-LEARNING-PRO.az.md). İlk iki model quality gate-i keçməyib və runtime-a qoşulmayıb. Yalnız source checkout-da təkrar öyrətmə və research preview skriptləri mövcuddur.

## Nightly Pro: əlavə read-only review rejimləri

`python_analysis.review` vasitəsilə təsdiqlənmiş ortaq piksel şəbəkəsi, palitra sabitliyi, temporal kontur/loop/contact və terrain rastr təkrarı yoxlanılır. UI-da eyni analiz dialoqunun rejim seçimi, SDK/CLI/REST/MCP-də eyni core müqaviləsi. Bu alətlər mənbəni dəyişdirmir və semantik model deyil. Ətraflı istifadə, sınaq sübutları və məhdudiyyətlər: [Python Nightly Pro](PYTHON-NIGHTLY-PRO.az.md).

### Ayrı material və animasiya qatının analizi

`python_analysis.inspect` və `python_analysis.review` üçün istəyə bağlı `layerId` seçilə bilər. Əvvəl bütün kompozisiya ölçülürdü; məsələn, tam örtülü fon şüşə qatının ayrı pəncərə sahələrini gizlədə bilirdi. İndi native render-in ayrıca qat rejimi ölçülür: həmin qatın maskası və kadrdakı mövqeyi nəzərə alınır, digər qatların örtməsi, qatın görünürlüyü və kompozisiya opacity-si nəzərə alınmır. Bu, ekrandakı yekun görünüş deyil, şüurlu şəkildə seçilən ayrıca qatın diaqnostikasıdır. Qat göstərilmədikdə əvvəlki nəticə dəyişmir.

- UI: AI idarəetmə mərkəzi → Python analizi (istəyə bağlı) → Analiz mənbəyi.
- CLI: `node cli.js python_analysis.inspect '{"assetId":"...","layerId":"...","frames":[0]}'`
- MCP və SDK: eyni optional layerId; cavabda `scope:"isolated-layer"`, layerId və native RGBA hash dəlili.
- Kontur, boşluqlar, kompozisiyadan gizlənən material klasterləri, konkret geyim qatının kadrlararası hərəkəti ayrıca ölçülə bilər. Bədii qiymət və avtomatik düzəliş deyil.

## Animasiya: müəllifin skeleti və native piksel anatomiyası

Yeni alət ID-si yaratmadan `python_analysis.review` üçün `options.mode: "anatomy"` rejimi əlavə olunur:

```json
{
  "assetId": "your-character",
  "options": {
    "mode": "anatomy",
    "clip": {"tag": "walk", "start": 0, "count": 4}
  }
}
```

`clip` göstərildikdə real playback sırası, o cümlədən təkrarlanan hold kadrları qorunur. `start` playback mövqeyidir, xam timeline indeksi deyil. Maksimum səkkiz occurrence; uzun clip ardıcıl pəncərələrlə yoxlanır. Əvvəlki `frames` seçimi də qalır (clip olmadıqda fərqli mövcud indekslər). Hər ölçü native composite və isolated layer RGBA hash-ləri ilə əlaqəlidir.

- Mövcud `skeleton.bindings` əsasında bir sümüyə bağlı native qatlar qruplaşdırılır; parent-child istirahət və pozadakı məsafə ölçülür, həddən artıq dəyişmə namizədi göstərilir.
- İstifadəçi `options.parts` ilə dəqiq `boneId`, `layerIds`, `role`, `minPixels` və `jointTolerance` seçə bilər. Sümük verildikdə qatlar həqiqətən ona bağlı olmalıdır. Eyni qat iki rola yazıla bilməz. Skeletsiz sprite-da yalnız açıq `role` və `layerIds` seçimi ilə `declared-pixel-parts` diaqnostikası aparılır; uydurma sümük, poza, ayaq və ya qanad yaranmır.
- Əlaqə yoxlaması yalnız seçilmiş və birbaşa parent-child bağlı iki qrup arasındakı native pixellərin minimum Euclidean məsafəsini ölçür. Tam örtülmüş, gizli və ya qarışıq blend/alpha olan hissələr qeyri-müəyyəndir; belə halda qopmuş əza hökmü çıxarılmır. IK hədəf xətası ölçülür, amma döşəmə/yerlə təmas və dünya trayektoriyası avtomatik tanınmır.
- İstəyə bağlı `proportionProfile` və `proportions` siyahısı müəllifin özü müəyyən etdiyi növ/üslub qaydalarını yoxlayır. Məsələn, mövcud rig-study insan skeleti üçün müəllifin sınaq həddi:

```json
{
  "assetId": "your-character",
  "frames": [0],
  "options": {
    "mode": "anatomy",
    "proportionProfile": "Müəllifin insan profili",
    "proportions": [
      {
        "name": "Ayaq və qol məsafələrinin nisbəti",
        "numerator": ["near-thigh", "near-foot"],
        "denominator": ["near-upper-arm", "near-hand"],
        "min": 0.7,
        "max": 0.9
      }
    ]
  }
}
```

Bu nümunədəki nisbətlər universal insan anatomiyası norması deyil. Python iki açıq joint cütü arasındakı **istirahət pozasının Euclidean məsafəsini**, nisbətini və verilmiş [min,max] həddini ölçür. Sıfıra yaxın məxrəc `unknown` qaytarır; yanlış bone ID, təkrarlanan yoxlama adı və tərs interval rədd olunur. Maksimum 16 yoxlama. Skelet və ölçü profilini insan, orklar, elflər, fantastik canlılar, dördayaqlılar və quşlar üçün eyni ümumi müqavilə ilə müəllif müəyyən edə bilər. Bu, növü avtomatik tanımaq, doğru bədən proporsiyasını öyrənmək və ya çəkilmiş anatomiya keyfiyyətini təsdiqləmək deyil. Perspektivdə qısalmış pozanın ölçüsü istirahət profilinə qarışdırılmır. Profil namizədlərinin sayı ayrıca qaytarılır, kadrların namizəd sayına əlavə olunmur.

Məhdudiyyətlər: 512×512, ən çox səkkiz occurrence, 1 Mi native composite pixel, 2 Mi part-mask pixel, 8 Mi layer işi, 192 bone və 128 part ölçüsü, 128 IK chain occurrence, maksimum 32 rol (hər rolda maksimum 8 qat). 6 MiB request və 5 saniyə Python timeout əvvəlki qaydada qalır; daha ətraflı anatomy cavabı üçün yalnız bu mode-da 256 KiB stdout sərhədi tətbiq olunur. Yeni asılılıq və şəbəkə yoxdur. Vizual baxış mütləqdir, heç bir düzəliş avtomatik tətbiq edilmir.

`SPRITEFORGE_TEST_PYTHON` göstəriləndə `node --test tests/python-anatomy-qa.test.js` real OpenCV və SDK/CLI/REST/MCP parity-ni, native hash-ləri, hold sırasını, qopma/missing/blend/occlusion nəzarətlərini, deklarativ istirahət nisbətlərini və layihənin dəyişməməsini yoxlayır.

### Skelet, native bədən hissələri və faza yoxlaması

İstəyə bağlı anatomy mode və faza müqayisəsi barədə [Animation Anatomy Pro](ANIMATION-ANATOMY-PRO.az.md) hesabatına baxın.
