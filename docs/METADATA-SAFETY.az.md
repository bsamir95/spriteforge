# Metadata təhlükəsizlik sərhədləri

SpriteForge-un normal yazma əməliyyatları UI/REST, SDK, CLI və MCP üçün eyni nüvədən keçir. Limitlər Unicode simvol sayını yox, faktiki UTF-8 bayt sayını ölçür.

| Sahə | Yeni yazma limiti |
|---|---:|
| Asset description | 8 192 bayt |
| Asset license | 256 bayt |
| Asset provenance | 16 384 bayt |
| Style notes | 8 192 bayt |
| Style secondary | 512 bayt |
| Style rules | 65 536 bayt JSON; 16 dərinlik; 4 096 dəyər; obyekt/array başına 256 element; açar 128 bayt |
| Sərbəst/əlavə layihə metadata-sı | 4 MiB (4 194 304 bayt) |
| Bütün serialized layihə sənədi | 12 MiB (12 582 912 bayt) |

Rules yalnız adi JSON obyektində sonlu rəqəmlər, mətn, boolean, null, sıx array və iç-içə adi obyektlər qəbul edir. `__proto__`, `constructor` və `prototype` açarları, dövrü istinadlar və qeyri-JSON dəyərlər rədd edilir. Zod record parser-inin təhlükəli açarı səssiz atmasına icazə verilmir. Workflow binding/review hash əməliyyatı başlamazdan əvvəl raw rule tree yoxlanılır.

Faktiki layihə sənədi reviziya yazılmazdan əvvəl serialize edilir. Native animasiya frame-lərinin yalnız həqiqi bone/chain/layer ID-lərinə bağlı, struktur baxımından dəqiq pose, IK, cel override və layerOrder dəyərləri 4 MiB sərbəst metadata hesabından çıxarılır; onlar 12 MiB bütöv sənəd sərhədində qalır. Naməlum iç-içə sahə həmin frame dəyərinin bütün sərbəst metadata hesabına daxil edilməsinə səbəb olur. Mövcud 6×4 Orc variant matrisinin real ölçüsü 5 160 026 bayt idi; köhnə 4 MiB bütöv sənəd sərhədi bu işləyən axını yanlış rədd edirdi. Limit aşılarsa əməliyyatın bütün pixel blob və reviziya dəyişiklikləri rollback olur; workflow preview bu eyni sərhədi yoxlayır. Xarici image provider üçün əvvəlcədən məlum prompt/provenance və minimum metadata ölçüsü provayder çağırışından əvvəl yoxlanılır. Adapterin qayıdan istifadəsi və digər metadata yekun store yazmasında yenidən yoxlanılır.

## Köhnə layihələrin qorunması

- Əvvəlki v1 portativ layihə formatının 18 MB serialized file limiti dəyişmir. Həmin limitdə olan, strukturu təhlükəsiz köhnə metadata yeni soft-limitdən böyükdürsə, import mümkün qalır və qısaldılma olmadan `metadataWarning` qaytarılır. Gözlənilməyən tip, qeyri-sonlu JSON rəqəmi, təhlükəli rules açarı və həddən artıq nesting rədd edilir.
- Mövcud DB layihələri avtomatik miqrasiya edilmir və heç bir mətn silinmir. Oxuma, mövcud portativ v1 ixracı və tarixçə qorunur. Soft metadata limitindən böyük sahələr dəyişmədən qala bilər; yeni sahə yazmaları sərhəddə olmalıdır.
- Sərbəst metadata 4 MiB və ya bütöv sənəd 12 MiB sərhəddən böyükdürsə, əvvəlki serialized ölçünü artıran yeni yazma rədd edilir; metadata azaldılması və ya böyüməyən bərpa əməliyyatı mümkündür. Eyni böyük mətnin yeni asset-ə kopyalanması yeni pozuntu kimi rədd edilir.
- Adi yeni layihə və yeni format üçün limitlər müvafiq olaraq 4 və 12 MiB-dir. Böyük metadata problemini seçilmiş asset dependency closure ixracı və ya metadata-nın istifadəçi tərəfindən düzəldilməsi ilə həll etmək olar.
- Yoxlanmış mövcud ən böyük nümunə (native character project) 2 970 281 bayt serialized metadata ilə xəbərdarlıq olmadan açılır.

Test: `node --test tests/metadata-budget.test.js`. Sınaqlar UTF-8 sərhədi, təhlükəli JSON, aggregate rollback, v1 bərpa və real SDK/REST/compact lean MCP eyniliyini yoxlayır.
