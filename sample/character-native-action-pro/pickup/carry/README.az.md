# İki əllə yük daşıma — native ön pilot

Pickup layihəsindən ayrıca duplicate. İlk carry-idle kadrı pickup
son waist-hold kadrı ilə piksel-piksel eynidir; 4 idle +8 loaded
walk pose. Hər kadrda hər iki əl faktiki yeşiyə IK ilə bağlanıb,
qol pendulumu yoxdur, sadəcə normal Walk üstünə yeşik qoyulmayıb.
Dizlər yükün altında bir qədər bükülür. Yeşik native ölçüsü
9×6, eyni palitra/pixel grid, torso bob ilə beldə saxlanılır.

- 125ms ×8 yavaş loaded walk; 4px physical addım, 8px/s ground,
  30° proyeksiyada down ekran sürəti 4px/s. Bu ordinary Walk-dan
  ayrıca klip sürətidir.
- Bütün 12 kadrda 24/24 görünən ovuc/yeşik native pixel contacts.
  Qol/ayaq iki-link IK max uzunluq drift 2.22e−15, IK error 5.02e−15.
- İki tam dayaq intervalı, each 5 sample (loop boundary daxil).
  Həqiqi continuous projected ground travel drift 0; bütün 10/10
  native sole marker own boot visible, 0.5px maksimum actual frame
  onset raster marker drift. Subframe/game physics ölçümü deyil.
- 21 əvvəlki pickup/putdown/idle/walk frames byte exact;
  source structurally exact, rig/rest offsets dəyişməyib, portable
  reopen və 4+8 PNG/JSON sheet timing/anchor exact.
- Yan/diagonal görünüşlər və gameplay physics bu pilotda yoxdur.
  Real Godot/phaser runtime ayrıca yoxlanmalıdır.

Təkrar:
  node sample/character-native-action-pro/pickup/carry/replay.mjs
  node sample/character-native-action-pro/pickup/carry/independent-check.mjs
  python sample/character-native-action-pro/pickup/carry/presentation.py
