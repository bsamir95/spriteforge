# SpriteForge — real alət boşluqları və keyfiyyət planı (25 dekabr)

## Audit bazası

Əvvəlki 350 native insan kadrı/60 klip və ayrıca canlı xəritə işi qorunub. 12 branch-dan Git bundle yeni mühitdə SHA və Git restore ilə bərpa olundu. Audit insan branch-ı 46fd707 və xəritə branch-ı 9bc5c9a üzərində faktiki alət çağırışları, əvvəlki sübutlar, ayrı agentlər və real mənfi ssenarilər əsasında aparıldı. Nümunələrdə bir-iki pikseli dəyişmək auditin məqsədi deyil. Bu, proqramın bütün bədii nəticələrinin premium sayılması demək deyil. Main/release/push yoxdur.

## P0 — faktiki qüsurlar, artıq ayrı branch-larda düzəldilənlər

| Sahə | Faktiki müşahidə | Düzəliş və qəbul |
|---|---|---|
| MCP kəşfi | 21 real tapşırıq ifadəsindən 18-i empty; uyğun alət ID-ləri olsa da agent onları tapa bilmirdi. Böyük lean search text-də alət adları, describe text-də arqument adları yox idi. | Bounded EN/AZ intent sıralaması; exact ID/alias, 19 compact startup, structuredContent saxlanıb. 20/20 ilkin top1+top3, 24 müstəqil ifadədə top1 21/24 və top3 23/24, 9 unsupported yanlış match 0. Faktiki compact MCP text ad/argument qaytarır; 9/9 fokus test. work/workflow-discovery-pro c5b7109. |
| Xəritə və səhnə | 2×2 dry→wet paint-dən sonra scene.stage.preview cari, saved scene export PNG köhnə. Xəritə asılılığının saxlanmış rasteri yenilənmirdi. | Bounded 48 scene/16MP, eyni transaction multi-scene refresh; custom/approved/stale cache-də fail closed. Bir Undo map+scene, unrelated source exact, portable reopen, SDK/CLI/REST/MCP parity, frozen registry. 24/24 test. work/living-map-pro e8589fe. |
| Personaj event | Həqiqi native right chop klipi eyni rig olan neutral asset-ə köçürüldü: səkkiz kadrda axe alpha0, ancaq chop_wood event var. | Natamam raster mapping + event: default block, explicit reviewed strip yalnız riskli eventləri silir, pozalar/timing/old kadrlar qalır; tam artwork/event exact. EN1440/AZ390 browser, 18/18 fokus. work/human-animation-next 7c12ed66. Semantik world contact avtomatik infer edilmir. |

| Skelet hazırlığı | Real native donor + unmatched flat user artwork: 16 bone, 0 binding, 8 walk frame, 1 distinct render əvvəl uğur idi. | İndi motion reuse üçün visible nonempty neutral binding lazımdır; explicit rigOnly static 1 frame/0 motion, sonra manual binding. Valid 2 layer/8 distinct frame, source exact, browser EN1440/AZ390, root 17/17 focused (motion coverage ilə overlap). work/human-animation-next 0e7973fc. |

## P1 — böyük bölmələr: işləyənlər və həqiqi qalan problemlər

| Bölmə | Saxlanacaq işləyən imkan | Əsas zəiflik və növbəti qəbul |
|---|---|---|
| Reference Studio / Python | Native grid recovery, reviewed seeds/masks, protected/Undo, material ramp, optional local read-only QA, provider opt-in. | Mürəkkəb obyektin avtomatik material tanınması zəif: əvvəlki context modelində accepted precision 12.87%, coverage 25.22%, macro F1 30.05%, unseen author-larda fail. 6 yeni native reviewed family-də 4686/4688 correct/FP0 amma istifadəçi guidance tələb edir; eyni manual seçimə yaxın. Greenhouse üçün 22 assist ilə 36.43→91.10% coverage, 128 seçimdə 99.57%, workflow yükü çoxdur. Yeni məqsəd: daha az guidance, müstəqil material/author testində dəqiqlik, coverage və vaxt ayrı ölçülsün. |
| Terrain & world | Edge16/Blob47, individual authored atlas/map brush, native Godot/Phaser; ayrıca Terrain World qıvrım çay, körpü, elevation, routing, water motion; live decorative props. | İki ayrı world contract: scene.stage linked 32px binary grid tələb edir; terrain.world graph/raster digər modeldir və onun export-u native TileMap deyil. Real testdə world.save→scene.stage.preview rədd edildi. Automatic material-derived collision yoxdur: dry→wet repaint sonrası blocked əl ilə olaraq dəyişmir, hətta spawn suya düşə bilər. Əvvəl explicit class/collision policy, effective mask, manual bridge override, atomic spawn validation; sonra world↔scene adapter (native ownership/coordinate/routing qorunaraq). |
| Animasiya və rig | Native manual timeline/cels, skeleton FK/IK, exact reusable art, engine export, insan 350 kadr/60 clip; toyuq/ceyran native frame-by-frame. | Flat user artwork üçün sıfır-binding saxta uğuru P0-da bloklandı; daha geniş rig onboarding semantik role tələb edir. Native insanın near-grip/near-plant IDs-i retarget_dimensions-in hardcoded near-hand/near-foot müqaviləsinə uyğun gəlmir. Head/body/limb role map, explicit binding coverage, sonra əvvəl görünməmiş ikinci humanoid və dörd ayaqlı rig. Python yalnız anatomy/visibility/stance/IK/temporal QA. Gerçək 8 istiqamət və tam live Godot skeletal exporter yoxsa bunu qeyd et. NPC actor/place, creature gait və custom equipment üçün praktiki first-use qalıb. |
| Prop, tikili, inventory, vegetation | Modular native assembly, typed sockets, footprint/roof, material/contour/ramp, native region editing və creator. Ümumi generator catalog real 18 built-in subject: Nature 10, architecture 3, prop 2, item 2, effect 1; item kit 6 subject. Arbitrary native drawing var. | Universal professional shape/material generation deyil. Davamlı generator template artırmaq problemin həlli deyil. Rəssamın editable komponent, material səthi, siluet və perspektiv formaları ilə işləməsinə fokus. Inventory/interior/commerce/ferma maşınları, fərqli bina və qeyri-humanoid obyektlər real blank-to-game kateqoriyaları kimi sınansın; hər sınaq mövcud alətin darboğazını qeyd etsin və eyni kateqoriyanı sonsuz cilalamasın. |
| UI, VFX, release | Nine-slice UI, pixel effects, frame events/SFX, editor tools, compact MCP, SDK/CLI; portativ arxiv və paket yoxlamaları. | Real istifadəçi öz PNG-lərindən 10–15 dəqiqəlik first-use hələ sənədləşmiş deyil; Quick Start scripted demo blank/preset əsaslıdır. Linux local sınaqları cross-platform release deyil; əvvəlki tam 976 suite: 944 pass, 31 optional skip, 1 scene timeout ayrıca 2/2 pass; yeni ümumi inteqrasiya full CI hələ yoxdur. Release 0.5.0 provisional; password/tokens/force push yoxdur. |

## Python — yeni məlumatın real qəbulu

Mövcud 68 reviewed source PNG və mask, 11 archive hash, hər materialın real crop/label hash-i verify edildi. 23 713 reviewed piksel; 9 799 unassessed opaque. Yeni corpus preflight: author/family split, source member and native crop, binary mask, exact trimmed/reflected duplicate, minimum author/support/family. 6/6 Python test (synthetic balanced control yalnız gate üçün, actual model train deyil).

4 yeni CC0 orijinal mənbə primary author page-dən yoxlandı: [Crumpaloo](https://crumpaloo.itch.io/gagw), [Newc42](https://newc-42.itch.io/medieval-fantasy-16-x-16-pixel-art-items), [0x72](https://0x72.itch.io/16x16-dungeon-tileset), [Wonki Son](https://wonki-son.itch.io/free-top-down-rocks-packs). İlk üçündən 9 native crop, 628 labeled pixel (stone242, cloth155, metal231), unknown1352. Wonki 4× original-dan geri çevirməyi byte-exact təsdiq etdik; 4 qaya diaqnostikası 1019 labeled opaque, amma partial alpha və original 1× olmadığı üçün training manifestinə daxil deyil.

| Ölçü | Köhnə | Yeni intake daxil audit |
|---|---:|---:|
| Source archive/file | 11 | 14 |
| Strict reviewed examples | 68 | 77 |
| Author domains | 7 | 10 |
| Reviewed pixels | 23 713 | 24 341 |
| Unassessed opaque | 9 799 | 11 151 |
| Daş train eligible author | 0 | 1 |
| Parça train eligible author | 1 | 2 |
| Metal train eligible author | 1 | 2 |

Preflight **37 blocker**: stone ilk dəfə bir müəlliflə məlumat qazandı, əlavə dominant-source warning də yarandı; blocker sayı model score deyil. Keramika və yeni müstəqil validation/test author coverage çatışmır. Əvvəlki holdout nəticəsi artıq açılıb; yeniden blind deyil. Heç bir model fit edilməyib; data source və model production-a bağlanmayıb. User avatar/game pixel art keyfiyyəti ilə material classifier dəqiqliyini qarışdırmırıq.

### Növbəti təlim planı (ölçülə bilən)

1. Hər materialı minimum 3 müstəqil train müəllif/6 ailə, validation və təzə test minimum hərəsində 2 müəllif/2 ailə, minimum 64 labeled opacity/author/class, train dominant author payı ≤75% araşdırma preflight. CC0 və ya aydın ML istifadəsi hüququ olan source; annotation və attribution.
2. Data curator test ayrımı və hash-ləri dondurur; train/validation-dan feature və threshold seçilir. Təsadüfi recolor/crop ilə train-test leakage yoxdur. Fəsil, material, silhouette və obyekt rolları üzrə müxtəlif real nümunələr. Unassessed/partial pixels heç vaxt düzgün kimi hesablanmır.
3. Review edilmiş material workflow üçün dəstəklənən 6+ yeni qarışıq ailədə ≥95% precision, ≥85% coverage və intervention/time ayrı ölçülür. Avtomatik model üçün əvvəlki gates (precision ≥85%, coverage ≥40%, macro-F1 ≥70%, per-class recall ≥40%, unsupported səhv qəbul ≤10%) yalnız *təzə, ayrı* heldout-da. Bədii 8.5+ və independent human review ayrıca; uğursuz namizəd karantin.
4. Keçərsə optional local opt-in preview. JS deterministic native renderer/editor source authority olaraq qalır. Python təlim və məntiqi ölçü üçün; UI/SDK/MCP runtime-nı Python-a köçürmək məqsəd deyil.

## Tövsiyə olunan növbəti sıralama

P0 false-success guard, linked dependency, MCP discovery və rig onboarding ilkin düzəlişləri tamamlandı. Növbəti real iş material/scene collision müqaviləsi və native world scene integration; eyni vaxtda lisenziyalı balanslaşdırılmış material data. Daha sonra reusable anatomical role-profile + NPC and distinct prop/art workflow. Hər mərhələdə actual 1x native, source preserving, Undo/reopen, relevant engine/UI/MCP and independent holdout; 1–2 pixel kosmetik təkrarından uzaq.

**Buraxılış:** Bütün son branch-lar ayrı saxlanılır. Əvvəlki GitHub workflow OAuth scope blokuna görə main dəyişməyib. Main-ə inteqrasiyadan əvvəl user approval, ayrı branch-ların çatışan integration/diff, full lower-concurrency rerun, CI cross-platform və actual first-use yenidən; versiya yüksəldilmir.
