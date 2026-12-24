# Scene Native Cultivation Pro

Baza `5d1d744`, branch `work/scene-native-plant-harvest-pro`. Məqsəd 420 kadr/64 klipli mövcud personajın doğrudan torpaqda əkmə/yığım hadisələri yaratmasıdır. Native 7+7 kadr yenidən çəkilməyib, yeni animasiya mirror edilmir. E/R down/left/right, T/H yalnız actual down-facing native.

## Müqavilə
- Açıq opt-in: `scene.player.field.mode:'down-left-right'` + `cultivation:{seedAssetId,cropAssetId,ripeCells}`. Ripe cells 0–64 nöqtə, mövcud nominated field cells unikal subset (boş və bütün cells mümkündür).
- Static seed/crop asset-lər ayrıca redaktə olunan 32×32, transparent four-pixel margin, exact native donor RGBA translated only. Actual seed 3 opaque, turnip 29 opaque, root source anchor [16,28] və world translation əsasında çıxarılır. Pilot yerli actor root [8,16], səhnə world [104,144]. Hər hansı başqa uyğun integer translation yeni dəqiq root verir; teleport və təxmini contact yoxdur.
- E bare→dug; R dug→wet və planted→watered; T dug→planted və wet→watered; H yalnız explicit ripe→harvested (wet soil qalır). Initial ripe wet+crop preview/export. No crop growth timer, automatic maturity, inventory, replant, persistent session, qarışıq carry/field. Crop yalnız H native `harvest_grasp` hadisəsində dünya layından silinib eyni raw raster ilə ələ keçir; animasiya bitəndə held vizual yox olur, inventar təmsili deyil.
- Native Plant event+2 settled frame-də 3 ground seed pikseli actor export-dan ayrılır; Harvest ilk 3 frame planted crop actor-dan ayrılır. 6 frame world overlay + actor recomposition actual source RGBA exact, əl/held pixel untouched, source actor bütün layları unchanged. İki layer: soil mark və seed/crop, terrain/atlas altında dəyişmir.
- Hər iki runtime üçün exact root/target, event, single transition, movement lock; yanlış state/istiqamət/hədəf və concurrent düymələr rədd. Dəqiq 1px align UX məhdudiyyətdir; gələcək optional marker və ya auto-walk, teleport deyil.
- Mövcud Willow xəritəsində yalnız [3,4] unoccupied full interior soil + exact fringe. İki scene variant: bare (əkmə) və explicitly ripe (yığım). Bu, crop-un dərhal böyüdüyü iddiası deyil. Hər ikisi eyni editable source və material üslubunu saxlayır.

## Yoxlama
- Müstəqil core: native 14 scene frame (6 source split, 8 untouched); old down-right və down-left-right engine ZIP bit exact. Native seed/crop preview initial state, closure/reopen exact, 8 invalid config, 6 corrupt archive, 7 tampered runtime checks. Core focused 2/2, independent 2/2, registry 4/4, legacy focused 9/9.
- Phaser actual Chromium: E→T→R və E→R→T, H ripe→harvested, 51 actual frame/7 unikal hadisə (index3), 7531 opaque framebuffer pixels exact across 7 contacts; no movement during actions, wrong root/repeat/state/facing rejected. Actual keyboard-only alignment [104,144], separate clear-before/after 1024/1024 tile RGBA (actor stepped away) shows crop disappears. 18 malformed direct runtime manifest/raster reject.
- Bədii qiymət 7.5/10 yalnız bu interaction pilotudur: turnip native məntiqli görünür, seed 3px actual gameplay scale-da çox kiçikdir. Premium crop system claim deyil.
- EN/AZ/RU UI localized, opt-in checkbox; independent editable asset select, ripe config, preview authoritative, draft/apply, old variant preserved. UI-dan rəsm generasiya edilmir.
- Geriyə uyğunluq: 7 mövcud schema descriptor optional cultivation +477B each, compact 19 tools unchanged; əvvəlki 2/3-facing ZIP hashes qorunur.
- Actual Godot PNG importer fully transparent RGB-ni dəyişdirdiyi testdə aşkarlandı; yeni cultivation mode yalnız sparse seed/crop üçün raw PNG via FileAccess native RGBA8 istifadə edir, əvvəlki mode untouched. Yekun official pack test/proof və reqressiya nəticəsi aşağıda qeyd ediləcək.

## Davam
Balıqçılıq cast/wait/reel world water target, woodcutting crop world tree/stump/collider; real scene integration ayrılıqda. Mövcud local native fish/chop klipləri hazırdır, world gameplay bu mərhələdə deyil. No push/main/release.

## Yekun real mühərrik paketi
- Godot 4.8 official Plant `5e669f8c1c5e344aa6acba737728a37e66ac68dbe3c96b019c69ac1a0e0a1b4f`, Harvest `b3527ea1de882eed5640f8f22489a000cef72c46c9610edad9de8bb21ac93d1b`: 44+7 actual native frame, 6+1 unique events, registered input (OS keyboard deyil), no teleport. H pre-event exact raw world crop, event-də dərhal hide/remove, wet soil eyni node. 23 actual malformed case clean reject. 16,384 legacy flag combos, 448 accepted byte-identical (64 field), 15,936 eyni reject; new explicit proper subset 32.
- Phaser official Plant `13a206086e534a271e7216ea364d0479fe4028abf514a1df4738b503e8e98d85`, Harvest `a6dc48c662a42e7b194e2cda66a45a37731314380d363c061509added029ae96` actual proof same bytes.
- Combined editable archive `sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge` SHA `64876ba43050f45c26f98911624f2429f60707624d6d631dbeea9608d4a00e44`. 73 assets, 16,038,862 portable /10,573,952 raw, scene roots Plant 838a09b2-24c, Harvest 9a696ae0-af1, exact direct vs reopened both engine ZIPs, unchanged prior scene/actor and no cap increase.
- Browser old 3-way EN/AZ and new Plant EN1440/AZ390 2/2 each; exact engine manifests, invalid ripe outside subset rejected, blank/all accepted, save/reopen, no errors and >=44px controls.

Yekun UI: legacy üç facing, bare Plant, ripe Harvest hər biri EN1440/AZ390, **6/6** real browser. Plant və Harvest hərəsinin preview PNG + iki engine ZIP-i **SDK/CLI/REST/compact lean MCP** dörd real səthdə byte-equal, source revision untouched. Yekun reqressiya `node --test --test-concurrency=6 tests/*.test.js`: **776 total, 775 pass, 0 fail, 1 əvvəlki skip** (461757.88 ms).
