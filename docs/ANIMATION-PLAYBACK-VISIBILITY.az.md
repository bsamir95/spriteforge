# Görünən kadrla zaman xəttinin sinxronluğu

## Problem

Real Chromium-da dörd 16×16 kadrın `(4,4)` pikselləri qırmızı, yaşıl, mavi və sarı, hərəsinin müəllif müddəti 100ms idi. Preview HTTP cavablarına 300ms gecikmə tətbiq ediləndə köhnə zamanlayıcı `#frameNo` və cari kadrı PNG hazır olmadan dəyişirdi. Kətanda əvvəlki piksel görünür, ilk iki kadrın həqiqi görünüşü ötürülürdü. Bu, artwork və animasiya metadata problemi deyil, redaktor playback problemi idi.

## Düzəliş

- Mövcud Timeline-i və bütün playback ardıcıllığı/müddət qaydasını saxlayırıq. Eyni anda yalnız **bir növbəti kadr** gözlənir; əlavə tam atlas/kadr kütləsi yüklənmir. Növbəti şəkil yüklənərkən cari piksel və onun kadr nömrəsi qalır. Şəkil hazır olduqda bir JS addımında kətana çəkilir və kadr göstəricisi dəyişir, yalnız bundan sonra həmin kadrın müddət zamanlayıcısı başlanır.
- Məqsəd yavaş şəbəkədə saniyədə daha çox kadr deyil: **heç bir müəllif kadrı ötürülməsin və ekrandakı kadr nömrəsi həqiqi pikselə aid olsun.** Yavaş şəbəkədə klip real vaxtdan uzun çəkə bilər; bunu buffer statusu göstərir.
- Sürətli seçib-Play zamanı yeni seçilmiş PNG hələ gəlməyibsə, eyni asset/layer/version-a məxsus əvvəlki görünən kadr və nömrə saxlanır; başqa mənbənin təsvirinə uyğun olmayan kadr nömrəsi verilmir. Uyğun əvvəlki təsvir yoxdursa kətan müvəqqəti boş və nömrə «—» göstərilir.
- Pause, scrub, prop/asset və layer solo dəyişməsi, məlum project/version dəyişməsi və read-only refresh zamanı əvvəlki gözləyən preview artıq kətanı dəyişə bilməz. Xarici workspace dəyişməsi mövcud iki saniyəlik versiya yoxlaması aşkarladıqdan sonra playback-i saxlayır; real-time WebSocket abunəliyi deyil. Layihə/asset pinləri və gözləyən image identity əlavə yoxlanır.
- Preview xəta verəndə playback dayanır, son tamamlanmış kadr qalır və istifadəçiyə məlumat göstərilir.
- Playback speed dəyişikliyi cari görünən kadrın qalan müəllif müddətini hesablayır; yüklənmə müddəti müəllif müddətinin içindən silinmir. Loop, ping-pong, saxlanılan təkrar occurrence, non-loop ardıcıllıq və native alpha/piksel məlumatı dəyişməyib. Yeni MCP API, layihə sahəsi, generator və ya metadata yazması yoxdur.

## Faktiki yoxlamalar

Real Chromium (Linux) üzərində:
```sh
SPRITEFORGE_BROWSER_PATH=/your/chromium node scripts/check-animation-playback-visibility.js
SPRITEFORGE_BROWSER_PATH=/your/chromium node scripts/check-timeline-workbench.js
node --test tests/onion-skin.test.js tests/timeline-selection.test.js tests/timeline-pose-scope.test.js
```

`sample/animation-playback-visibility/proof.json` final native müşahidə sübutudur. Qırmızı → yaşıl → mavi → sarı → qırmızı, 84 ədəd 8ms-lik müşahidədə pixel/frame label mismatch yoxdur. Beş gecikdirilmiş preview; faktiki ilk keçid 308ms, sonrakı keçidlər 109/104/104ms. İsti cache 1× median 103.95ms, 2× median 56.10ms, nisbət 1.85 (100/50ms nominal; browser vaxtlayıcısı və çəkim xərci var). Dörd fərqli real pixel, təkrar kadr sırası, ping-pong, bir dəfə oynatma, rapid scrub→Play, pause/scrub/asset/solo/xarici məlum versiya gecikmiş cavabı və preview xətası yoxlandı. Xarici versiya testi məqsədli iki pixel write xaricində project version dəyişmədi.

Mövcud Timeline Workbench browser yoxlaması eyni assert-lərlə keçdi; 9/9 onion/selection/pose-scope test, 0 fail/skip. İlk test iterasiyasında müşahidə Play click-dən sonra başlayırdı və CI gecikməsində ilk fazanın müşahidəsi qaçırdı; müşahidə klikdən əvvəl başlayacaq, yalnız committed order occurrence-ları sayacaq şəkildə sərtləşdirilib. Bu funksional testdir, artwork keyfiyyət balı deyil. Windows/macOS bu budaqda faktiki yoxlanmayıb.

