# Eyni rastr qatında material rollarının maska ilə dəqiq uyğunlaşdırılması

Baza `3f94523`, ayrıca `work/pro-material-style-cohesion`. Məqsəd AI-dən idxal edilmiş tək editable rastrda eyni RGB rəngini istifadə edən müxtəlif materialları ayrı qayda ilə uyğunlaşdırmaqdır. Gözəl şəkil, avtomatik semantik tanıma və ya universal üslub köçürməsi iddiası deyil.

## Sübut olunan iş axını boşluğu

Mövcud `reference_style.adapt_preview/apply` çoxtonlu material uyğunlaşdırmasını, dəqiq pin, qorunan sahə və kontrast risklərini dəstəkləyir, ancaq part-lar əvvəllər yalnız ayrı təcrid olunmuş layer-lər idi. Eyni layer ID-si qayda olaraq bir dəfə qəbul edilirdi; bütün görünən təhlükəsiz piksellər həmin materiala daxil olurdu. GPT orijinal referansından native hazırlanan asset isə adətən tək rastr qatıdır. Bir neçə material eyni RGB-ni paylaşanda bütün qatı rəngləmək əlaqəsiz məkanları da dəyişir.

Named material mask aləti artıq mövcuddur. Alternativ olaraq `reference_component.multi_apply` ilə ayrıca layer-lər qurmaq mümkündür; bu, həqiqətən ayrıca hissələrin redaktəsi lazım olanda faydalıdır. Lakin sadəcə regional rəng qaydası üçün təcrid edilmiş lay strukturunu dəyişmədən əvvəlcədən saxlanmış material maskasını birbaşa işlətmək mümkün deyildi. Adi `layer.split_selection` frame override yazır və material adaptation bu override-i qoruyucu qayda ilə rədd edir. Buna görə yeni alət deyil, mövcud iş axınına kiçik əlavə edilib.

Sahə üzrə rəng seçiminə ilham: [Aseprite Replace Color](https://aseprite.org/docs/replace-color/), [Krita Selection Masks](https://docs.krita.org/en/reference_manual/layers_and_masks/selection_masks.html). Heç bir xarici kod və asset köçürülməyib.

## İstifadə və təhlükəsizlik

1. Mövcud seçim və `material_masks.preview/save` ilə istifadəçi tərəfindən yoxlanmış adlı material maskalarını saxlayın (rəng siyahısı, spatial selection, lazım gələrsə topmost ownership). Rəng ID-si semantik material tanıması deyil.
2. Reference Studio → **Adapt full material tones**. Layer və istəyə bağlı **Material mask scope** seçin. Swatches yalnız həmin maskadakı görünən, təcrid olunmuş editable rəngləri göstərir. Eyni layer üçün bir neçə kəsişməyən maska ilə müxtəlif rolları (məsələn taxta, şüşə) seçmək mümkündür.
3. Hər rolun Project Style ramp-ını və lazım olduqda 5–12 artıq təsdiqlənmiş palette detail rəngini seçin. Before/After, dəyişən pixel mask, qalan palette-xarici piksellər, collapsed/reversed edge xəbərdarlıqlarına baxın. Nəticə bəyənilmirsə tətbiq etməyin.
4. Yalnız qəbul edilmiş preview+version+fingerprint ilə saxlayın. Yeni editable duplicate, bir Undo; source layer/maska/protection/ölçü/anchor/pivot/collision dəyişmir.

SDK/CLI/MCP də əvvəlki alətlərdən istifadə edir:

```js
const args = {
  assetId, expectedVersion,
  parts: [
    {layerId, materialMaskId: woodMaskId, projectMaterial: 'wood'},
    {layerId, materialMaskId: glassMaskId, projectMaterial: 'glass'}
  ]
}
const review = await sdk.call('reference_style.adapt_preview', args)
// Native görüntü və xəbərdarlıqlar istifadəçi/agent tərəfindən yoxlanıldıqdan sonra:
await sdk.call('reference_style.adapt_apply', {
  ...args, fingerprint: review.result.fingerprint, approved: true
})
```

Mövcud üç schema-ya optional `materialMaskId` əlavə olunub: `reference_style.swatches`, `reference_style.adapt_preview`, `reference_style.adapt_apply`. JSON schema ölçüsü dəqiq +157 bayt ×3 =471 bayt; heç bir yeni tool ID, description/discovery və compact startup dəyişiklik yoxdur. Ancaq həmin optional sahə çıxarıldıqda hər üç tarixi input SHA tam bərabərdir. Frozen oracle dəyişdirilməyib; test dəqiq əlavə sahəni yoxlayıb normallaşdırır.

- Bütöv layer + mask eyni layer-də, eyni maskanın təkrarı/kəsişməsi, mövcud olmayan material maskası, dəyişmiş version/fingerprint, non-isolated, locked və offset layer-lər fail-closed. İki explicit mask kəsişərsə, hətta cari piksellər qorunan və ya şəffaf olsa da, seçim aydın olana qədər rədd edilir.
- Named material mask canvas koordinatında sabit seçimdir; source rəng dəyişdikdə semantik olaraq yenidən təsnif edilmir. Review cari rastr və qoruma ilə yenidən hesablanır. Qorunan, partial alpha və üst-alt örtüşən pixel dəyişmir.
- Masklar eyni layer üzərində müxtəlif role map-lərlə ayrı hesablanır, yalnız disjoint dəyişən RGBA pikselləri birləşdirilir; layer split/flatten və yeni pin rəngi yaradılmır. Əvvəlki maskasız davranış/fingerprint yolu saxlanılıb.
- Hələ eyni anda çoxsaylı materialların birgə strong-contact optimallaşdırması yoxdur; mövcud `preserveContacts` bir explicit detail role üçün qalır. Formula bədii qiymət vermir.

## Real GPT referansları: dəmirçi və ağac

Əvvəlki original GPT PNG-lərdən native 64-color, 128×92 dəmirçi və 76×72 enli ağac götürüldü. Mövcud 28 rənglik Willow palitrası dəyişdirilmədən **ayrıca staging layihəsində** explicit stone/wood/bark/leaves ramp planı saxlanıldı. Source PNG-lər toxunulmazdır. Dəmirçidə dam səthləri və qapı üçün iki əl ilə seçilmiş polygon/rect mask, şüşə və isti ocaq parıltısı ilə damdakı dörd detal pixel üçün qoruma. Ağacda əl ilə müəyyən edilmiş foliage və bark rəng siyahıları, qeyri-müəyyən qalan 64 pixel toxunulmaz, kök təması qorunur.

| Aktiv | Dəyişən px | Qorunan görünən px | Masklardan kənar görünən px | Collapsed / reversed kontrast |
| --- | ---: | ---: | ---: | ---: |
| Dəmirçi | 2 306 | 316 | 4 909 | 1 322 / 20 |
| Ağac | 2 514 | 8 | 64 | 2 083 / 33 |

Hər iki source-də alpha və bütün qorunan/unmapped RGBA tam eynidir. Görünən dam/qapı scope 2 082/228 px; ağac foliage/bark 2 029/493 px. Dəmirçidə qorunan şüşənin mavi və ocağın isti aksenti qlobal palitra azaltması kimi itmir. Bununla belə dam daha dənəli və göyə çalan olur; **bədii kandidat rədd edilir**. Ağacın yaşılı xəritəyə yaxınlaşır, ancaq qabıq narıncılığı və diffuz forma, çoxlu collapsed/reversed xəbərdarlıqları qalır. Müstəqil vizual baxış: dəmirçi 8,1→7,5 (rədd), ağac 7,8→7,8 (keyfiyyət yüksəlişi deyil), səhnə 7,5 sabit. Heç bir variant premium və production default deyil. Xüsusi maska aləti yaxşı işləsə də, input həcm, texnika, kamera və işığı material rəngi yolu ilə təkbaşına bərpa etmir.

![Dəmirçi 1×: sol native 64 rəng source, sağ scope kandidat](../sample/pro-reference-material-mask-cohesion/forge-comparison-native.png)

![Ağac 1×: sol native 64 rəng source, sağ scope kandidat](../sample/pro-reference-material-mask-cohesion/oak-comparison-native.png)

Real Willow səhnəsində iki eyni native 64 rəngli source placement ilə onların scoped surətlərini müqayisə etdi. Eyni 384×320 terrain, placement, pixelScale 1; **4 820 dəyişmiş scene pixel = 2 306+2 514**, mask xaricində 0 dəyişiklik. 3/3 portable scene və iki rastr exact reopen. Səhnə baselines source64 vs scoped, köhnə shared32 ilə fərq qarışdırılmır. Əvvəlki scene/style/source asset toxunulmayıb.

![Real xəritə 1×, sol eyni native source yerləşdirmələri; sağ yalnız iki scope kandidat](../sample/pro-reference-material-mask-cohesion/scene-before-after-native.png)

Source-only proof [qovluqda](../sample/pro-reference-material-mask-cohesion/) mask PNG-ləri, native müqayisə və JSON göstəriciləri var. Böyük editable context archive və 4× şəkillər təkrarlana bilir, repository-də təkrar blob saxlanmır.

## Sınaq əmrləri

```sh
node scripts/reference-environment-scene.mjs
node scripts/reference-material-mask-cohesion.mjs
node --test tests/reference-style-mask-scope.test.js tests/reference-style-adapt.test.js tests/material-mask-ownership.test.js
node --test tests/reference-style-adapt-parity.test.js tests/workflow-discovery-independent.test.js
CHROMIUM=/usr/bin/chromium node scripts/check-reference-style-mask-browser.js
```

**Yekun fokus test:** 13/13 keçdi, 0 fail/skip/cancelled, 22,074 s. Üç synthetic core guard sınağı, yeni scoped SDK/CLI/REST/compact lean MCP preview/apply parity, əvvəlki maskasız full-tone adaptation/parity və frozen registry/discovery sınaqları yaşıl. Faktiki iki real reference scene replay də uğurludur.

**Actual Chromium 158, EN 1440px və AZ 390px:** 2/2 keçdi (390px touch-enabled viewport, fiziki telefon deyil). Real dəmirçi source-də eyni layer-də iki saved mask: dam 1 547 px (4 qorunan), qapı 228 px; 1 771 dəyişən px. Bütöv layer 64 source swatch, dam scope 24; UI scope dəyişəndə əvvəlki preview invalid, təkrar eyni mask rədd, exact preview-copy, source/maska toxunulmaz, bir Undo və 0 overflow/page error. [Brauzer dəlili](../sample/pro-reference-material-mask-cohesion/browser/). Əvvəlki sistem wrapperinin binary-si cloud suspension-dan sonra əlçatan deyildi; faktiki Chromium yenidən ayrıca quraşdırılıb və sınaq keçirilib. Bu mərhələdə tam release reqressiyası iddia edilmir. Main/push/release yoxdur.
