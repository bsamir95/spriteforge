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
