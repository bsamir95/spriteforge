# Birgə palitra baxışından redaktəolunan surətlər

Baza `405f7c3`. Mövcud Adaptive shared palette fərqli ölçülü sprite-ların vahid perceptual palitrasını hesablayır və nəticəyə baxış verir. Əvvəlki mərhələdə bu qrup baxışı yalnız oxuma üçündür. Kit Edit başqa işlək alətdir: RGB nearest normalize və dəqiq verilmiş remap ilə statik rastr surətləri yaradır. Lakin RGB normalize eyni OKLab nəticəsi deyil, Kit Edit-də qorunan maska/lay metadata-sının saxlanması bu ssenaridə təmin olunmur; əvvəlki qrup preview-u isə dəyişən rənglərin yalnız ilk 16-sını göstərirdi. Bu səbəbdən qrup hesablamasını olduğu kimi saxlamaq üçün həmin nəticənin tam xəritəsini mövcud atomic workflow-a ötürmək lazımdır.

## Yeni iş axını (yeni MCP aləti yoxdur)

- Eyni layihədə native ölçüyə hazırlanmış fərqli sprite-ları PNG kimi import edin. Reference Studio → Prepare → Adaptive shared palette → Review with other sprites.
- Hədəf rəng sayı və istəyə görə exact pin rənglər seçilir; kilidli Project Style Profile varsa solver yalnız onun palitrasından istifadə edir. Palitra kilidli deyilsə, yalnız seçilmiş qrup üçün namizəd ümumi palitra hesablanır; bütün layihəyə tətbiq olunmur.
- Uyğun birqatlı rastr qrupunda bütün üzvlərin əvvəl/sonra native görüntüləri ayrıca mövcud preview sorğuları ilə alınır. Hər sorğuda cari project version və eyni copy-plan fingerprint-i yoxlanır. Hər sprite üzrə dəyişən rəng/piksel sayı, orta/P95/maksimum OKLab × 100 fərqi göstərilir.
- Bütün görüntülər gəldikdə və parametrlər dəyişmədikdə `Save shared palette copies` seçimi aktivləşir. Bir `workflow.batch` daxilində mövcud `asset.duplicate` və `palette.map_layers(respectProtectedRegions:true)` çağırılır. Bütün üzvlər ayrı, müstəqil redaktəolunan draft surətləridir (rəngi dəyişməyən üzv də qrup dəstinə ayrıca surət kimi daxil edilir).
- Mənbə aktivləri, Project Style Profile, native ölçülər, alpha, pivot, anchor, collision metadata, qorunan sahələr, material maskaları və seçim toxunulmazdır. Approved mənbə mövcud təsdiqi ilə qalır və yeni nəticə təsdiqlənməmiş draft olur. Bir Undo bütün yeni surətləri götürür, Redo bərpa edir. Stale project version və batch xətası bütöv əməliyyatı dayandırır.
- Hazırkı preview özü read-only olaraq qalır. `palette_create_copy` qrup fingerprint-i ilə istifadə edilmir; onun əvvəlki tək-aktiv kontraktı dəyişməyib.

### SDK/MCP mövcud workflow-dan istifadə

`pixel_refinement.palette_preview` əvvəlki kimi `companionAssetIds`, `maxColors`, `pinnedColors` və cari `expectedVersion` qəbul edir. Yalnız uyğun qrupda optional **`groupCopyPlan`** cavab sahəsi mövcuddur: `mapping` (tam dəyişən rənglərin xəritəsi), `targets` (assetId, layerId, name, changedPixels və native əvvəl/sonra RGBA SHA256) və cari `expectedVersion`. Hər üzvü sırayla aktiv asset seçib eyni dəsti soruşaraq onun vizual nəticəsini və ortaq plan fingerprint-ini yoxlayın. Qəbul edərkən aşağıdakı kimi mövcud local batch hazırlayın; alternativ generator, style update və ya yeni external provider lazım deyil.

```js
// plan: bütün native nəticələri yoxlanmış həmin qrupun groupCopyPlan sahəsi
const steps = plan.targets.flatMap((target, i) => {
  const alias = 'paletteCopy' + i
  const duplicate = {
    tool: 'asset.duplicate', as: alias,
    args: { assetId: target.assetId, name: target.name.slice(0, 72) + ' palette copy' }
  }
  return target.changedPixels ? [duplicate, {
    tool: 'palette.map_layers',
    args: {
      assetId: '$' + alias + '.assetId',
      layerIds: [target.layerId],
      mapping: plan.mapping,
      respectProtectedRegions: true
    }
  }] : [duplicate]
})
await sdk.call('workflow.batch', { steps, expectedVersion: plan.expectedVersion })
```

Hər kəsin mövcud generic workflow batch-də başqa əmrlər hazırlaya bilməsi onun əvvəlki davranışıdır. Preview plan fingerprint-i yeni server-side icazə/commit token deyil; burada reviewed native hash-lər və dəyişməyən project version-dan istifadə edilir. Yeni tool/schema/ID yoxdur.

## Praktiki məhdudiyyət

Maksimum 8 statik standalone aktiv; 256×256 per canvas, əvvəlki 4MP/64MP render və 8192 source color limitləri qalır. Surət planı yalnız bütün üzvlərin görünən, 100% opacity, normal blend, orijinal canvas koordinatında, mask/override/rig/vector/attachment/native contour olmayan birqatlı rastrları olduqda, heç bir lay kilidli və ya aktiv archived olmadıqda, ən azı bir piksel dəyişəndə və tam dəyişən RGB xəritəsi **256 rəngdən çox olmayanda** yaranır. Digər qruplar əvvəlki view-only davranışını saxlayır; heç bir məcburi flatten, rəng genişləndirməsi və ya avtomatik palitra dəyişikliyi yoxdur. Çox yüksək rəngli AI şəkillərində mövcud təhlükəsiz hazırlama və alət limitləri ayrıca tətbiq olunur. Bu, üslubun kamera/ölçü/işıq/material consistency-sinin bütöv həlli və ya bədii keyfiyyət zəmanəti deyil.

## Real GPT referans PNG pilotu

Ayrı referans mühit pilotunda hazırlanmış 64-rəngli native PNG-lərdən dördü faktiki brauzer input-u vasitəsilə boş layihəyə import edildi: cottage, forge, oak, birch. Bütün 7 şəkli bir dəfəyə məcburi qəbul etdirmək məqsədilə limit artırılmadı. Bu dörd şəkil birlikdə 255 fərqli görünən RGB rənginə malikdir; 223 tam xəritə əmri ilə 32 ümumi rəngə endirildi. 17 675 görünən pikseldən 11 564 dəyişdi; orta perceptual fərq 1.2764, P95 3.2232 və maksimum 13.5931.

| Aktiv | Native ölçü | Dəyişən/görünən piksel | Mean / P95 / Max (OKLab × 100) |
|---|---:|---:|---:|
| Cottage | 116×88 | 3888 / 6734 | 1.1557 / 3.2987 / 6.7866 |
| Forge | 128×92 | 4403 / 7219 | 1.1390 / 2.8761 / 13.5931 |
| Oak | 76×72 | 2222 / 2586 | 1.7023 / 3.7598 / 4.7811 |
| Birch | 54×74 | 1051 / 1136 | 1.8952 / 3.5992 / 7.0610 |

![Native 1× müqayisə: yuxarı 64-rəngə hazırlanmış mənbələr, aşağı vahid 32 rəngli ayrıca editable surətlər](../sample/pro-group-style-apply/native-before-after.png)

Vizual müşahidə: ev və ağac siluetləri, native ölçü və alpha saxlanıldı. Əsas rəng ailələri görünür, amma dam, metal/daş cool kölgələri və bəzi yarpaq çalarları sıxıldı. Xüsusən forge-də yüksək maksimum fərq və bir neçə tünd materialın birləşməsi görünür; bu, keyfiyyət artımı kimi təqdim edilmir. Bütün referanslar başqa istiqamətin GPT-generated orijinal nümunələrindən hazırlanıb, yeni əl işi art və ya təlim datası deyil.

Real Chromium EN1440 və AZ390 (touch-enabled viewport, fiziki telefon deyil) 4/4 input import, 4/4 exact preview-vs-committed RGBA, source/Project Style Profile toxunulmaz, bir atomic batch, Undo/Redo və 4/4 portable reopen. Native source proof SHA-ları, tam per-asset ölçülər/metric, müqayisə və screenshots [sample/pro-group-style-apply/](../sample/pro-group-style-apply/) tam Git checkout-da mövcuddur. Test: 20/20 fokus (4 yeni, mövcud qrup/adversarial/frozen registry daxil) və ayrıca Approved source kontrolu ilə 4/4 yeni test. Yeni istifadəçi və tam release reqressiyası iddia edilmir.

## Compact MCP ölçüsü və geriyə uyğunluq

Eyni dörd PNG və eyni SQLite reviziyasında köhnə və yeni actual compact lean MCP sorğusu müqayisə edildi (baza checkout-da yoxlanılan core/registry/mcp mənbələri 405f7c3 ilə dəyişməz). Flat group JSON wire **52 867 → 61 664 B** (+8 797 B), tam plan özü 8 780 B (223 dəyişən RGB). Compact mətn 305 B və 2 native PNG eynidir, base64 mətnə təkrarlanmadı. Yeni optional plan çıxarıldıqdan sonra mövcud nəticə tam bərabərdir. Bir üzvə ikinci, boş redaktəolunan qat əlavə ediləndə hər iki versiyanın layered group wire **52 866 B**, structured **3 247 B**, 305 B mətn və 2 native şəkil tam eyni qaldı; plan yoxdur. Bu əlavə payload yalnız istifadəçi/agent companion group-u açıq seçəndə və uyğun düz rastr qrupunda yaranır; default single preview və əvvəlki layered group payload-u artmır. 32 HEX palitrası və tam mapping digest-i [compact comparison JSON](../sample/pro-group-style-apply/compact-comparison.json)-da saxlanılıb. Repro: SPRITEFORGE_GROUP_COPY_FIXTURES və SPRITEFORGE_GROUP_COPY_BASELINE mühit dəyişənlərini prepared PNG qovluğu və əvvəlki checkout üçün verib node scripts/check-group-palette-copy-compat.js <out> çağırın.

Əvvəlki 5 laylı qrupun real EN1440/AZ390 regression sınağı yenidən keçdi: Save shared palette copies görünmür, köhnə read-only preview qalır.
