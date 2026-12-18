# Oyun metadata-sı və Unity ixracı

Brauzerdə: **Animation → Timeline tools → Hitboxes and sockets**. Qutular seçilən kadra, socket tərifləri isə personaja aiddir.

- `game.frame_boxes`: göstərilən kadrın adlandırılmış hitbox və hurtbox kolleksiyalarını əvəz edir. Boş siyahı həmin kolleksiyanı silir. Dəyərlər kəsilməmiş kətanın sol-yuxarı koordinat sistemində, piksellədir. Qutu lazım gələrsə kətandan kənara çıxa bilər.
- `game.socket`: ada görə bağlama nöqtəsi yaradır və ya yeniləyir. `boneId` varsa, `point` həmin sümüyə nisbətən ofsetdir; yoxdursa, sabit kətan koordinatıdır. `point` buraxılsa, həmin tərif silinir.
- `game.inspect`: seçilən kadr üçün qutuları, skeletin həllindən alınmış socket koordinatlarını, saat istiqamətində bucağı və dayaq/pivot məlumatını oxuyur. Müştəri tam alət siyahısını istifadə etmirsə, çağırışı `system.invoke` vasitəsilə göndərə bilər.
- Redaktə olunan layihə, standart sheet/parts, istiqamətli sheet və mühərrik manifestləri metadata-nı saxlayır. Standart tək personaj PNG+JSON bərpasında qutular və həll olunmuş kadr socket-ləri saxlanır, amma skelet yenə PNG-dən bərpa olunmur. Redaktə olunan rig üçün `.spriteforge` formatını saxla.
- Qutular və socket-lər tam personaj ölçüləndirməsində miqyaslanır. Standart bədən retarget-i onları kök ətrafında miqyaslayır; dəyişməyən baş sümüklərinin bağlı ofsetləri olduğu kimi qalır. Tək rəsm qatını çevirmək personajın bütöv oyun koordinatlarını çevirmir.

**Unity:** `export.engine` ilə `engine: "unity"` seç. `pixelsPerUnit` default 32-dir. ZIP-də atlas, `unity.json`, `SpriteforgePlayer.cs` və quraşdırma qaydası var. Unity-də faylları `Assets` altında aç, atlasın ölçüsünü dəyişdirən import seçimlərini söndür, materialı Point seç, sonra komponentə atlası və manifesti ver. Bu bir runtime oynadıcıdır, avtomatik Animator Controller və ya collider generatoru deyil. Kadr düzbucağı və pivot Unity üçün aşağı-sol sisteminə çevrilir; oyun metadata-sı isə ilkin kətan koordinatında qalır, `LocalFromCanvas` onu Unity lokal vahidlərinə çevirir.

Yoxlama: `node --test tests/game-metadata.test.js` model, iki round-trip yolu, ölçüləndirmə, bədən variantı, Phaser/Godot/Unity paketləri, təkrar kadr sırası və Unity koordinat çevirməsini yoxlayır. Unity Editor və səhnə testi ayrıca aparılmalıdır.
