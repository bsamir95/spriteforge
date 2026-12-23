# Native kənd hasarı və mağaza nişanı ailəsi

Beş orijinal, 1× native piksel modulu: qapaqlı dirək, 32px şərq-qərb relsi, 32px şimal-cənub relsi, bağlı çəpər qapısı və asma mağaza nişanı. SpriteForge SDK-nın `draw.stroke` və `workflow.batch` əmrləri ilə sıfırdan çəkilib; başqa layihədən şəkil götürülməyib və xarici generativ alət işlədilməyib. 3 redaktə olunan qat/modul, ikili alfa, sabit 32px dünya şəbəkəsi və yuxarı-soldan işıq.

## Modul yerləşdirmə (native piksel)

| Modul | Ölçü | Anchor / dayaq | Lokal toqquşma (x,y,w,h) |
|---|---:|---:|---:|
| fence-post | 12×26 | 6,22 | 4,20,4,4 |
| fence-rail-east | 32×26 | 0,22 | 0,20,32,4 |
| fence-rail-north | 14×58 | 6,54 | 4,20,4,36 |
| fence-gate | 32×26 | 0,22 | 0,20,32,4 |
| market-sign | 24×30 | 11,26 | 9,24,4,4 |

Şərq relsinin başlanğıcı dirəyin mərkəzidir; növbəti dirək 32px sağda, eyni dayaq y-sindədir. Şimal relsi ön (aşağı) uca bağlanır; arxa dirək 32px yuxarı yerləşir. Künc aktivi ayrıca bərkidilmiş şəkil deyil: eyni dirək və iki istiqamətdə relslərdən qurulur. Dirəklər eyni y-də relsdən sonra çəkilir. Bağlı qapı bir üfüqi relsin yerini alır; açıq keçid qapı modulunu çıxarmaqla yaradılır. Hər bir ayrı modulun lokal toqquşması açıq şəkildə göstərilib, dinamiki qapı animasiyası yoxdur. Açıq keçid və L küncü üçün bir bütöv düzbucaqlı toqquşma yaradılmır.

## Nəticə və təkrar

- `fence-kit-native.png` və `fence-paddock-native.png`: beş komponent, real `scene.stage.preview` ilə düzülmüş 384×288 xəritə.
- `modular-fence-comparison-native.png`: generic `modular_assembly.preview/apply` alətinin əsl nəticəsi (21 qat bağlı qapı, 18 qat açıq keçid, 21 qat künc). Modulların eyni qatları yenidən istifadə olunur və mənbə görüntüləri dəyişmir.
- Hər bir PNG üçün `.sfasset.zip` redaktə olunan arxiv; portativ layihələr `.spriteforge`.
- Müstəqil vizual QA: 8.2/10, məhdud kit qiymətləndirməsi. Relssiz boşluq və ya qırıq künc müşahidə edilməyib; nişan kiçik asma lövhə kimi oxunur. Bu qiymət bütün SpriteForge platformasına şamil edilmir.
- Səhnə saxlanıb yenidən açıldıqda və portativ layihə idxal ediləndə piksel çıxışı eynidir. Hər üç generic montajın preview/save/reopen, mənbə qorunması, editable ZIP və bir Undo sınağı keçirilib. Bu fixture ayrıca fiziki runtime və native Tiled sınağı iddia etmir.

```sh
node scripts/fixtures/asset-production/village-fence-kit.js
node scripts/fixtures/asset-production/replay-village-fence-modular.js
node --test tests/village-fence-kit.test.js
```
