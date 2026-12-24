# Seçilmiş redaktə olunan layihə ixracı

Baza `ad0c79e`, work/scene-editable-closure-pro. Problem faktiki 405 native kadr/62 klipli personajın iki əvvəldən yoxlanmış səhnə ilə birləşdirilməsində üzə çıxdı: field portable 17,830,635 / 18,000,000 byte (169,365 boş yer), raw 11,635,032 / 12,000,000. Daha çox istiqamət əlavə etmək bütün tarixi asset-ləri hər səhnəyə daşımaq məcburiyyətini yaratmamalıdır.

## Niyə ayrıca seçim?
`export.reusable_pack` ilk flattened kadrı çıxarır, `editable_kit.export` isə 2–6 static raster asset üçündür. Mövcud 8-view skeletal actor + scene asılılıqlarını redaktə olunan layihə şəklində qorumaq üçün eyni `project.export_file` alətinə yalnız optional `assetIds` (1–64 distinct kök) əlavə olundu. Parametr verilmədikdə əvvəlki tam arxiv və response bit üzrə eyni. Seçim variantının fayl adı `-selection.spriteforge`, mövcud 18 MB portable / 12 MB raw hədləri eyni. Import yeni ayrı layihə yaradır.

## Qorunan dependency contract
- Seçilmiş köklər + transitively `asset.references`, atlas, canonical 4/8-view reciprocal directionSet, real scene map, props, path overlay, actor, field dug/wet. Strict saved scene preparation copy ilə actual field/carry və scene style doğrulanır. Sadəcə raster preview-ın mövcudluğu dependency-ni silmək üçün əsas deyil.
- Tarixi detached Duplicate directionSet varsa yalnız actual linked member-ə gedən açıq lineage sübutu ilə saxlanır; dangling, broken reciprocal, duplicate, unknown roots və cyclic unproven lineage rədd olunur.
- Project Style Profile (palette, materials, global references/masters, family palette/finish/recipes) saxlanır; global style assets closure-a daxil olur. Original source identity, references, all native frame/lay metadata, skeletal and vector blob data exact. Provenance-only `editableAssetOrigin` local live link kimi təxmin edilmir.
- Global prop/material brush preset yalnız onun bütün source assetləri saxlanıbsa aid edilir; stale pin repin edilmir, aid olmayan preset sayı ayrıca göstərilir. Seçilməmiş assetlərə və full source-a heç nə yazılmır. Missing existing dependencies, tanınmayan retained top-level asset/layer/frame/scene/project metadata və naməlum nested cross-asset dependency key fail closed; bu, gələcək arbitrary plugin schema üçün avtomatik inference deyil. Traversal bounded. Retained metadata və blob-lar köhnə validator və SHA ile yoxlanılır.
- Core read-only; deterministic sorted roots, retained and omitted asset counts, raw/portable ölçülər. Omitted root data deleted deyil; ayrı seçilmiş surət. Project menu-də mövcud full save saxlanıb, yeni explicit selected asset and dependencies bölməsi əvvəl hazırlayır və real say/ölçüləri göstərir, sonra download. Import source-u dəyişmir. Version/selected project/asset stale guard.

## Real yoxlanmış 405 kadr actor əsasında
| Seçim | Asset | Portable bytes | Raw bytes |
| --- | ---: | ---: | ---: |
| Belləmə/suvarma səhnəsi | 144→70 | 17,830,635→14,996,915 | 11,635,032→9,836,672 |
| Üç istiqamətli daşıma səhnəsi | 141→68 | 17,811,276→14,978,861 | 11,622,744→9,824,600 |
| Tək 8-view personaj | 126→56 | 14,335,834→12,173,722 | 9,039,872→7,741,440 |

Field və carry PNG və frozen Godot/Phaser full ZIP byte exact, actor 405 frame/62 clip generic Godot/Phaser pack exact. Original full bytes, metadata, head/undo/redo, content-addressed dependency blob set, style profile, retained ID-lər və ayrı import/reopen exact. 56 actor ancestry asset qorunur; hansısa tarixi assetin dependency olmadığı sübut olunmadan silinmir. 2.8MB yer açıldı, limits raised deyil.

SDK/CLI/REST/compact lean MCP selection actual output across four surfaces byte exact, actor 12,173,722 və scene14,996,915 bytes, source full export unchanged. Texniki qeyd: MCP SDK-nın standart stdio ReadBuffer 10 MiB olduğuna görə 15 MB JSON arxiv base64 cavabında cari standart client əlaqəni bağlayır. Real test existing supported `maxBufferSize:32*1024*1024` client konfiqurasiyası ilə PASS; application archive caps dəyişməyib. Lean text yalnız say/ölçü synopsis, structuredContent binary single-copy; default böyük MCP clientlər üçün CLI/SDK file save və ya browser export istifadə olunur. Gələcək compressed/streamed artifact UX ayrıca təhlil olunmalıdır; standart client üçün hələ universal böyük fayl parity iddiası yoxdur.

Proof `sample/scene-editable-closure-pro/evidence/`, independent adversarial 3 tests, legacy project-file 3/3, registry 4/4 (yalnız full schema +115 bytes, compact 19 unchanged), actual lean selected archive transport test, UI EN/AZ/RU. Real UI modal rəqəmləri actual downloaded archive-dan; full-save menu unchanged.

## Təkrar
```sh
node sample/scene-editable-closure-pro/fixture-closure-proof.mjs /tmp/scene-closure-proof --save-portables
node sample/scene-editable-closure-pro/surface-parity.mjs /tmp/sf-scene-closure-real/field-full.spriteforge 846cd26d-038 /tmp/closure-parity
node --test tests/project-selection-export-independent.test.js tests/project-file.test.js tests/workflow-discovery-independent.test.js
```
No main/push/release.

## Məhdudiyyət faktiki aşılarkən yoxlama (420 kadr)
Sol Dig və Water accepted native donorları ilə 420 kadr/64 klip. Əlavə 15 native frame-dən sonra test-only live project assembly eyni actor ID-lərini əvəz edir, mənbəni dəyişmir. Field tam portable 18,201,400 byte və carry 18,182,041 byte; hər ikisi real default full export-da mövcud 18MB cap ilə rədd edildi. Explicit selected field 15,367,680 byte, carry 15,349,626 byte, ayrı import/reopen successful; frozen native scene PNG və Godot/Phaser ZIP hash-ləri bit üzrə əvvəlki kimi. Faktiki hədd problemi aradan qaldırılıb, cap artırılmayıb. Yeni 420 actor selected 12,544,487 byte; SDK/CLI/REST/MCP configured buffer exact. Bax `sample/character-native-field-pro/left-integrated/README.az.md`.

Yekun full regression: 768 total, **767 keçdi, 0 uğursuz, 1 əvvəlki skip**; 312039.12 ms. Bu run həm animation export determinism, həm selected project independent, həm lean summary testlərini əhatə edir. UI son proof EN1440/AZ390/RU390 (real 1+1 omitted preset), 44px+ controls, no clip/overlap, source unchanged.
