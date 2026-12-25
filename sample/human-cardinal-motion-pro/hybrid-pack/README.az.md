# Sağ görünüş: seçilmiş hibrid animasiya paketinin köçürülməsi

Mövcud `timeline.preview_motion_pack` / `timeline.apply_motion_pack` alətlərində əlavə könüllü seçim:

```json
{
  "assetId": "target-id",
  "sourceAssetId": "donor-id",
  "tags": ["floor-pickup", "fish-cast"],
  "targetFrame": 0,
  "artwork": {
    "layerPairs": [
      {"sourceLayerId": "donor-crate-id", "targetLayerId": "target-crate-id"}
    ],
    "copyLayerOrder": false
  }
}
```

Təsdiqlənmiş önizləmənin `reviewToken` və `reviewedVersion` (icrada `expectedVersion`) dəyərləri ilə icra edilir. Yalnız eyni ölçülü, həndəsi və istiqamətcə eyni skeletlərdə işləyir. Hədəf seçilən layların bazadakı x/y, maska, görünmə, opacity və blend müqaviləsi, həmçinin sərt sümük bağlanması və pivotu donora uyğun olmalıdır. Hər seçilmiş layın donor kadrındakı lokal pikseli (boş override olduqda donorun öz baza pikseli), x/y və opacity yeni müstəqil kadr cel-lərinə köçürülür. Hədəfin seçilməmiş layları neytral hədəf celi ilə davam edir. Donorun və hədəfin əvvəlki kadrları, skeleti və baza layları dəyişmir. Canlı celLink ötürülmür. Qat sırasını bütün donor/hədəf layları qarşılıqlı tam uyğunlaşdırdıqda köçürmək olar.

Qadağa: retarget ilə eyni vaxtda artwork, yeni lay və sümük yaratmaq, socket/mesh/legacy joint, native contour, qorunan hədəf və seçilmiş kilidli lay, uyğunsuz pivot, maska və ya baza yerləşməsi. Audio/gameplay və qeyri-standart metadata avtomatik daşınmır. Qismən seçilmiş laylarda kompozisiya və occlusion ayrıca yoxlanmalıdır; eyni bütöv görünüşə zəmanət verilmir.

## Gerçək native sınaq

```sh
node sample/human-cardinal-motion-pro/hybrid-pack/replay.mjs
```

Giriş: `output/human-hybrid/input/human-right/editable.spriteforge` (SHA256 `6e8dded226c73bd6412e14c2ba106fa061edbc50e7c52d81273f82858dc4d441`). Əvvəlki real 95 kadrlıq native sağ personajı (`77ebc419-f80`) yalnız mövcud API ilə dublikatlaşdırıb beş klip hədəfdən silindi. Skeletal-only, 6 laylı qismən preview və 26 laylı tam transfer müqayisə edildi. 66 əvvəlki kadr dəyişmədən qaldı; köçürülən 29 kompozit kadr və 754 (29×26) tək lay təsviri donorla piksel-piksel eyni. 527 açıq cel, 227 baza fallback. Godot/Phaser paketi daxilində 194 atlas kadr istinadı tam eynidir; portable açılış eynidir. Canlı engine gameplay testi deyil.

Native 1×, nearest-neighbor 4×, müqayisələr və yoxlama JSON-u `output/human-cardinal-hybrid-pack/` qovluğunda yaradılır. Bu işlək köçürmə vasitəsidir, yeni bədii generator və ya avtomatik təmas sintezi deyil.
