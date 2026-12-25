# SpriteForge — Python Quality & Art Pro: mərhələli nəticə (25 dekabr)

Samir, məqsəd daha çox alət deyil, hazırkı alətlərlə fərqli assetlərin real oyun miqyasında keyfiyyətli çəkilməsi, eyni layihədə uyğunluğu və agent üçün daha sürətli iş axınıdır.

## 1. GitHub təhlükəsizliyi
Əvvəlki yeddi cumulative branch git ancestry ilə təsdiqləndi. Windows-da iki guided-reward ENOENT xətası təkrarlandı: CLI giriş guard yalnız POSIX slash yoxlayırdı. Fayl URL-i və arqumentsiz import düzəldildi; CI vaxtı artırıldı, test söndürülmədi. Həqiqi Windows 8/8, sonra [inteqrasiya CI #98](https://github.com/bsamir95/spriteforge/actions/runs/51759006005) Linux/Windows/macOS/browser 4/4. Main yalnız bundan sonra non-force fast-forward edildi: `09a62102941a10834bb70b5a5c8ee6440679ef78`. Köhnə branch-lar və istifadəçinin lokal layihəsi saxlanılıb.

[Main-in təkrar CI-si](https://github.com/bsamir95/spriteforge/actions/runs/51760965179) Linux/Windows/browser uğurlu, macOS isə işə başlamadan ləğv olunub. GitHub rəsmi annotation: runner bir neçə cəhddən sonra təyin olunmayıb, macOS arm64 capacity məhdudiyyəti. Main dəyişmədən təkrar runner yoxlanışı izlənir. Release yayınlanmayıb.

## 2. İcra edilmiş mərhələlər

| Mərhələ | Faktiki nəticə | Qərar |
|---|---|---|
| Style DNA | 14 unikal real asset, 87 kadr; 8 prop 100% exact RGB, 74 personaj kadrı 30,08–42,80%; torpaq tile-lar 0% | Açıq palitra fərqi advisory; məcburi recolor yoxdur |
| Style DNA sərhəd sınağı | 100 idarə olunan native kadr, 4 bounded paket; revision, SHA, grid evidence | 100 ayrı asset deyil |
| Detail-preserving downscale | 3 real source, 6494 native cropped piksel; nearest 9 xəta → majority 6 → reviewer 0; 6/6 detal, 3 noise rədd | Nəzarətli sınaq; avtomatik AI niyyət tanıması deyil |
| Terrain palette | 2 seed, rev9 93/88 rəng → scoped 15/16, expanded 100%, 338+412 pair 0 seam | Vizual təkrar qalır, source rev7 saxlanır |
| Quiet terrain reuse | 6 mövcud native tile, 47 mask, 420 seam pair 0; contrast azalsa da 64px təkrar artır və Willow palitrası 0% | Yeni generator yaratılmadı, transplant rədd |
| Selective outline | real 52×56 quyu, 14 native rim pikseli, 1 izolə abstain, source/alpha/layers/Undo exact | Yüngül yaxşılaşma; production default deyil |
| Temporal audit | 520/520 rigid layer, 480 registered triplet; 0 isolated/strict; 96 composite triplet 1654 ordinary dəyişmə | Təbii qüsur yoxdur, lazımsız hysteresis əlavə edilmədi |
| Structural rock | iki orijinal contour alternativi; V2 402 scene pixel, 38 silhouette, 9 source rəngi, metadata/anchor exact | Müstəqil native bədii bal 7,5→7,8, premium deyil |
| MCP/SDK Style DNA | `quality.review_style_pack`; 87 real kadrda 226→1 çağırış, direct native summary ~0,7s cold vs ~4,1s əvvəl, ~4,9KB; detailed optional | SDK/CLI/REST/MCP uyğun, UI paneli hələ əlavə edilməyib |

Native qayanın bədii balı bütün SpriteForge və ya səhnənin keyfiyyət balı deyil. Rəng və kontur düzəlişləri art keyfiyyətində kiçik sahədir: böyük formalar, materialın üçölçülü təsviri, təbii ritm və kompozisiya hələ əsas boşluqdur.

## 3. İşləyən alətləri qorumaq
Yeni vahid read-only audit PNG/ZIP yaratmır, 100 explicit frame/16MP toplam, 4MP/frame; preflight budget aşımında heç render işləmir. Default summary sadə, detail rows bütün sübutu saxlayır. Köhnə ayrı alətlər saxlanılıb. Frozen əvvəlki `37de541` ilə müqayisə: 13 reference fit, 16 export metadata+ZIP (77 464 B, timestamp dondurulub), 12 prop kit byte exact; 12/12 render eyni. Yeni tool compact startup-a əlavə olunmur, system.search/system.invoke ilə tapılır. Rəng və kamera unknown avtomatik xəta deyil.

## 4. Sonrakı prioritet
1. **Struktur həcm və siluet:** eyni native kontur/draw alətləri ilə fərqli ağac gövdə və budaq formaları, qeyri-yumru qaya variasiyası; oyun miqyasında müqayisə. Şablon artırmaq yox, reusable shape editing keyfiyyəti.
2. **Material keyfiyyəti:** seçici kontur və rəng rampadan daha geniş faset/işıq forması; banding/jaggies/AA üçün əvvəl real problem tapmaq. Kontur pilotunu universal deployment kimi qəbul etməmək.
3. **Terrain sahə ritmi:** əvvəlki 5 variant və quiet alətləri yenidən yazmadan eyni palitra daxilində uzun məsafəli təkrarı azaltmaq; qıvrım kontur, daha sakit foreground və playable context. Rev7 görünüşünü qorumaq.
4. **Character:** real təsdiqlənmiş animasiya problemi varsa müdaxilə; 1×1, 1×2, fərqli bədən profillərində yeni hərəkət keyfiyyəti, anatomik forma, kontakt. Mövcud yaxşı işləyən rəng qatlarını süni dəyişməmək.
5. **Reference Studio:** istifadəçinin verəcəyi icazəli müxtəlif material referansları ilə author/family-separated real holdout; əvvəl texniki və müstəqil baxış, yalnız 8,5+ nəticələr reward; hazır modelləri kor-koranə production-a bağlamamaq.
6. **İnteqrasiya:** yeni runtime auditin real istifadə ssenarisi sübutlandıqdan sonra mövcud Quality UI-da compact xülasə, səhv kadr/assetə keçid; yeni əlavə UI yalnız faydalı olduqda. Python hər yerdə məcburi deyil: böyük riyazi analiz və təlimdə optional, faktiki native redaktə və renderer JS core-da qalır.

Bütün yeni Python/Style DNA işi ayrılmış branch-da, test edilmiş ehtiyat nüsxələrdə saxlanılır; yeni GitHub push/main/release üçün ayrıca təsdiq tələb olunur.

## 5. Yekun yoxlamalar
Son runtime 906 ümumi test / 905 pass / 0 fail / 1 əvvəlki optional skip (actual Python + Chromium); ayrıca son əlavə adversarial 1/1 keçdi (full run başladıqdan sonra fayl əlavə olunub). Ümumi 906 keçən, 1 optional ötürülən unikal test. Tileset route 4/4 ayrıca, runtime package budget pass. 27/27 fokus + 14/14 müstəqil əlaqəli regression və 1 yeni adversarial ayrıca yoxlanılıb; bunlar ümumi saya təkrar əlavə edilmir. Əvvəlki engine CI 4/4; yeni research/runtime branch üçün GitHub CI hələ işə salınmayıb (push yoxdur).

13:42 Bakı: Main CI-də runner səbəbindən dayanan macOS üçün “Re-run failed jobs” cəhd #2 başladıldı; status Queued. Main SHA dəyişməyib. Monitor davam edir.
