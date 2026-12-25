# Məqsədə görə MCP alətini tapmaq — məhdud EN/AZ namizəd

Baza: 46fd7073e42947f581e13d8acfb34f7f2f6e09ea. Yeni tool ID, schema, yoxlamasız write və model yoxdur. Əvvəlki tam ifadə alias-ları və exact ID üstünlüyü saxlanılır. Bir neçə aydın məna göstəricisinin birlikdə olması ilə uyğun mövcud iş axını sıralanır; naməlum ifadə əvvəlki lexical axtarışa qayıdır. Dəstəklənməyən əməliyyatlar (gizli həndəsə, model training, avtomatik xarici sync, təsdiqlənməmiş runtime kimi) əlaqəsiz generatora yönləndirilmir. Bu qayda əsaslı kəşfdir, universal dil anlayışı və ya avtomatik icra deyil.

Misallar:

- copy animation with artwork → timeline.preview_motion_pack (sonra reviewed apply; exact-rig və açıq lay uyğunluğu şərti).
- su animasiyası → terrain.world.motion_preview (mövcud məhdud Terrain World; ixtiyari native tile brush animasiyası iddiası deyil).
- build a house → building_constructor.preview (mövcud footprint constructor).
- reduce colors → pixel_refinement.palette_preview → reviewed copy.
- export editable asset with dependencies → project.export_file (assetIds ilə seçilmiş dependency closure).
- remove flicker → quality.audit_animation (ölçmə və review; avtomatik təmir iddiası deyil).
- recover project backup: MCP registry-də SQLite workspace backup recovery əməliyyatı yoxdur; mövcud browser Backup & recovery və CLI workspace-backup / workspace-restore saxlanılır.

## Faktiki kəşf ölçməsi

Sorğu siyahısı və baza cavabları iki fixture-də dondurulub. İkinci siyahı ayrıca agent tərəfindən müstəqil verilib; nəticəyə görə onun uğursuz ifadəsi ayrıca tənzimlənməyib.

| Qrup | Baza top-1 / top-3 | Namizəd top-1 / top-3 |
|---|---:|---:|
| 20 dəstəklənən real tapşırıq ifadəsi | 0/20 / 0/20 | 20/20 / 20/20 |
| 24 müstəqil EN/AZ ifadəsi | 0/24 / 0/24 | 21/24 / 23/24 |
| 9 dəstəklənməyən sorğu | 0 yanlış uyğunluq | 0 yanlış uyğunluq |

Dəstəklənən iki holdout ifadəsində üstün, təhlükəsiz preview birinci, gözlənilən export aləti sonrakı sıralardadır. preview compatible walk cycle on a new rig sorğusunun hələ nəticəsi yoxdur. Exact animation pack əvvəlki kimi işləyir. Bu seçilmiş çətin task-ifadələri benchmarkıdır, bütün axtarışların orta nəticəsi deyil.

## Lean MCP mətn cavabı: real stdio

Əvvəl böyük system.search nəticəsində text-first client yalnız total/next, system.describe nəticəsində isə yalnız name görürdü. Struktur JSON həmişə mövcud idi. İndi səhifədəki bütün exact tool adları, effect-lər, tələb olunan və seçimli arqument adları, ilk səviyyə nested tələb olunan arqumentlər və məhdud example/hint göstərilir. Tam schema structuredContent-də eynidir; mətn-first client _meta: {"spriteforge/responseProfile":"full"} seçimini çağırış parametri kimi istifadə edə bilər. PNG və ZIP əlavə təkrarlanmır.

| Sorğu | Mətn, əvvəl → sonra (B) | Bütün cavab, əvvəl → sonra (B) |
|---|---:|---:|
| timeline namespace | 157 → 1211 | 4645 → 5857 |
| terrain namespace | 155 → 1299 | 4212 → 5522 |
| motion pack schema | 174 → 1123 | 4087 → 5104 |
| scene preview schema | 165 → 726 | 6169 → 6788 |
| native path preview schema | 170 → 1064 | 5001 → 5997 |

Bu, kiçik faydalı mətn əlavəsidir; token və gecikmənin ümumi azalması ayrıca ölçülməyib. 19 compact startup tool kontraktı dəyişmir. Exact input schema, annotation/effect/order və əvvəlki frozen axtarış nəticələri qorunub. Lean və full response, real MCP, SDK/CLI/REST əvvəlki parity və DB dəyişməzliyi fokuslu sınaqlarda yoxlanıb.

Sınaq:
    node --test tests/workflow-task-discovery.test.js tests/workflow-discovery-independent.test.js tests/mcp-lean.test.js

9/9 fokus test keçib; bu tam regression deyil. Main merge, push və release yoxdur.
