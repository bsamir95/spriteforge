# Style DNA: bir çağırışla native asset paketi auditi

`quality.review_style_pack` mövcud `quality.review_prop_kit`, `reference_style.fit` və `export.reusable_asset` alətlərini əvəz etmir. Bu iş onların ümumi **native raster**, palitra, tam qeyri-şəffaf sərhəd və raster/metadata kontraktı qaydalarını bir geniş oxu əməliyyatında birləşdirir. Python, API açarı, PNG/ZIP yaratmaq və ya brauzer tələb olunmur.

## İstifadə

MCP compact/lean rejimində `system.search` ilə **style pack audit** tapılır; `system.invoke` çağırışının `tool` sahəsi `quality.review_style_pack`, `args` sahəsi aşağıdakı kimi ola bilər:

```json
{
  "items": [
    {"assetId":"oak","role":"tree","expectedGridStep":1,
     "physicalBoundsCells":{"width":[1,3],"height":[2,4]}},
    {"assetId":"traveler","role":"character","frames":[0,1,2]}
  ],
  "requireLockedPalette":true,
  "detail":"summary"
}
```

SDK: `await app.call('quality.review_style_pack', args)`. CLI: `spriteforge quality.review_style_pack '<JSON>'`. REST / mövcud web API: `POST /api/call`, `{"tool":"quality.review_style_pack","args":{...}}`.

- Bir item üçün `frame`, `frames` və ya `allFrames:true` (yalnız biri). Heç biri göstərilməsə 0-cı kadr yoxlanılır. Maksimum 100 unikal asset+kadr, 16 MP toplam, hər kadr 4 MP/2048 tərəf. Təkrar, limit aşımı və mövcud olmayan kadr bütün auditdən əvvəl rədd edilir.
- `detail:'summary'` (default) per-check sayları, faktiki kadr əhatəsi (`sampled` / `all`), məhdud 6 problem/baxış nümunəsi verir. Nümunələrdə `unknownChecks` ayrı göstərilir: naməlumluğu uyğunluq və ya xəta kimi təqdim etmirik.
- `detail:'rows'` eyni hesabatı bütün seçilən kadrların sübutları ilə qaytarır. Hər kadrın RGBA SHA-256, style profilinin versiyası və SHA-256, project reviewedVersion göstərilir. İkinci baxış üçün `expectedVersion` ilə əvvəlki versiyanı pin edin. Lean MCP tam strukturlaşdırılmış nəticəni saxlayır, qısa mətn hissəsində ümumi xülasə göstərir.
- Rəng yoxlaması görünən kompozitdən (alfa >0), siluet ölçü yoxlaması yalnız tam qeyri-şəffaf piksellərdən (alfa=255). Unlocked palitra uyğunsuzluğu advisory-dir; `requireBinaryAlpha:true` yalnız açıq sərt tələb olduqda partial-alpha hard xəta verir. Fiziki ölçü barədə yalnız reviewer tərəfindən verilən opaque visible bounds/tile unit müqayisəsi aparılır, real dünya ölçüsü çıxarılmır.
- Kamera/işıq yalnız reviewer `sourcePerspective` / `sourceLighting` məlumatından müqayisə edilir. Metadata bərabərliyi renderdə həqiqi piksel sıxlığını və ya perspektivi sübut etmir. Exact block candidate-ni avtomatik upscale xəta kimi təqdim etmirik; məlum grid kontraktı uyğunluğu ayrıca yoxlanır.
- Overlay/gizli qatlar, gameplay, engine export, bədii keyfiyyət təsdiqi, AI niyyət tanıması və avtomatik düzəliş daxil deyil. Raster/metadata kontraktı yoxlanılır, **PNG/ZIP hasil edilmir**, buna görə yeni alət export uyğunluğunu təsdiqləmir. Köhnə export aləti əvvəlki PNG/RGBA hash-lərini və ZIP-i eyni qaydada verir.

## Faktiki sınaq

Willow Market arxivindən 14 unikal assetin 87 kadrı (74 character kadrı daxil) əvvəlki SDK tədqiqat auditi ilə müqayisə edildi. 87/87 sətrdə RGBA hash, palette, alfa, opaque və full bounds, grid, deklarasiya, metadata və check status eynidir. Bir auditdə 87 native render. Project revision dəyişmədi.

Bu arxivdə 87 review-required, 0 hard mismatch; 74 character kadrında tileSize metadata fərqi, 87 unlocked palette advisory, 5 partial-alpha advisory, 87 grid unknown. Bunlar avtomatik bədii xətalar demək deyil.

Lokal SDK, native cloud prosesdə (şəbəkə olmadan, import vaxtı ölçülməyib), eyni 87 kadr:

| Metod | Çağırış | Soyuq / isti | JSON ölçüsü |
|---|---:|---:|---:|
| Əvvəlki source-only audit | 226 | 4107 / 4810 ms | 1 509 305 B daxili cavab, 195 907 B yekun |
| Direct rows | 1 | 679 / 119 ms | 199 386 B |
| Direct summary | 1 | 703 / 84 ms | təqr. 4,9 KB |

Vaxt bu konkret ölçməyə aiddir, SLA deyil; cache və cihazdan asılıdır. `rows` əhatəni azaltmır, daha böyük cavab verir. Summary cavab ölçüsünün dəqiq təkrar ölçüsü SDK envelope və nümunələrdən asılıdır. Köhnə alətlərə ikinci opaque scan əlavə edilmədi; shared accumulator istifadə edilir.

SDK/CLI/REST/compact lean MCP parity, legacy export-un içindəki PNG/JSON baytlarının eyniliyi (ZIP başlığının mövcud timestamp davranışı saxlanılır), read-only revision, limit/stale/missing/duplicate/hidden/empty, registry discovery və legacy contract sınaqları aparılıb. UI redesign bu mərhələdə edilməyib; yeni alət eyni REST core səthində mövcuddur.

Müstəqil köhnə commit müqayisəsi: 13 Reference Style Fit JSON bayt-bayt eyni; 16 export metadata + ZIP **77 464 bayt** eyni (mövcud ZIP timestamp dəyəri dondurularaq), 12 prop-kit cavabı eyni, 12/12 render köhnə/yeni eyni. Bu yoxlanılan konkret səthlərə aiddir, bütün ixrac formatlarına ümumiləşdirilmir.

## Böyük asset kolleksiyaları: səhifəli istehsal yoxlanışı

Eyni `quality.review_style_pack` əməliyyatında explicit `items` seçiminə alternativ olaraq `scope` verin. Hər iki seçim eyni anda qəbul olunmur. Bu rejim bütün asset ID-lərini və kadrlarını əl ilə sadalamaq məcburiyyətini aradan qaldırır:

```json
{"scope":{"frames":"all","pageFrames":100,"requireBinaryAlpha":true}}
```

- `scope.assetIds` buraxıldıqda layihənin bütün assetləri stabil ID sırası ilə yoxlanılır; konkret ID siyahısı veriləndə onun sırası və seçimi saxlanır. `frames:"first"` yalnız birinci kadrı, default `"all"` bütün kadrları seçir.
- Default 50, maksimum 100 kadr/səhifə; hər səhifə əvvəlki 16 MP toplu və 4 MP/kadr limitlərinə tabedir. Böyük animasiya səhifələrə bölünür; kadrlar atlanmır. Boş layihə 0 kadr qaytarır.
- `page.nextCursor` növbəti çağırışın `scope.cursor` sahəsinə, `reviewedVersion` isə həmin çağırışın `expectedVersion` sahəsinə verilir. Layihə, seçim və audit siyasəti dəyişərsə davam etmir; yenidən başlamaq lazımdır. `page.remainingFrames` qalan kadrları göstərir, null cursor tamamlanmadır.
- Default compact xülasə və tam coverage əvvəlki kimi saxlanır. `scope.includeAssetSummary:true` hər səhifədə asset adını, kadr intervalını, ölçülmüş palette/alpha/grid/scale/metadata problemlərini və deklarativ anchor koordinatlarını əlavə edir. Asset bir neçə səhifədə təkrarlana bilər; bu, **səhifə-lokal** nəticədir.
- Anchor normalizə olunmuş canvas metadata-sıdır, ayağın və ya ağac kökünün həqiqi yerə oturuşunu sübut etmir. `page.anchorWarningAssets` və `page.contractWarningFrames` ayrıca göstərilir; köhnə texniki status tərifi və explicit cavab dəyişmir. Gizli qatlar, kadrarası anatomik/anchor hərəkəti, PNG/ZIP/Godot/Phaser ixracı, bədii qəbul ayrıca sınaq tələb edir.
- Brauzerdə **Palitra seçimləri → Daşına bilən üslub profili → Asset paketinin ilkin yoxlanışı** bölməsini açın. 25 kadr/səhifə, əvvəlindən yoxlama və növbəti səhifə, yalnız oxu. İngilis/Azərbaycan interfeysi. Mənbə dəyişmir, yenidən rəngləmə və ixrac avtomatik aparılmır.

### Real istehsal arxivlərində yoxlama

Repo xaricindəki Forest V3 (258 asset, 458 kadr) və Wood (189 asset, 189 kadr) arxivləri ayrı müvəqqəti layihələrə import edildi; mənbə SHA və bütün workspace revision dəyişmədən saxlanıldı. 647/647 kadr tam və təkrarsız əhatə, explicit rows ilə dəqiq JSON uyğunluğu, SDK/CLI ilk səhifə parity. 7 səhifədə binary alpha və locked palette ilə 0 palette-xarici piksel, 0 hard texniki mismatch, 0 anchor və raster-metadata xəbərdarlığı. Bu nəticə bədii qəbul və runtime export sınağı deyil.

| Eyni 647 kadr | Sorğu JSON | Cavab JSON | Lokal vaxt (şəbəkəsiz) |
|---|---:|---:|---:|
| Əvvəlki explicit summary (7 çağırış, rollar asset kateqoriyası) | 43 534 B* | 55 469 B | 1 054 ms |
| Scope summary (7 çağırış) | 1 202 B | 58 122 B | 1 731 ms |
| Scope + hər assetin səhifə-lokal xəbərdarlığı | — | 218 197 B | ayrıca benchmark deyil |
| Scope detal rows | — | 1 476 315 B | 1 167 ms |

* Explicit rows request-də əlavə `detail` sahəsi daxil. Eyni yoxlama məzmunu ilə əsas fayda seçim/kadr siyahılarının əl ilə qurulmaması və versiyaya bağlı iterasiya, daha az sorğu baytı və lazımi asset detalının istəyə bağlı olmasıdır. Compact cavab əvvəlki explicit summary-dən bir qədər böyükdür; vaxt cihaz/cache-dən asılıdır, sürət artımı iddia edilmir. Arxivlər və şəkillər repoya əlavə edilməyib.

Təkrar yoxlama:

```sh
node --test tests/style-pack-scoped.test.js tests/style-pack-runtime.test.js tests/style-pack-runtime-adversarial.test.js
node scripts/check-style-pack-scoped-real.js /path/to/forest.spriteforge /path/to/wood.spriteforge
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-style-pack-scoped-browser.js /path/to/forest.spriteforge /path/to/screenshots
```

Fokus: 7/7 test, stale cursor, scope/policy dəyişikliyi, boş layihə, 16 MP sərhədi, sonrakı kadrdakı palette xətası, compact lean MCP cursor text/structured parity. EN1440 və AZ390 actual browser: eyni layihə iki səhifədə yoxlanıldı, revision dəyişmədi.
