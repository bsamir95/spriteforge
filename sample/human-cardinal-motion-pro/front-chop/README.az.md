# Ön istiqamətdə native odun kəsmə jesti

Mövcud native sağ istiqamət `chop-right` klipindən zaman fazaları, material palitrası və `chop_wood` hadisəsi nəzərdən keçirilib. Ön istiqamət üçün öz mövcud rig-i, native əl cels-i və əl ilə təsvir edilmiş müxtəlif balta başı piksel klasterləri işlədilir. Sağ istiqamətin ikiəlli balta hərəkətini olduğu kimi proyeksiya etmir: **kompakt birəlli əl baltası** jestidir, digər əl tarazlığı saxlayır. Handle, metal və kiçik lokal qabıq cue ayrı editable laylardadır; hədəf ağac fizikasını bu 32×32 kadrlar simulyasiya etmir.

Təkrar icra, əvvəlki front-reel editable layihəsi hazır olduqda repository kökündə:

- `node sample/human-cardinal-motion-pro/front-chop/replay.mjs`
- `node sample/character-native-interaction-pro/runtime/verify.mjs output/human-cardinal-front-chop`
- `node sample/human-cardinal-motion-pro/front-chop/check.mjs`

8 kadr: hazır, arxaya çək, qaldır, sürətli yellənmə, təmas, davam, bərpa, hazır. 101 əvvəlki native kadr/2 828 lay müqayisəsi qorunub. Dominant əl–sap görünən kontaktı 8/8; balta metalının kiçik qabıq cue ilə görünən kontaktı tək `chop_wood` hadisəsindədir. Digər əl balta kontaktı kimi hesablanmır. Godot/Phaser 18 klip və 111 kadr occurrence, event/sıra/müddət, portable reopen və atlas pikselləri dəqiq yoxlanılıb. 1× və 4× vizual baxışda overhead jesti oxunur, amma premium bədii keyfiyyət və oyun içi ağac kəsmə mexanikası iddia olunmur.
