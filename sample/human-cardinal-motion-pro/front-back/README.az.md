# İnsan — ön/arxa istiqamət üzrə əl ilə əlavə edilən hərəkətlər

Bu tədqiqat yeni generator deyil. Mövcud native 32×32 piksellik personajın hər istiqamətə aid ayrı skeleti və pikselləri üzərində əl ilə təyin edilmiş lokal poza açarlarıdır. Sağ istiqamətin klip zamanlaması və hadisə sırası müqayisə üçün istifadə edilib; ön/arxa poza sağın proyeksiyası və ya güzgüsü deyil.

## Təkrar icra

Repository kökündən `node sample/human-cardinal-motion-pro/front-back/replay.mjs`.

Mənbə: `sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge`; ön `ce1e5896-612`, arxa `f319cc4e-311`. Hər biri ayrıca editable nüsxədir. `pose-keys.json` lokal FK açarlarıdır. Replayer mövcud Engine əməliyyatları vasitəsilə nüsxə yaradır, kadrları əlavə edir və skelet pozalarını tətbiq edir. Köhnə kadrlar, laylar, kliplər, skelet, pivot və mənbə piksellərini dəyişmir.

- Attack 3 unikal kadr, 4 occurrence (impact təkrarı); 120/90/160 ms.
- Jump 4 unikal kadr, 5 occurrence (airborne təkrarı); 100/90/160/120 ms.
- Death 3 unikal kadr, 3 occurrence; 120/140/600 ms.

Hər kadr doğrudan həmin istiqamətin öz native cel/rig məlumatı ilə işləyir. Nəticələr `output/human-cardinal-motion-pro/front-back/` altında fərdi editable layihələr, PNG, Godot/Phaser ZIP, klip JSON və texniki sübut şəklindədir. Son native 4× kontakt vərəqinə baxışda bədən və ümumi siluet oxunur, lakin hücum boş əl jesti, tullanma dünya koordinatı olmadan sadəcə pozadır, yerə düşmə isə stilizə edilmiş yan-yıxılma təsviridir. Hədəf/toqquşma, fiziki hərəkət və premium vizual səviyyə iddia olunmur.

Ön nüsxə 74 köhnə + 10 yeni kadr, arxa 21 köhnə + 10 yeni kadr. Native export edilmiş 20 yeni kadrın hər biri bir əlaqəli komponent, sıfır sərhəd təması və yarı-şəffaf piksel olmaqla yoxlanılıb. Seçilmiş portable layihələrin yenidən açılması zamanı kadr/lay pikselləri və skelet/klip metadatası dəqiq saxlanıb.
