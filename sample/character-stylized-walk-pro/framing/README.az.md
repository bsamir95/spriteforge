# 32×32 yerimə kadrı yerləşdirmə sübutu

Qısa 4 vahid addım, 8×100ms dövrə və 10 px/s dünya sürəti qorunur. Əvvəlki [16,29] dayaq nöqtəsi əvəzinə yalnız [16,28] seçilir. Bu bir vahid piksel yuxarı proyeksiya tərcüməsidir; skeletin 3D bədən nöqtələri, pəncə hündürlükləri, dünya koordinatları, sürət, kamera bucağı və fazalar dəyişmir.

Mövcud geyim modelinin bütün 8×8=64 kadrında tam doğma piksel nümunə skanı aparılıb (kodun orijinal −1…32 kənar skanı). Köhnə sərhəd X=8…24, Y=3…32: sağ-aşağı 4-cü və sol-aşağı 0-cı kadrın çəkməsində (16,32) kənar nümunəsi mövcuddur. Minimal vahid Y tərcüməsi −1-dir: nəticə X=8…24, Y=2…31; skan nümunələrinin heç biri kənarda qalmır. Baş tərəfdə kəsilmə yaratmır.

**Məhdudiyyət:** bu köhnə həcm modeli üzrə nümunə yerləşdirmə sübutudur. Yeni stil və ya dəyişən həcm modelinin doğma artı ayrıca tam render edilməli və kənar skandan keçirilməlidir. Yeni görüntü üzrə piksel-çəkmə dayaq ölçüləri ayrıca yoxlanmalıdır. Analitik proyeksiya edilmiş dayaq nöqtəsi sürüşməsi ~5×10⁻¹⁵ px, yuvarlaqlaşdırılmış markerin ardıcıl sürüşmə maksimumu 0,79057 px — hər ikisi əvvəlki çərçivədəki ilə eynidir; bu, yenilənmiş artın çəkməsi üçün ölçü deyil.

Əvvəlki 32 kardinal PNG və portativ layihə hash-ləri tam eynidir. 5/5 test.

Təkrar icra:
    node sample/character-stylized-walk-pro/framing/reframe.mjs
    node sample/character-stylized-walk-pro/framing/preflight.mjs
    node --test sample/character-stylized-walk-pro/framing/check.mjs
