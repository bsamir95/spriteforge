# MCP — 0.6 üçün son qəbul auditi

Baza: `182b972a`; lokal düzəliş: `b16ad98f`. Bu texniki qəbul auditidir, bədii keyfiyyət və ya buraxılışın təsdiqi deyil. Versiya dəyişdirilməyib. Xarici provayderə həqiqi sorğu göndərilməyib.

## Faktiki stdio yoxlaması

Node MCP SDK klienti ilə real `mcp.js` prosesləri işə salındı. Boş yaddaş bazası və hər sınaq üçün təzə müvəqqəti baza istifadə edildi; istifadəçinin layihəsinə yazılmadı.

- Standart rejimdə **374** alət, kompakt rejimdə **19**. Hər birinin adı və tam deskriptoru registrlə eynidir.
- Kompakt rejimdə bütün 374 alətin `system.describe` cavabı tam deskriptora bərabərdir; konkret adla axtarışda həmin alət birincidir; səhifələmə bütün registri təkrarsız verir.
- 374 giriş və çıxış JSON Schema sənədi Ajv ilə düzgün sxem kimi qəbul edilir. Hər alətə qəsdən naməlum parametr göndərildi: həm birbaşa, həm kompakt `system.invoke` yolu eyni alət identifikatoru, xəta kodu, `isError:true` və sxemə uyğun strukturlaşdırılmış xəta verir. İş sahəsinin versiyası dəyişmir.
- Standart `tools/list` alətlər massivinin UTF-8 JSON ölçüsü **936 007 bayt**, kompaktın **52 024 bayt**; **94,44% azalma**. Bu, ölçülmüş baytdır, token sayı və ya 10–20 dəfə sürətli icra iddiası deyil.
- 4 prompt çağırıldı, 11 elan edilmiş resurs oxundu, 6 şablon siyahılandı (şablonların hər mümkün parametr birləşməsi yoxlanmayıb).
- Könüllü Python inteqrasiyası aktivləşdirildikdə faktiki **377** alət (3 əlavə); kompakt başlanğıc 19 olaraq qalır. `python_analysis.health/inspect/review` işlək NumPy 2.5.5, OpenCV 5.1.0, Pillow 13 mühitində həm birbaşa, həm kompakt rejimdə bərabər uğurlu nəticələr verir və layihənin versiyasını dəyişmir.

## Registr nümunələrinin sınağı

374 standart alətin hamısı matrisa daxil edilib. Hər alətin birinci elan edilən nümunəsi Zod sxemi ilə yoxlanıldı. Sxemə uyğun və şəbəkəsiz nümunə təzə yerli bazada faktiki Engine çağırışı ilə icra edildi.

| Nəticə | Say |
|---|---:|
| Uğurlu cavab, çıxış sxeminə uyğun | 150 |
| Xəta: nümunədə tələb olunan real obyekt / önşərt / asılılıq yoxdur | 185 |
| Sxem yoxlamasından keçməyən qeyri-tam nümunə | 36 |
| Xarici provayder çağırışı qəsdən icra edilmədi | 3 |
| Cəmi | 374 |

36 qeyri-tam nümunə, əksərən real PNG məlumatı, əvvəlki preview-dan alınmalı fingerprint/versiya və ya kontekstdə yaradılmalı identifikator tələb edir. Bunlar kopyala-işlət resepti deyil. Əlavə məlumat olmadan onları uğurlu iş kimi göstərmirik. 150 uğurlu cavab bütün funksiyaların düzgün davranışına dair müstəqil təsdiq deyil; həmin əməliyyatların sadə icra sınağıdır. Mənbə: `sample/mcp-final-06-audit/tool-probe-matrix.json` (377 sıra); təkrar icra skripti `sample/mcp-final-06-audit/probe.mjs`.

## Tapılan və düzəldilən konkret problemlər

1. **Kompakt MCP-də təsdiq və imtina məlumatı görünmürdü.** Böyük yerli vision baxış paketində `--lean` mətn nəticəsi yalnız fayl adı/MIME, bəzən boş obyekt saxlayırdı; agent baxışın qəbul edilib-edilmədiyini və növbəti addımın fingerprint/versiya dəyərlərini mətnlə görə bilmirdi. Faktiki loopback adapteri ilə iki hissəli, çoxsaylı poliqonlu paket quruldu. Etibarsız üst-üstə düşən hissələr lokal yoxlamada imtina alırdı, amma əvvəlki lean mətn `ok:true` ilə boş nəticə verirdi. İndi mətn `status`, `validated`, `packetFingerprint`, `reviewFingerprint`, `reviewedVersion`, `available` və yığcam diaqnostik kod/mesajı saxlayır. Tam struktur və həndəsə dəyişməyib; `ok:true` əməliyyatın icrasıdır, bədii və ya struktur qərarın təsdiqi deyil. Lokal uğurlu baxış mətninin ölçüsü 429, imtina mətninin ölçüsü 826 baytdır.
2. `material_samples.classify` və `material_masks.list` nümunələrində mövcud giriş sxeminin qəbul etmədiyi köhnə açarlar var idi. Nümunələr düzəldildi; faktiki kompakt MCP sınağında seçilmiş obyektlə işləyir və yazma əməliyyatı etmir. Registrin giriş sxemləri, alət adları, elan edilən effektlər və mövcud müştəri müqaviləsi dəyişməyib.

Bu iki düzəliş üçün fokus sınaqları (discovery, workflow, lean, material, vision) **22 fərqli test** uğurla keçdi; ilkin 21 test və əlavə iki yeni regressiya testindən biri təkrardır. Tam suite nəticəsi ayrıca qeyd olunur.

## Mənbələr və standart

- [MCP 2025-11-25 alətlər spesifikasiyası](https://modelcontextprotocol.io/specification/2025-11-25/server/tools): alət icrasının xətası, `isError`, giriş/çıxış sxemi, annotasiyaların qeyri-məcburi olması.
- [MCP stdio transport](https://modelcontextprotocol.io/specification/2025-06-18/basic/transports): stdout-da JSON-RPC protokol mesajları.
- [MCP TypeScript SDK — server](https://ts.sdk.modelcontextprotocol.io/server): layihədə istifadə edilən v1 SDK üçün uyğun qaydalar.
- [MCP 2026-07-28 alətlər](https://modelcontextprotocol.io/specification/2026-07-28/server/tools) və [dəyişikliklər](https://modelcontextprotocol.io/specification/2026-07-28/changelog): yeni protokolun bütün imkanlarına uyğunluq ayrıca miqrasiya mövzusudur. Mövcud SDK-nı yoxlamasız yeniləmədik.

Sınağı təkrarlamaq:
```sh
node sample/mcp-final-06-audit/probe.mjs /tmp/spriteforge-mcp-audit /path/to/python
node --test tests/mcp-final-safety.test.js tests/workflow-discovery-independent.test.js tests/mcp-lean.test.js
```

Python sınağı üçün asılılıqlar ayrıca quraşdırılmalıdır; Python olmayan sistemdə əsas MCP-nin işləməsi dəyişmir. Xarici provayderin əlçatanlığı, real credentials, bütün SDK/CLI/REST funksiyalarının ayrıca hər mümkün parametr üzrə icrası, Windows təmiz quraşdırma və bütün UI/visual iş axınları bu nəticədən avtomatik çıxarıla bilməz.

## CLI, REST və SDK səthlərinin ayrıca müqayisəsi

Real CLI `list/help` və lokal REST `GET /api/tools` nəticələri bütün 374 standart alətin tam deskriptoruna bərabərdir; eyni JSON SHA-256: `cc11918aab1d7edbf4fe602ef39fa46070d180438f0a983df8849103aba9dd6d`. Hər alətin annotasiyası elan edilmiş effekt növünə uyğundur. Hər 374 alət üçün REST naməlum parametrdə 400 cavabı, SDK isə eyni kodla exception qaytarır. Hər iki yeni yaddaş bazasında versiya dəyişməyib. Bu mənfi müqavilə sınağıdır; hər alətin hər səthdə bütün uğurlu parametr kombinasiyası sınağı deyil.

`node sample/mcp-final-06-audit/surface-parity.mjs /tmp/spriteforge-mcp-audit` ilə təkrarlanır; `surface-parity-matrix.json` və `surface-parity-summary.json` sübutları əlavə olunub.

## Tam davranış sınağının iz matrisi

Baza `182b972a` ayrıca worktree-də, 3 paralel test prosesi limiti ilə, könüllü Python və tileset route yoxlaması aktiv olaraq sınaqdan keçirildi. Müvəqqəti ölçmə örtüyü yalnız Engine.call/execute nəticəsinin alət adı, actor, ok və xəta kodunu yazırdı; parametrlər, şəkil, token və digər payload-lar qeydə alınmadı. Örtük məhsul koduna commit edilmədi. **1003/1003 test keçdi, 0 uğursuz, 0 buraxılmış**; paylaşılan hesablama mühitində 1763,9048 saniyə (29 dəqiqə 24 saniyə).

- 30 522 icra izi (call və execute eyni əməliyyatı iki dəfə saya bilər; bu, test/assertion sayı deyil).
- Tam suite-də faktiki uğurlu Engine cavabı müşahidə edilən **352 fərqli alət**; uğursuz/xəta cavabı müşahidə edilən **219 fərqli alət**. Bu qruplar üst-üstə düşür.
- Test mənbəsində dəqiq alət adı olan **356 fərqli alət**. Mənbə adı təkbaşına icra və ya davranış sübutu deyil.
- Tam suite izi, müstəqil nümunə sınağı və könüllü Python nəticələri birgə götürüldükdə **375/377 alətdə ən azı bir lokal uğurlu cavab** müşahidə edildi. Bütün alətlər üzrə deskriptor və mənfi giriş sınağı ayrıca təsdiqlənib.
- **Uğurlu cavabı müşahidə edilməmiş dəqiq iki alət:** `autotile.validate_tileset` (nümunəsində `tiles` asset-i mövcud deyil, NOT_FOUND), `building_constructor.placement` (nümunəsində `saved-building` mövcud deyil, NOT_FOUND). Hər ikisinə real mənfi çağırış, discovery və sxem uyğunluğu yoxlanıb, lakin pozitiv icra nəticəsi yoxdur. Alt alqoritmin başqa yolla testini bu alətin uğuru kimi saymırıq.

`sample/mcp-final-06-audit/tool-matrix.json` hər 377 ID üçün nəticəni, test actor-larını, xəta kodlarını və statik test fayl adlarını verir. `behavior-summary.json` tam sınağın sayları və xam məlumat SHA-256-larıdır. Xam iz və sınaq log-u təkrarlana bilən sıxılmış sənədlərdir; bunlar runtime npm paketinə daxil edilmir.

Müvəqqəti örtüyün təkrar qurulması (yalnız ayrı worktree-də `core/registry.js` sonuna; sınaqdan sonra tam geri qaytarılmalıdır):

```js
if (process.env.SPRITEFORGE_AUDIT_TRACE) {
  const { appendFileSync } = await import('node:fs')
  const path = process.env.SPRITEFORGE_AUDIT_TRACE
  const trace = entry => appendFileSync(path, JSON.stringify(entry) + '\\n')
  const origCall = Engine.prototype.call, origExecute = Engine.prototype.execute
  Engine.prototype.call = function(name,args,actor,prepared) {
    const r = origCall.call(this,name,args,actor,prepared)
    trace({route:'call',tool:name,actualTool:r.tool,actor:actor??'cli',ok:r.ok,code:r.error?.code})
    return r
  }
  Engine.prototype.execute = async function(name,args,actor) {
    const r = await origExecute.call(this,name,args,actor)
    trace({route:'execute',tool:name,actualTool:r.tool,actor:actor??'cli',ok:r.ok,code:r.error?.code})
    return r
  }
}
```

```sh
SPRITEFORGE_TILESET_ROUTE_CHECK=1 SPRITEFORGE_TEST_PYTHON=/path/to/python \\
SPRITEFORGE_AUDIT_TRACE=/tmp/spriteforge-trace.jsonl \\
node --test --test-concurrency=3 tests/*.test.js > /tmp/spriteforge-suite.log
node sample/mcp-final-06-audit/aggregate-trace.mjs \\
  sample/mcp-final-06-audit/tool-probe-matrix.json \\
  /tmp/spriteforge-trace.jsonl /tmp/spriteforge-mcp-audit /tmp/spriteforge-suite.log
```

Bu suite lokal düzəlişdən əvvəlki bazanın tam izidir; düzəlişin iki yeni regressiya sınağı ayrıca keçib. Son birləşdirilmiş 0.6 namizədin suite nəticəsini release rəhbəri ayrıca verməlidir. Auditorun faktiki nəticələri məhz bu sənəddəki hədlərlə məhdudlaşır.

## RC rəhbərinin iki müsbət asılılıq sınağı

Yuxarıdakı iz matrisində pozitiv dəlili olmayan son iki ID 0.6.0-rc.1 kodunda ayrıca faktiki compact lean MCP stdio çağırışı ilə yoxlanıldı. Yerli yaddaş layihəsində əvvəl 32px Blob47 atlas quruldu, sonra `autotile.validate_tileset` həmin asset-i yoxladı: **Passed, 47 maska / 256 kombinasiya / 338 uyğun cüt / 0 tikiş, layihə versiyası dəyişmədi**. İkinci sınaqda real native iki otaqlı tikili preview və fingerprint ilə apply edildi, `building_constructor.placement` onun [71,79] pivotunu və altı canon collision düzbucaqlısını piksel-dəqiq qaytardı, təkrar çağırış eyni, versiya dəyişmədi. `sample/mcp-final-06-audit/dependent-positive.mjs` və JSON sübutu.

Beləliklə bazanın tam iz, sxem/validation smoke, lokal Python və bu iki real RC ssenarisi birlikdə **377/377 alətdə ən az bir uğurlu lokal çağırış** müşahidəsini təsdiqləyir. Bu 377 alətin hər bir mümkün parametr kombinasiyası, hər transportda semantik nəticəsi və hər UI düyməsinin müstəqil acceptance testi deyil. Xüsusi Vision provider yalnız loopback fixture-də, canlı açarla deyil. Baza matrisi dəyişdirilməyib; əlavə RC dəlili ilə birləşdirilmiş `tool-matrix-rc.json` saxlanılıb.
