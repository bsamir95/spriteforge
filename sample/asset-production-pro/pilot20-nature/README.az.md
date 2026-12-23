# Vahid dünya üslubu: beş native bitki formasının uyğunlaşdırılması

Pilot19 səhnəsinin həqiqi editable mənbəsi açılıb, bitkilərin orijinalı saxlanılıb, yalnız ayrı nüsxələrin rəng rolu üzrə native draw.pixel_runs əməliyyatları aparılıb. Sarı-yaşıl taclar və isti taxta gövdə, kontur tünd yaşıl/qəhvəyi, əvvəlki bənövşəyi-qara ağır kontur deyil. Yarpaq qruplarında təklikdə qalan parlaq piksel daha sakit tona dəyişdirilib. Yeni geometriya, resize, təsadüfi səs-küy, external asset və AI-generated şəkil yoxdur.

A/B/C: original, yumşaq v1, balanslı v2. V1 həddən artıq solğun və otla birləşən kütlə yaradırdı; v2 daha dərin yarpaq tonunu saxlayır, silueti itirmədən konturu yumşaldır. V2 seçilib. Kiçik kol onsuz uyğun rəngdən ibarət idi; dəyişiklik 0, yeni variant səhnəyə lazım deyil.

5 native sprite-də alfa, ölçü, pivot, anchor, collision və mənbə pikseli qorunub; editable ZIP restore PNG byte-exact. Bu fərqli materialların eyni rəngi olması deyil və palitra kilidi iddiası yoxdur. Yekun səhnə vizual QA-sı ayrıca aparılmalıdır.

Reproduksiya: harmonize-native-nature.js source.spriteforge output --balanced; check-harmonized-nature-archives.js output. Səhnə mənbəsinin originalı saxlanır.
