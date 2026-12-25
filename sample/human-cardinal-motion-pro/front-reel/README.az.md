# Ön istiqamət — native misina yığma klipi

Bu tədqiqat əvvəlki ön istiqamətli `fish-cast` və `fish-wait` editable layihəsindən başlayır. Altı kadrın birincisi son gözləmə kadrının, sonuncusu ilkin atış-ready kadrının dəqiq native nüsxəsidir. Aradakı dörd kadr ön istiqamətin öz rig-ində əl ilə seçilmiş qol hədəfləri, yerli çubuq, misina, üzgəc koordinatlarıdır; sağ görünüş art-ı köçürülməyib. Mövcud timeline / skelet IK / cel / pencil alətlərindən istifadə olunub. Yeni engine API və generator yoxdur.

Təkrar icra əvvəlki ön balıq tutma layihəsi hazır olduqda repository kökündə:

- `node sample/human-cardinal-motion-pro/front-reel/replay.mjs`
- `node sample/character-native-interaction-pro/runtime/verify.mjs output/human-cardinal-front-reel`
- `node sample/human-cardinal-motion-pro/front-reel/check.mjs`

Gözləmədən reel-ready pozasına və reel-ready-return-dan atışa qayıdışda mənbə pikselləri tam eynidir. Real görünən dominant əl–çubuq kontaktı 6/6, dəstəkləyici əl–reel kontaktı 3/3; kontakt IK xətası təxminən sıfırdır. 32×32 nəticədə reel çox kiçikdir və hərəkətin məqsədi daha çox qol/çubuq istiqaməti və misinanın yığılması ilə seçilir. 1×/4× baxış və ortaq export edilmiş kadr/event yoxlaması bunun sadə native animasiya prototipi olduğunu göstərir. Oyun dünyasında misina fizikası, su, balıq tutma mexanikası və ya premium bədii keyfiyyət iddia olunmur.

## Yoxlama nəticəsi

Əvvəlki 95 kadrın və 2 660 native lay yoxlamasının tam eyniliyi, yeni altı kadrın bütöv silueti, 0 kənar təması/qismən alpha, exact portable round-trip və atlas təsdiqlənib. Real Godot və Phaser playback 17 klip, 103 kadr occurrence üzrə keçib; `fishing_reel` event-i və müddət/sıra dəqiqdir. İzolyasiya olunmuş kod surətində Git root axtarışını fayl mövqeyinə dəyişməklə eyni mövcud Godot verifier işlədilib; orijinal checkout dəyişməyib.
