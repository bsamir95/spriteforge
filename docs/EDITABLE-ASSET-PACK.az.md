# Qatlı resursu başqa layihəyə köçürmək

**Export Center → Editable asset · keep layers (ZIP)** bir statik rastr resursunu `.sfasset.zip` faylına yazır. Başqa layihədə **Import → Import editable asset ZIP → Preview editable asset → Import as editable copy** seç.

- Önizləmə yeni resurs yaratmır. İdxal mövcud resursların üzərinə yazmır, layihənin palitrasını dəyişmir və bir Undo ilə geri qayıdır.
- Qat adları, sırası, görünüşü, örtüklər, şəffaflıq və qarışdırma rejimi, pivot və adlandırılmış qorunan sahələr saxlanır. Rəsmin birləşmiş piksel nəticəsi PNG önizləməsində görünür; idxaldan sonra qatları ayrıca redaktə etmək olur.
- Bu format bir statik rastr üçündür: 256×256-a qədər, 24 qata və 8 qorunan sahəyə qədər. Sprite sheet, animasiya, skelet, vektor, tileset, səhnə və layihə tarixçəsi daxil deyil.
- Mövcud **Reusable asset · PNG + JSON** və toplu reusable-pack formatları dəyişməyib. Oyuna ixrac üçün ayrıca PNG və ya mühərrik paketini seç; bütöv işi daşımaq üçün `.spriteforge` layihə faylından istifadə et.

### SDK, CLI, REST və MCP

1. `editable_asset.export({assetId})` ZIP-ni qaytarır.
2. Hədəf layihəsində `editable_asset.preview({data})` ilə ZIP-i yoxla (`data` base64). PNG, metadata və önizləmə izi qayıdır.
3. `editable_asset.restore({data,fingerprint,expectedVersion})` eyni ZIP-i və önizləmə cavabındakı iz/versiyanı tələb edir. Hədəf layihə dəyişibsə yenidən önizlə.
