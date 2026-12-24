# Referans əsasında personaj hərəkətinin təməli — V4

Baza 4b327ab (V3); ayrıca `work/character-motion-foundation-pro` branch. [Personaj proporsiyası və hərəkət standartı](character-proportion-spec.md) istinadlardan ayrılan qaydaları və layihəyə məxsus 32×32 pilot qəbul meyarlarını müəyyən edir. Slynyrd Pixelblog22/50, Lospec, Pixnote oxundu; heç bir üçüncü tərəf sprite-i kopyalanmadı. AGENTS.md və əvvəlki Creator standartı yeni sənədə bağlandı. Əvvəlki alətlər saxlanıldı, production core, renderer, schema, export və ya UI məntiqi dəyişdirilmədi.

## 1. Əvvəl sadə bədən sxemi

Mövcud V3 personajında neytral torso / iki ayaq enləri ön 13/11, arxa 12/11, sağ/sol 11/11 idi; user-in 1–2px hədəfinə görə neytralı yenidən çəkmək lazım deyil. V3 ön hərəkətində projected gap passing3/7 zamanı 3.56px, down2/6 zamanı 0.28px (çarpazlaşma tez baş verirdi); arxa passing3.06px, down0.22px. Side iki half-cycle passing1.28/3.28, qeyri-bərabər. Bunlar renderer-in real solved joint-lərindən ölçülüb; deyilən rəqəmlər screen-motion-axis proyeksiyasıdır, 3D fizika deyil.

4 view × 8 Walk kadrı rəngli, 18 redaktə olunan lay/binding olan ayrı mannequin layihəsi. 14 distinct explicit solid part color. Dondurulmuş mannequin və detallı V4 eyni phase-recipe və actual solved joint-lərdə 32/32 exact; əvvəlki personaj və neytral source qorunur. `mannequin-check.mjs`: 32 native PNG exact, bir manual piksel edit və bir Undo, source file untouched. Bədən sxemində çanta, şlyapa, saç, suvarma qabı gizli saxlanır, əsas rəngli komponentlər ayrı görünür. Bu, qeyri-cinsi sadə maneken/dummy; material detallarını hərəkət təsdiqindən sonra əlavə etmək konsepsiyasıdır.

## 2. Dörd istiqamətdə yeriş fazaları

Contact/down/passing/swing ×2. Passing3/7 head contact-dan 1px yuxarı, down yük keçirən faza 1px aşağı. Əks qolların projected swing-i hər shoulder-ə nəzərən Contact 6/8→8/8. Real V4 projected pass gaps front 0.76, rear 0.56, side 0.46 hər yarımdövr, contact gap müvafiq 4.10/4.70/7.20. 4/4 direction pass gap down-dan aşağıdır. V4 A rədd: rear support sole qismən örtülüb, >0.5px; ikinci profile pass qeyri-bərabər. V4 B rədd: rear far sole 0.666px. C seçildi, 8/8 support phases visible sole world proxy ≤0.44px hesabi 24px/s, joyn drift near zero. Real Phaser capture max0.6px onset raster/fixed-step quantization (same as V3), subframe lock iddiası yoxdur. 32/32 Walk frame dəyişib, qalan 72 Idle/Run/Water kompozit və timing/events exact əvvəlki V3; V3 bütün104 fayl və hər 4 neutral source exact. Hər boot görünür, both thighs 0 halı yoxdur. Minimum iki boot pixel sayı down31/up32/right26/left26 (V3 32/32/27/27); bir piksel natural overlap, semantic defect deyil.

Native 32×32 18 editable lay/binding, projected FK, cels; no active IK/rigid limb length claim. Sol/sağ görüntü profile harmonized. Qabaqcıl avtomatik human pose/faza inference, arbitrary rig retarget və bütün bədənlərə 32px universal məcburiyyət yoxdur.

## 3. Eyni bədən, yeni geyim

Mövcud `character.preview_variants/create_variants` ilə terracotta üst geyim + çantasız variant. Actual 104/104 frame timing/pose/anchor eyni, seçilməmiş bədən laylarından 1248 layer-frame native exact, 104 source frame hash unchanged, bir Undo bütün variantı qaytarır. Yeni cizgi generatoru əlavə etməmişik. Bu, eyni bədən profili üzərində təkrar istifadə sübutudur, fərqli ölçü/bədən/skeletə avtomatik retarget iddiası deyil. QA board-da Contact və Passing nümunələri ayrıca etiketlidir, animasiya sırası deyil.

## 4. Real sınaq və bədii qəbul

- `foundation-check.mjs`: 104 exact directional sheet, 32 mannequin/dressed joint equal, 72 non-walk exact, no source writes; 104 quality.audit_animation frames checked, 0 abstain, 0 below threshold boot/thigh/bag/item, 0 color reversal candidate, 0 small fragment candidate, 0 palette outside frames.
- SDK/CLI/REST/compact lean MCP actual V4 104 native PNG+JSON frames, 16 clips exact, read-only.
- Real Chromium EN1440/AZ390: new V4 uses existing Animation audit dialog, linked 0/32 boot warning, selected 0/8, contact joint drift0, no project writes/overflow. UI kodu dəyişdirilməyib; browser script optional v4 input ilə real sınaqdan keçirilib.
- Godot4.8 headless actual 4×8 Walk positions + Idle return, 24px/s (23.9996338 measured), 120 TileMapLayer/12 prop and y-sort, well collision stop y192.9985. Phaser4 actual keyboard eyni 4×8, 24px/s və well stop y193, PNG actor opaque match. Generic Godot AnimatedSprite2D actual 16 clips /104 frames, loop/event/timing. Run/Water scene runtime mexanikası deyil. Unity yoxlanmayıb.
- Related Node regression 19/19, 0 failure/skip. V3 əvvəlki tam 739/739 sınağı ayrıdır, bu docs/fixture mərhələsində full suite yenidən işlədilməyib.

Subyektiv vizual hökm: V4 Walk **8.1/10**, V3 7.8/10. Artım fazaların ritmi, dayaq/swing və qol koordinasiyasındadır; böyük yeni texniki engine və ya premium art asset iddiası deyil. Xüsusilə ön/arxa 32px proyeksiyasında müəyyən sərtlik, side pass compact overlap qalır. 8.5 premium qəbul edilməyib. Növbəti dəyərli iş eyni phase workflow-u başqa fərqli proporsiyalı personajda yoxlamaq, yalnız ehtiyac olduqda yeni klip; universal drawing generator barədə iddia yoxdur.

Sınaq və təkrar istifadə (repo root, frozen fixture-ləri overwrite etməmək üçün `replay` yalnız ayrıca working copy-də):
```sh
node sample/character-motion-foundation-pro/mannequin-check.mjs
node sample/character-motion-foundation-pro/qa/phase-review.mjs sample/character-motion-foundation-pro /tmp/v4-phase.json
node sample/character-motion-foundation-pro/qa/foundation-check.mjs
node sample/character-motion-foundation-pro/qa/outfit-reuse.mjs
node sample/character-anatomy-walk-pro/qa/transport-check.mjs sample/character-motion-foundation-pro
CHROMIUM=/tmp/chromium SF_ANATOMY_FIXTURE=v4 node scripts/check-animation-anatomy-browser.js /tmp/v4-ui
SF_PLAYER_WALK_SPEED=24 SF_PLAYER_AUTHORED_ANCHOR=1 node sample/character-animation-original-pro/scene/prepare.mjs . sample/character-motion-foundation-pro/worker-directional.zip /tmp/v4-scene
CHROMIUM=/tmp/chromium node sample/character-animation-original-pro/scene/check-phaser.mjs . /tmp/v4-scene
```

Əsas dondurulmuş layihələr: `sample/character-motion-foundation-pro/mannequin-study.spriteforge`, `worker-motion.spriteforge`, `worker-directional.zip`, `mannequin-directional.zip`. Evidence bu qovluqdadır. No main/release/remote push.
