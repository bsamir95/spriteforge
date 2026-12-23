# Vision provayderləri (server konfiqurasiyası)

Bu modul təsvirin məzmununu analiz edən **istəyə bağlı** uzaq modelə yalnız
hazırlanmış vizual sübut paketini göndərir. Təsvir generasiyası, model təlimi,
avtomatik təsdiq və ya layihənin dəyişdirilməsi deyil. Lokal Reference Studio
iş axını provayder olmadan da işləyir.

Konfiqurasiya proses başlarkən server mühitindən oxunur; dəyişiklikdən sonra
prosesi yenidən başladın. Şifrələri komanda arqumentlərinə, layihə fayllarına,
brauzerə və ya repozitoriyaya yazmayın.

| Mühit dəyişəni | Təyinat |
|---|---|
| `SPRITEFORGE_VISION_PROVIDER` | `openai` və ya `openai-compatible` |
| `SPRITEFORGE_VISION_MODEL` | Serverdə seçilən, vizual giriş və JSON rejimi dəstəkləyən model |
| `SPRITEFORGE_VISION_API_KEY` | Serverə məxsus açar (ən azı 8 simvol) |
| `SPRITEFORGE_VISION_ENDPOINT` | Yalnız compatible adapter üçün tam, etibar edilən HTTPS Chat Completions ünvanı; `/chat/completions` ilə bitməlidir |
| `SPRITEFORGE_VISION_ALLOW_LOCAL_HTTP` | Yalnız lokal sınaq/gateway üçün `1`; HTTP ancaq localhost, 127.0.0.1 və ::1 |
| `SPRITEFORGE_VISION_TIMEOUT_MS` | İstəyə bağlı; 1000–60000 ms, standart 30000 ms |

Rəsmi OpenAI adapteri sabit `https://api.openai.com/v1/responses` ünvanından
istifadə edir. Compatible adapter üçün nümunə server ünvanı
`https://gateway.example/v1/chat/completions` ola bilər; faktiki etibarlı
gateway konfiqurasiya edilməlidir. Endpoint-də istifadəçi/şifrə, query və
fragment qəbul edilmir. Şəbəkə istiqamətləndirmələri izlənmir; sorğu təkrarı
avtomatik aparılmır. Bu parametrlər image generator parametrlərindən ayrıdır.

- Yalnız 2 MiB-dək valid PNG (maksimum 2048×2048), 64 KiB-dək mətn və
  metadata, 4096 çıxış tokeni, 384 KiB-dək cavab qəbul edilir.
- OpenAI Responses və uyğun Chat Completions formatında JSON rejimi tələb
  olunur; lokal sərt forma yoxlaması 2–6 hissəlik geometriya təklifindən
  başqa cavabı qəbul etmir. Provayderdən gələn heç bir tool əmri icra edilmir.
- Açıq imtina, yarımçıq cavab, etibarsız JSON, böyük cavab və timeout
  təhlükəsiz, məxfi məlumatları ehtiva etməyən xəta ilə dayandırılır.
- `store:false` OpenAI-də response obyektinin saxlanmamasını tələb edir,
  amma məlumatların heç saxlanılmaması və ya silinməsi barədə zəmanət deyil.
  Gateway-in saxlanma şərtləri ayrıca yoxlanılmalıdır.
- Yalnız lokal server üçün konfiqurasiya və təyinat hostu razılıq ekranında
  göstərilməlidir; məxfi API açarı nəticəyə çıxarılmır.
- Sınaqlar mock fetch və lokal loopback serverdə aparılıb; canlı model
  keyfiyyəti, qiyməti və gecikməsi bu sınaqlarla təsdiqlənmir.

Rəsmi texniki istinadlar:
[OpenAI Images and vision](https://developers.openai.com/api/docs/guides/images-vision?api-mode=responses) ·
[Structured Outputs və JSON rejimi](https://developers.openai.com/api/docs/guides/structured-outputs) ·
[Responses API](https://developers.openai.com/api/reference/resources/responses/methods/create).
