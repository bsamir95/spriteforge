# İntegrasiya sınaqları — 25 dekabr

Dəqiq stabil commit bb79d5ca5a823d178dd8ea6059b13647593c7c44. NPM standart tam sınaq: 976 test, 944 pass, 31 optional skip, 1 fail (90 saniyə scene replay timeout; ayrıca 2/2 frozen hash yoxlaması keçdi). Optional Python ayrıca 26 test: 25 pass, bir UND_ERR_SOCKET; dəyişməmiş təkrar 1/1, nəzarətli stale pooled POST reproduksiyası və connection: close / agent:false ayrıca nəzarət müsbət. Minimal test-only düzəliş 1/1 (4 mode ×4 entry point + core, no writes). No retry, no runtime change. Full suite nəticəsi yaşıl kimi təqdim edilmir. CI üçün növbəti tam yoxlama daha az konku­rrent yüklə aparılmalıdır.

GitHub OAuth workflow scope olmadığından push rədd edildi; live main dəyişmədi. İstifadəçi işi sonraya saxlamağı və əsas animasiya işinin davamını istədi.
