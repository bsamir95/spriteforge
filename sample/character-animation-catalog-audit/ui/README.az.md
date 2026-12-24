# Animasiya kataloqu — real brauzer auditi

Bu, bədii keyfiyyətin yekun təsdiqi deyil: mövcud kliplərin həqiqətən
istifadəçiyə görünməsi, düzgün sıra/müddət və preview nəzarətinin
işləməsi yoxlanılıb.

- Farmer: standart istifadəçi yolundan Extended actions + All four
  directions yaratdıq. Bütün 37 reklam olunan klip həqiqətən timeline
  və preview board-da mövcuddur. Bütün 37 timeline ilk, növbəti və
  əvvəlki frame; 148 elapsed-time seek ×4 görünüş = 592 native
  frame/başlıq/müddət yoxlaması.
- Knight, Orc, Female Traveler: hər birində eyni 37 klip və 4 istiqamət
  həqiqətən mövcuddur; hər birində 6 müxtəlif tipli klipin timeline və
  24 seek ×4 = 96 (üçü birlikdə 288) board yoxlaması. Ork/knight/farmer
  ilə eyni 37 texniki klip dəsti fərqli vizual keyfiyyət demək deyil.
- Author native Herbalist: real project import, 8 istiqamət və yalnız
  Idle/Walk mövcuddur. İkisi də yoxlanılıb, 7 seek ×8 = 56.
  Legacy 37 klipin bu yeni artla hazırlanması iddia edilmir.
- Cəmi 936 board per-view seek yoxlaması, 57 timeline klip seçimi.
  Hər tag üçün son sampled preview image Chromium-da decode edilir.
  Representative loop/one-shot playback, 24 direction-toggle,
  5 frame-duration edit + Undo; PNG unchanged. Preview read-only.
  Beş sinif/profilin native idle PNG hash-ləri fərqli, console page
  error və horizontal overflow sıfırdır (Female AZ390, digər EN1440).
- İlkin AZ390 UI-da 37-dən 33 label raw ID idi. Lokalizasiya yalnız
  animation-tag:* kontekstinə əlavə olunub; bütün 37 AZ/RU/EN timeline
  və board label/ID exact (222 yoxlama). Terrain material water əvvəlki
  Su/Вода; animasiya suvarması Suvarma/Полив, custom tag isə raw qalır.
  Locale dəyişməsi project revision yaratmır.
- Synchronized eyni-müddətli dövrlərdə actual seek ruler bug:
  15 pinned-at-end sample, 5 fərqli frame. Kiçik phase-display düzəlişi
  sonra 18 live sample, 6 düzgün wrap, 0 pinned, native frame-in phase
  ilə uyğunluğu. Exact manual seek 800/800 və card frame1 qorunur.
  Fərqli müddət/mixed loop board-larında əvvəlki ümumi elapsed ruler
  davranışı saxlanılıb; ayrıca UX qərarı tələb edir.
- Kart başlığındakı duration total clip müddətidir, frame müddəti deyil.
  Bunu gələcək UI-da daha açıq etiketləmək olar.

Təkrar (repo kökündən):
  CHROMIUM=/tmp/chromium node sample/character-animation-catalog-audit/ui/check.mjs
  CHROMIUM=/tmp/chromium node sample/character-animation-catalog-audit/ui/locale-check.mjs
  CHROMIUM=/tmp/chromium node sample/character-animation-catalog-audit/ui/loop-ruler-probe.mjs

SF_CATALOG_CASE bir class seçir. SF_CATALOG_RESUME=1 mövcud proof-u
qoruyaraq qalmış class-ları icra edir. Əvvəlki AZ raw labels və
loop-ruler bug sübutları ayrıca locale-before-browser-proof.json və
loop-ruler-probe.json kimi saxlanılıb.
