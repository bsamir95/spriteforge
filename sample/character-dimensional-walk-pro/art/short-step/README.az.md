# 4px addım — ayrıca təsdiqlənmiş native yeriş namizədi

Eyni 32×32 styled-neutral source, eyni fiziki skelet, eyni dəri və lay
rəngləri; yalnız canonical gait parametrində stepDistance 5→4. Səkkiz
faza, 100ms/kadr, swingLift 1.6, eyni anchor [16,29]. 8px cycle, 10px/s
fiziki sürət, şaquli proyeksiya 5px/s.

- 4-cardinal set: 4 Idle + 32 Walk, actual native lay/cel və composite
  PNG-lər exact, portable reopen exact, 0 kəsilən həcm nümunəsi.
- 40 actual planted marker nümunəsi: uyğun boot pikseli 30→32, unknown
  10→8. Hər boot layının görünən maskası ayrıca sübutda mövcuddur.
- Ön drift 0.875→0.5px; arxa 0.375→0.5px, arxa marker coverage 8→10.
  Sağ/sol yaxın dayaq 0.5→0px. Sağ/sol uzaq dayaq hərəsində yalnız bir
  marker görünür, interval drift unknown (süni sıfır yox).
- Fiziki dayaq continuous dünya koordinatında sabitdir. Bu yalnız native
  frame-onset görünən marker drift sübutudur, yeni runtime sınağı deyil.
- Diagonal tam Walk preflight yenə (16,32) boot nümunəsini aşkar edir;
  kəsmə edilmir və diagonal ixrac olunmur.
- 5px/4px real PNG comparison və 1x/4x 8-frame 100ms GIF decode exact.
  4px variantın vizual fərqi cüzidir, amma texniki dayaq hədəfi üzrə
  üstün namizəddir; müstəqil bədii qiymət və real engine sınağı ayrıdır.

Təkrar:

    node sample/character-dimensional-walk-pro/art/short-step/motion-replay.mjs
    node sample/character-dimensional-walk-pro/art/short-step/walk-replay.mjs
    node sample/character-dimensional-walk-pro/art/short-step/foot-visibility-check.mjs
    python sample/character-dimensional-walk-pro/art/short-step/presentation.py
    python sample/character-dimensional-walk-pro/art/short-step/compare.py
