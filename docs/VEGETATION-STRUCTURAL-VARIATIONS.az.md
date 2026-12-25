# Modul bitki struktur variasiyaları — gecəlik pilot

Baza: `870f8b68` (`0.6.0-rc.1`); ayrıca `work/night-vegetation-variations`. Mövcud ağac generatoru, material və stil funksiyaları saxlanılıb. Bu iş dörd reseptin xaricində universal ağac generasiyası və ya 8.5+ bədii keyfiyyət iddiası deyil.

## Aşkarlanmış problem və həll

Mövcud `modular_assembly.preview/apply` alətləri adlandırılmış, uyğun birləşmə nöqtələrini (socket) yoxlayırdı; ancaq iki nöqtə koordinatca uyğun gəlsə belə seçilmiş hissələr arasında fiziki piksel boşluğu qala bilərdi. Buna görə ağac budağı, konstruksiya qolu və bənzər elementlər ayrı düşə bilər.

Yeni **istəyə bağlı** `contactGuard: {radius: 3, minPixels: 2}` resept sahəsi həmin riskə qarşı yerli piksel təması yoxlamasıdır. Radius 1–8, minimum 1–64 bütöv piksel ola bilər. Hər bağlı parent–child cütlüyünün seçilmiş qatları üzrə yerləşdirilmiş maska hazırlanır. Maskaya qatı ayrıca effektiv alfa (piksel alfası × qat opacity-si) ən azı 127.5 olan piksellər daxildir. Socket ətrafındakı kvadrat radiusda üst-üstə düşmə və dörd istiqamətli ortaq kənar sayılır. Kontakt sayı iki tərəfdəki unikal toxunan piksel saylarının minimumudur. Başqa bir hissənin pikseli iki əlaqəsiz hissəni süni bağlaya bilməz. Kontakt çatmadıqda preview rədd edilir; layihə versiyası dəyişmir. Kontakt metrikləri təsdiqlənən fingerprint-ə daxildir. Apply köhnəlmiş preview-ni qəbul etmir.

Bu **fiziki yerli raster təmasıdır**, semantik anatomiya yoxlaması deyil. Qoruyucu yoxlamada seçilmiş qatdakı dekorativ piksel də təmas saya bilər; görünməyən üst-üstə düşmə və yekun occlusion ayrıca bədii yoxlanmalıdır. Bir neçə yarımşəffaf qatın toplam alfası nəzərə alınmır; bu konservativ per-layer maskadır. Kölgə bu pilotda struktur hissələrdən ayrıdır. Opt-in sahə olmayan əvvəlki reseptlər əvvəlki qaydada işləyir.

UI-də komponent yığımında ayrıca seçim, radius və minimum kontakt sahələri var. Yoxlama nəticəsində kontakt metrikləri görünür; resept JSON-u ilə daşınır. SDK TypeScript tipi və MCP discovery də yenilənib. Əlavə yalnız iki mövcud alətin reseptinə aiddir, yeni MCP aləti yaradılmayıb.

## Orijinal və redaktə edilən sınaq assetləri

12 təkrar istifadə olunan mənbə komponenti və **146 native SDK draw.stroke** əməliyyatı. Taxta gövdə, qalın/nazik budaq, tac kütlələri, qırıq gövdə və ayrıca yer kölgəsi istifadə olunub. Mənbələr SpriteForge daxilində əl ilə müəyyən edilmiş piksel konturu və qələm əməliyyatları ilə yaranır; görüntü generatoru, xarici asset, SVG rasterləşdirmə və ya miqyas dartması istifadə edilmir.

| Forma | Kanvas | Yer ankeri | Redaktə qatları | Kontakt sayı |
|---|---:|---:|---:|---:|
| Sallanan söyüd | 80×82 | 40,75 | 10 | 5 |
| Sütunvari qovaq | 64×90 | 32,81 | 4 | 1 |
| Fırtınada sınmış ağac | 76×78 | 39,71 | 5 | 3 |
| Küləklə əyilmiş qovaq | 72×86 | 36,78 | 7 | 3 |

Cəmi 26 editable nəticə qatı; 12 qorunan oynaqda 14–40 kontakt pikseli. Hər ağacın ayrıca şaquli ayaq izi və yer ankeri var. Layihə stili: native 1×, 32px tile/world scale, yuxarı-sol işıq, Three-quarter perspektiv, kilidli 19 rəng. Dörd maskanın ankerə görə hizalanmış cüt IoU-si 0.3521–0.6473: bunlar rəng dəyişmiş eyni siluet deyil.

## Reproduksiya və sübut

```sh
node scripts/vegetation-variation/replay.mjs /tmp/vegetation-replay
python scripts/vegetation-variation/qa_native.py sample/night-vegetation-variations --out /tmp/vegetation-python-qa.json
node --test tests/modular-contact-guard.test.js tests/modular-assembly.test.js tests/workflow-discovery-independent.test.js tests/native-vegetation-variations.test.js tests/foliage-clusters.test.js tests/native-quality-tree.test.js
SPRITEFORGE_CONTACT_GUARD=1 SPRITEFORGE_BROWSER_PATH=/tmp/chromium node scripts/check-modular-sockets-browser.js /tmp/vegetation-browser
```

Python optional-dır, yalnız müstəqil PNG analizi üçündür (Pillow); əsas SDK/CLI/MCP/UI işləməsi Python tələb etmir. Chromium yolunu mühitə uyğun dəyişmək lazımdır.

- **18/18** fokuslu test, sıfır uğursuz/skipped: mənbənin dəyişməməsi, preview/apply/Undo, boşluq, müxtəlif hissələrdən saxta körpü, uyğun olmayan qat, kənarda kontakt, yarımşəffaf qat; SDK, CLI, REST və compact/lean MCP arasında eyni nəticə; əvvəlki resept və discovery müqaviləsinin qorunması.
- Gerçək Chromium, EN1440 və AZ390: kliklə socket qeydiyyatı, minimum 64-də real rədd və dəyişiklik olmaması, minimum 2-də təsdiq, kontakt 14, SDK ilə eyni piksellər, resept JSON geri açılması və bir Undo. `browser/report.json` və ekran görüntüləri.
- Dörd native PNG və 26 nəticə qatının piksel dəqiqliyi, 12 mənbə rasteri, açılmış portativ layihədə eyni resept; təzə replay ilə müqayisə.
- Müstəqil Python yoxlamasında dördünün alfa və palitrası dəqiq, kölgə xaricində hər struktur vahid dörd-qonşulu komponent, bütün 12 oynaq metrikləri rasterdən yenidən hesablanaraq uyğun gəlib, yer ankeri yaxınında real dəstək və footprint-də görünən piksel var.
- Bütün layihə testlərinin nəticəsi bu pilotun fokuslu nəticəsinə aid deyil. Tam inteqrasiya ayrıca yoxlanmalıdır.

`sample/night-vegetation-variations/` — dörd PNG, dörd individual editable sfasset.zip, bütün mənbələr və nəticə qatlarını saxlayan `riverside-grove.spriteforge`, dəqiq identifikator/ölçü/style/anchor/footprint məlumatlı manifest, reseptlər, native/NN 3× müqayisə lövhəsi, browser və Python sübutu. Portativ fayl SHA-256: `b5f53e6b13b0ddae80c951c0afa29d6781eeae53686848872f20df1623439044`. Yeni replay identifikatorları dəyişə bilər, piksellər dəyişməməlidir.

## Bədii qərar

Native və 3× vizual baxışdan sonra eyni üç dairəvi tacdan ibarət ilkin qovaq variantı ləğv olunub. Sallanan söyüdün aşağı düşən hissələri, fırtınada qırılmış gövdənin asimmetriyası və küləkdən əyilmiş qovağın ana tacı ilə yan budağının əlaqəsi təkmilləşdirilib. Müstəqil QA ümumi pilotu **7.5/10** (sınmış ağacı ayrıca 7.8/10) qiymətləndirib: siluetlər real fərqlənir və gövdə/tac oxunur, lakin yarpaq tacında təkrarlanan yumru klaster ritmi və ümumi material dərinliyi qalır. Premium deyil; 8.5 keyfiyyət kitabxanasına reward verilməyib. Səhnədə müxtəlif tikili, insan və relyef ölçüləri ilə qəbul testi ayrıca aparılmalıdır. Bu pilot mövsüm/külək animasiyası, avtomatik botanika tanıması və tam procedural budaq fizikası demək deyil.
