# Yetkin kənd evi — sakit yer səthi və təmas modulları

Bu əlavə ailə əvvəlki Pilot10/Pilot12 materiallarını əvəz etmir. Altı 32×32 native source: `fine-meadow-{a,b,c}`, `packed-earth-{a,b,c}`. İki kiçik prop: `ashlar-step` (34×18, anchor [17,14], keçilə bilən pillə, avtomatik toqquşma yoxdur), `yard-woodpile` (35×22, anchor [17,19], lokal collision x5,y13,w26,h6).

- 13 əvvəlki əsas palitra rəngi qorundu; yeni evin paylaşılmış muted daş və taxta rəngləri əlavə edildi. Üç native qat/material, bərk alfa, hər material ailəsində 2px eyni kənar bandı.
- Əvvəlki iri oval ot stamp-ları və iri daşlar əvəzinə əl ilə planlanmış qısa 1–8px klasterlər. Hər variant ayrı native rasterdir; random noise və xarici şəkil yoxdur. `draw.pixel_runs`, `draw.stroke` və mövcud `draw.material_courses` (daş pillənin üst səthi) SpriteForge SDK vasitəsilə işlədilib. Mövcud sxemlər təkrar yazılmayıb.
- **A/B**: eyni Pilot10 640×448 əyri yol resepti və eyni maska (42,398 path alpha pikseli). Sol əvvəlki, sağ yeni; yeni 28,120 ot və 3,804 yol pikseli dəyişdi. Sadə ot əsas rəngindən fərqli olan piksellər 25,975→10,071; yol 3,690→1,991. Əsas RGB-dən Öklid məsafəsi >25: ot 1,014→643, yol 872→191. Bunlar vizual səssizlik göstəriciləridir, bədii bal deyil.
- Müstəqil vizual QA real 1× A/B-də iri dəyirmi təkrarın aradan qalxdığını və daha sakit nəticəni təsdiqlədi. Kiçik klasterlər hələ bir qədər müntəzəm görünür; mühit özlüyündə premium xəritə deyil. Evin yanında 14–22px enli qısa yol, daş pillə və meşə-fonu ilə kompozisiya ayrıca yoxlanmalıdır.
- Native atlas tikiş yoxlaması 0; 8 editable arxiv müstəqil idxalda tam eyni piksel; portativ layihə bərpası, iki material ailəsində eyni alpha mask və köhnə mənbələrin dəyişməməsi yoxlanıb. Bu fixture runtime fizikasını ayrıca yoxlamır.

```sh
node scripts/fixtures/asset-production/mature-yard-grounding.js
node --test tests/mature-yard-grounding.test.js
```

`fine-ground-compare-native.png`: 1× actual continuous-terrain renderer, əvvəlki və yeni. `grounding-kit-native.png`, `grounding-kit-3x.png`: six tiles and two contact props. `mature-yard-grounding.spriteforge`: native project. `grounding-proof.json`: exact source operations, dimensions, render hashes, A/B values and scene.
