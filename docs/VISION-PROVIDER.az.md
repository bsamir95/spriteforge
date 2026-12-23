# Reference Studio — seçimli Vision AI provayderi

Bu axın **şəkil generasiyası deyil**. Mövcud yerli piksel rəsminin
hissə və materialları üçün strukturlaşdırılmış seçim təklifi hazırlayır.
Provayderin təklifi semantik həqiqət deyil: yerli nüvə pikselləri,
koordinatları, qoruma və qatların kəsişməsini yoxlayır. Yalnız insanın
təsdiqindən sonra, eyni orijinal kompozitlə ayrıca redaktə nüsxəsi yaranır.

## Quraşdırma (məcburi deyil)

SpriteForge standart olaraq Vision şəbəkə provayderi olmadan işləyir.
Hazır lokal generator, əl ilə hissə seçimi, paket PNG/JSON ixracı və
lokal material nümunələri saxlanılır. Vision üçün model adı və açar
proqramı işə salan prosesin mühitində qurulur; layihə, brauzer formu,
README, Git və MCP çağırışında açar yazılmır.

| Adapter | İşəsalma mühiti |
|---|---|
| OpenAI Responses | `SPRITEFORGE_VISION_PROVIDER=openai`, `SPRITEFORGE_VISION_MODEL` (hesabın görmə qabiliyyətli model adı), `SPRITEFORGE_VISION_API_KEY` |
| OpenAI-compatible Chat Completions | `SPRITEFORGE_VISION_PROVIDER=openai-compatible`, `SPRITEFORGE_VISION_MODEL`, `SPRITEFORGE_VISION_API_KEY`, `SPRITEFORGE_VISION_ENDPOINT` (tam HTTPS chat completions ünvanı) |
| Lokal test endpoint | Yalnız etibarlı proses quruluşunda loopback HTTP üçün `SPRITEFORGE_VISION_ALLOW_LOCAL_HTTP=1`; uzaq HTTP ünvanı icazəli deyil. |

Windows PowerShell-də nümunə (real model adı öz hesabınızda
dəstəklənən görüntü modelidir; açar terminalda gizli soruşulur):

```powershell
$env:SPRITEFORGE_VISION_PROVIDER = "openai"
$env:SPRITEFORGE_VISION_MODEL = Read-Host "Vision model"
$secure = Read-Host "Vision API key" -AsSecureString
$env:SPRITEFORGE_VISION_API_KEY = [System.Net.NetworkCredential]::new("", $secure).Password
Remove-Variable secure
npm start
```

Proses bağlandıqda həmin mühit başqa proqramlara avtomatik yazılmır.
Sonda cari PowerShell mühitindən açarı silmək üçün
`Remove-Item Env:SPRITEFORGE_VISION_API_KEY` istifadə edin. API açarını
söhbətdə göndərmək lazım deyil.

Mühiti qurduqdan sonra SpriteForge-u yenidən başladın. Açarı terminal
tarixçəsinə, ekran görüntüsünə və söhbətə yerləşdirməyin. Config
olmayan, model dəstəklənməyən və ya etibarsız endpoint-də lokal axın
əlçatan qalır. OpenAI-compatible provayderin şəkil və JSON cavabını
dəstəkləməsi ayrıca tələbdir.

## İş axını

1. Reference Studio → Vision proposal review. Lokal paket seçilmiş assetin görünən kompozitini (digər görünən qatlar daxil ola bilər) və native koordinatları ehtiva edir. Qorunan sahələr redaktədən qorunur, lakin sübut şəklində görünə bilər. Provayder/model və təyinat
   hostu göstərilir. Proqram açılan zaman heç bir xarici sorğu göndərmir.
2. İstifadəçi şəkli seçilmiş provayderə göndərməyə razılıq verir və
   açıq düyməni basır. Hər belə əməliyyat maksimum bir model sorğusudur.
   İstifadə və xərc yarana bilər. Texniki qəbul və modelin semantik
   dəqiqliyi fərqli məsələlərdir.
3. Gələn strukturlaşdırılmış təklif yerli nüvədə yoxlanılır.
   Sərhədləri, qorunan pikselləri, kəsişmə və uyğun olmayan cavabı
   əvvəlcədən aşkarlayır. Təklif avtomatik tətbiq edilmir.
4. İstifadəçi ikinci baxış paketini hazırlayıb yenidən ayrıca razılıq
   verərək bir düzəliş sorğusu göndərə bilər. Cari baxışın fingerprint
   dəyişərsə cavab etibarsız olur. Düzəliş hissələrin dəqiq adını və sırasını saxlamalıdır. Yeni və əvvəlki maskalar müqayisə edilir: əlavə edilən, çıxarılan, yenidən təyin edilən, dəyişməyən piksellər ayrıca göstərilir. Bu saylar semantik keyfiyyət balı deyil; əvvəlki yoxlanmış qaralamanı əlavə model sorğusu olmadan yerli olaraq bərpa etmək mümkündür. Qeyri-müəyyən və qalan piksellər
   ayrıca qalmalıdır.
5. Yoxlanmış təklifə baxın, lazım olsa əl ilə düzəldin, yenidən
   yoxlayın və bir redaktə edilə bilən nüsxəni açıq şəkildə təsdiqləyin.
   Orijinal, qorunan piksellər, kompozit və Undo saxlanılır.

Provayderə yalnız həmin iş üçün hazırlanan piksel sübutu və zəruri
koordinat/etiket məlumatı ötürülür; layihə qeydləri, lokal fayl yolları,
başqa assetlər göndərilmir. Açar yalnız provayderin HTTP autentifikasiya başlığında istifadə edilir; sübutun bir hissəsi deyil. Məlumatın saxlanma şərtləri
provayderdən asılıdır. OpenAI Responses üçün `store:false` göndərilir,
amma bu, bütün loqların heç vaxt saxlanılmayacağına zəmanət deyil.

## SDK, CLI, REST və MCP

- `reference_vision.provider_list`: hazır adapter, model, təyinat hostu
  və məhdudiyyətləri lokal oxuyur.
- `reference_vision.packet`: lokal çıxış, versiya və ilkin fingerprint.
- `reference_vision.suggest`: açıq confirm və exact packet/expectedVersion
  ilə bir şəbəkə sorğusu və lokal validasiya.
- `reference_vision.correction_packet`: mövcud təklifin native
  mənbə, qalıq, maska və təhlükə diaqnostikası.
- `reference_vision.revise`: təsdiqlənmiş ikinci baxışdan yeni qaralama,
  cari review fingerprint tələb edilir.
- `reference_vision.review` və `reference_vision.apply`: əvvəlki
  lokal yoxlama və ayrıca açıq təsdiqli nüsxə əməliyyatı.

`system.describe` hər alətin dəqiq JSON kontraktını verir.
Compact MCP rejimində `system.invoke` istifadə edə bilərsiniz.
Şəbəkəli alətlər `workflow.batch/preview` daxilində işləmir. API-də `confirm:true` çağıranın açıq razılıq bəyanıdır, serverin birdəfəlik istifadəçi autentifikasiya nişanı və ya ümumi xərc limiti deyil. Hər etibarlı API çağırışı maksimum bir sorğu göndərir; onu qəsdən təkrar çağırmaq yeni sorğu və yeni xərc yarada bilər. Brauzer hər göndərmədən sonra razılıq xanasını sıfırlayır.

## Mənbələr

- [OpenAI Images and vision](https://developers.openai.com/api/docs/guides/images-vision?api-mode=responses)
- [Structured outputs and JSON mode](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses)
- [API data controls](https://developers.openai.com/api/docs/guides/your-data)

Canlı provayder açarı və real hesabı bu mərhələnin lokal sınağında
istifadə olunmur. Lokal mock ilə transport və proqram axınının keçməsi,
real modelin həmin keyfiyyəti göstərəcəyinə zəmanət deyil.

## Üç yeni orijinal referans — dondurulmuş müstəqil təkliflərin lokal HTTP replay sınağı

56×56 tikiş maşını, həyət fəvvarəsi və kitab presi SpriteForge SDK ilə
çəkilib. Müəllif hissə və material maskaları əvvəlcədən dondurulub.
Müstəqil görüntü analitiki yalnız mənbəni, faktiki nömrələnmiş paketi,
sonra faktiki yoxlanmış korreksiya paketini görüb; həqiqi maskaları
görməyib. Analitikin JSON cavabları lokal mock HTTP serverdə yenidən
verilib; bunlar xarici Vision modelinin canlı nəticələri deyil.

| Referans | İlk düzgün material pikseli | İkinci düzgün | İlk yanlış | İkinci yanlış |
|---|---:|---:|---:|---:|
| Tikiş maşını | 997 | 1006 | 18 | 18 |
| Fəvvarə | 1390 | 1463 | 38 | 75 |
| Kitab presi | 644 | 651 | 98 | 98 |
| Cəmi | 3031 | 3120 | 154 | 191 |

4608 hədəf material pikseli. İlk baxış: 65,78% əhatə, 95,16% dəqiqlik.
İkinci baxış: 67,71% əhatə, 94,23% dəqiqlik. Cəmi üç həndəsi əlavə
və bir region təyinatı, sıfır istifadəçi əl müdaxiləsi. Fəvvarədə 37
pirinç boru pikseli səhvən daş materialına daxil olub. Buna görə ikinci
baxış avtomatik yaxşılaşdırma deyil; istifadəçi əvvəlki və sonrakı
maskaları müqayisə etməlidir.

Üçünün də ilkin və ikinci təklifi texniki qəbul olunub; qorunan piksellər
və kompozit eyni, bir lokal təsdiq və tək Undo. Hər təklif və düzəliş
bir sorğu olmaqla 6 mock HTTP sorğusu. Mənfi sınaqlar: yanlış material
etiketi, kəsişmə, səhv fingerprint, köhnə baxış, yanlış host və
sorğu zamanı real lokal dəyişiklik. Canlı provayder, real modelin
keyfiyyəti, qiyməti, gecikməsi ayrıca sınaq tələb edir.
