# Praktik iş axını ölçməsi

Səkkiz real icra: 2 ssenari × 4 rejim, hər biri təzə `:memory:` DB. Node v24.24.0 Linux, yerli JS SDK və stdio MCP. Bu proqramın əvvəlcədən dondurulmuş reseptləridir; agentin öyrənmə və yeni istifadəçinin təsdiq vaxtı ölçülmür. Hər nəticənin PNG SHA256-si və stabil export metadata sahələri bərabərdir. Tam JSON byte-identik deyil (müstəqil yaradılan ID və revision fərqlənir).

| Ssenari / rejim | Çağırış | Sorğu baytları | Cavab baytları | Bir müşahidə, ms |
|---|---:|---:|---:|---:|
| Referans / SDK ardıcıl | 15 | 3472 | 28387 | 159 |
| Referans / SDK təkrar təhlükəsiz ardıcıllıq | 15 | 3472 | 28387 | 66 |
| Referans / MCP full | 15 | 3547 | 46955 | 211 |
| Referans / MCP compact lean | 15 | 4027 | 36628 | 173 |
| Blank / SDK ardıcıl | 17 | 2214 | 20637 | 34 |
| Blank / SDK reviewed batch | 6 | 4250 | 11194 | 26 |
| Blank / MCP full ardıcıl | 17 | 2299 | 43107 | 102 |
| Blank / MCP compact lean reviewed batch | 6 | 4408 | 19712 | 155 |

Sorğu və cavab baytları JSON-encoded application payload-dır; JSON-RPC framing, startup, kataloq və prose tokenləri daxil deyil. Binary base64, mətn və structuredContent faktiki qaytarıldığı şəkildə ölçülür. Kataloq ayrıca həqiqi `listTools()` ilə 369/897996 baytdan 19/52034 bayta (94.2% az) düşdü; bu yeni rejim deyil. Kataloq və execution timer ayrı; sistem axtarışı/describe bu dondurulmuş reseptin icrasında ölçülmür.

## Referans

CC0 sarcophagus, əvvəlki 292 piksellik ochre maskası, preview→fingerprint save→activate, component preview/apply və material adapt preview→fingerprint+explicit approved apply ayrı-ayrıdır; approved əvvəlcədən nəzərdən keçirilmiş QA resepti üçündür. Generic batch read-only preview-ləri dəstəkləmir, aralıq fingerprint və maskId öz girişinə bağlıdır; mövcud preview təhlükəsizliyi qurban verilmir. SDK-nın təkrar sınağında batch tətbiq edilmədi. İlk sadə lean icrasında tam layer descriptor olmadığına görə əlavə `asset.inspect` edilmişdi: 16 çağırış, 39009 cavab baytı (ayrıca `reference-naive-lean.json`). Yekun variant `structuredContent.result.changedLayers` və eyni cavabdakı `asset.layerCount===1` məlumatını istifadə edir; tam cavabda ID bərabərliyi də yoxlanılır. Text-only klientdə bu sahələrin olmaması halında `asset.inspect` ehtiyat yolu qalır. Beləliklə əlavə çağırış çıxarıldı: full→lean 15→15, cavab yükü 22.0% azalır (46955→36628). 30% çağırış azalması bu ssenaridə **ödənmədi**. Orijinal raster exact; named mask və selection metadatası bilərəkdən orijinala əlavə olundu, source pixel dəyişmədi. Son adapt nüsxəsi bir Undo ilə ləğv edildi. QA Passed.

## Blank canvas

32×32 native copper pot: 3 redaktə olunan qat, 12 eyni açıq əməliyyat (canvas, layer creation, 8 stroke, pivot/metadata). Ardıcıl üsul birbaşa manual yaratdığı öz qaralama assetini render+QA vasitəsilə ixracdan əvvəl yoxlayır. B üsulu eyni reseptin `workflow.preview` dry-run təsviri və QA, sonra reviewToken+expectedVersion atomik commit; preview version dəyişmir və final PNG ilə eynidir. Hər ikisində ayrıca bərabər QA və PNG/JSON export. Native PNG SHA256 exact. Bir isolated pixel warning hər rejimdə eynidir; texniki QA Warning (Failed deyil), rəsm premium iddiası deyil. Hər bir dəyişiklik batch-də bir Undo, ardıcıl 12 Undo. Execution ölçüsündən kənar Undo verification da `results.json`-da göstərilir.

SDK çağırışı 17→6 (64.7% az), cavab 45.8% az; MCP compact lean + reviewed batch birgə 17→6, cavab 54.3% az. Plan iki dəfə gedir (preview/commit), bu səbəbdən request baytları artır. MCP full vs compact-lean və batch birlikdə dəyişdiyindən effekt hər birinə ayrı yazılmır. Sadəcə bu kiçik fixture üçün müşahidə; 10× sürət, universal latency və token azalması iddia edilmir. MCP B variantı bu run-da daha yavaş idi. İsti/soyuq cache və sıra latency-yə təsir edir; ayrı statistik benchmark deyil.

Təkrar repo kökündən: `node sample/workflow-simplification/benchmark/measure.mjs`.
