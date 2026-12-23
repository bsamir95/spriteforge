# 32px dünya miqyasında iki yeni native prop

Hər ikisi boş kətandan SpriteForge SDK ilə çəkilib, əvvəlki detail fənər kiçildilməyib. Şəffaflıq binary, 28 rənglik palitra, 1px dünya pikseli, upper-left işıq. Native actor(32×32 canvas, görünən 23×27) və 32px terrain swatch ilə müqayisə həqiqi PNG-lərdən eyni ölçüdə yığılıb.

- Asma küçə fənəri: 24×32 canvas, görünən 19×28 (montaj qarmağı daxil), işıq gövdəsi daha kiçik. Pivot (20,5), ground collision yoxdur. Divara montaj edilməlidir. Vizual 7.5.
- İki üst-üstə taxta meyvə qutusu: 36×32 canvas, görünən 33×25. Pivot (18,27), collision x5 y19 w27 h10. Üst qutu altında manual 1px kontakt səthi ilə ayrım daha aydın, 7.5→7.8 subyektiv. Tam səhnədə ayrıca nisbət yoxlanmalıdır.

Editable ZIP bərpası, PNG exact, anchor, collision, qat sayı, alpha və palette yoxlanılıb. World-scale board debug müqayisədir, oyunda fənərin asılı mövqeyi tələb olunur. 8.5 və ya commercial parity iddiası yoxdur.

Reproduksiya: draw-native-world-props.js output-dir --stack-refined; check-native-world-props.js eyni output-dir.
