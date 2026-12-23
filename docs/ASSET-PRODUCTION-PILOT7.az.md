# SpriteForge — yeni üslubda Saffron Courtyard pilotu

**Hədəf:** əvvəlki yaşıl kənd palitrasından asılı olmayan, günəşli karvan həyəti mövzusunda orijinal, redaktə oluna bilən native asset paketi ilə bütöv istehsal axını yoxlanılır. Bu yeni avtomatik şəkil generatoru deyil.

## Ortaq bədii qaydalar

- 32×32 dünya toru, 1 native dünya pikseli, 3/4 yuxarıdan kamera, üst-sol işıq və alt-sağ yer kölgəsi. Proplar yumşaq resize və ya səhnədə təsadüfi miqyaslandırılmır.
- İsti qum, terrakota və tabaşir rəngləri; firuzəyi və zeytun bitkiləri məhdud vurğu kimi. Seçici tünd isti kontur; materialı tanımaq üçün böyük piksel qrupları, xırda təsadüfi nöqtələr yox.
- Daxili miqyas: bina qapısı təxminən 10–15×22–28 px, ağacın təkcə gövdəsi toqquşma sahəsi, saxsı qabların ağzı və həcm fərqi native ölçüdə oxunmalıdır.
- Hər prop öz redaktə edilə bilən qatları, native PNG və metadata ilə yaradılır. Xarici hazır rəsm və ya generativ şəkil idxal olunmur.
- Qum və daş zolağı ayrı 32px texture-lardır. Mövcud Blob47 və map alətlərindən istifadə edilir. Atlas texniki keçsə də, qıvrımlı və təbii keçid ayrıca vizual qiymətləndirilməlidir.

## İstinad prinsipləri

- [SLYNYRD — Top Down Tiles Part 2](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2): uzun əlaqəli qum piksel qrupları, materialı ayıran kontrast və kənar kölgələri.
- [SLYNYRD — Top Down Objects](https://www.slynyrd.com/blog/2019/9/18/pixelblog-21-top-down-objects): ortaq dünya miqyası, daş/torpaq tonlarının əlaqəsi və ayrıca kölgə.
- [Ters.co — Oasis](https://tersco.itch.io/ters-oasis): ayrıca terrain, dekor, material və atlas axınının məhsul nümunəsi. Onun rəsm faylları istifadə olunmur.


## Nəticələr

| Native obyekt | Kətan | Müstəqil subyektiv qiymət |
|---|---:|---:|
| Saffron Gate karvansaray binası | 112×104 | 8,4/10 |
| Keramika satıcısı | 84×74 | 8,4/10 |
| Üç saxsı qab qrupu | 48×42 | 7,8/10 |
| Əyilmiş xurma | 56×88 | 7,5/10 |
| Qoşa gövdəli xurma | 68×72 | 7,5/10 |
| Aqava | 32×32 | 8,1/10 |
| Qum + daş döşəmə | hər biri 32×32 | 7,2/10 |

8 orijinal native asset ümumilikdə 36 redaktə olunan qatla yaradılıb. Bütün 8 asset-in arxivdən bərpası, mənbə PNG-ləri, bütün layihənin yenidən açılması piksel səviyyəsində eynidir. Opaq piksellər arasında 26 rəngli kilidli palitradan kənar rəng yoxdur. İşıq, material və ölçü eyni üslubda qorunub. Palmanın siluet variasiyaları sadə rəng dəyişməsi deyil.

Qum və daşın xüsusi user-authored base PNG-lərindən 47 Blob rolları, 6 variasiya, 416 seam yoxlaması, 0 tikiş xətası. İlk terrain variantı 6,0/10 idi; geniş, asimmetrik daş lövhələri və daha sakit qumla 7,2/10. Hələ təkrarlanan daş naxışı və torlu makro kənarlar qalır.

Səhnə: 576×448 (18×14, 252 tile), 6 prop növü, 15 yerləşdirmə. Fırça ailəsi 4/4 palma yerləşdirdi. İlkin simmetrik kəsişmə səhnəsi 7,2 idi; asimmetrik meydan, kitabxana obyektlərinin məqsədli qruplaşdırılması və iki fərqli palma forması ilə müstəqil QA 7,8/10 qiymətləndirdi. Son baxışda bir manual 3×3 collision üst-üstə düşməsi aşkarlandı; saxsı qrupu 4px kənara çəkilib bütün fərqli prop ayaq sahələri yenidən yoxlandı. Binanın 74px ayaq sahəsi üç bitişik native düzbucaqlıda saxlanıldı, boş keçid uydurulmadı. Tək ölçülü collider sərhədlərində yarım piksel mərkəz problemi olduqda içəriyə bir piksel inset açıq qeyd olunur.

## Real iş axını

- Project style profil yaradıldı və kilidləndi; native layer arxivləri yeni layihəyə gətirildi, ölçü/palitra QA; user-authored base texture, Blob47, xəritə, prefab palma ailəsi, önizləmə, save, Undo/Redo və layihə export/reopen.
- Unrelated project-də eyni style profil preview/apply, original layihəyə toxunmadan.
- Godot 4.8 headless real native TileMapLayer 252 hüceyrə; 15 prop/17 fiziki ayaq düzbucaqlısı, Y-sort, CharacterBody2D hərəkəti, native terrain edit/reopen. Qrafik Godot pəncərəsi yoxlanılmayıb.
- Phaser real Chromium 15 prop, 60 faktiki ekran pikseli SDK ilə eyni, klaviatura hərəkəti, konsolda xəta yoxdur.
- Müstəqil desktop UI: real layihə import, palma duplicate, həqiqi 1 piksel redaktə, Undo ilə bərpa, native səhnə, boş xəritəyə hazır ailə fırçası 2/2; SDK, REST, compact lean MCP eyni PNG/scene; layihə export/import eyni. Mobil AZ390: real səhnə açılır, native 1× görünüş xəritə daxilində üfüqi scroll edir; tam mobil xəritə redaktəsi burada yoxlanılmayıb.
- Core-da yeni generator və ya render dəyişiklikləri edilməyib. Həqiqi işlək alətlərdən istifadə olunub; yeni UI/MCP workflow testi gələcək reqressiyanı ölçür. Bu sübut avtomatik sərbəst prompt-to-art və ya premium asset generatoru deyil.

## Təkrar icra

```sh
node scripts/fixtures/asset-production/desert-terrain.js
node scripts/fixtures/asset-production/assemble-desert-pilot.js scripts/fixtures/asset-production/pilot7-desert.json output/pilot7
node scripts/check-scene-godot.js output/pilot7/saffron-courtyard-godot.zip
CHROMIUM=/path/to/chromium node scripts/fixtures/asset-production/check-pilot-phaser.js output/pilot7 saffron-courtyard
CHROMIUM=/path/to/chromium node scripts/check-native-project-workflow-browser.js output/pilot7/saffron-courtyard.spriteforge output/pilot7-ui
node --test tests/native-desert-project-pilot.test.js tests/native-desert-terrain-pilot.test.js
```

Səhnə, native müqayisə kadrları, style profile, kit QA, actual runtime və UI çıxışları `sample/asset-production-pro/pilot7-desert/` qovluğundadır. Hər rəsmin öz SDK mənbə skripti və editable arxivi ayrıca saxlanıb.
