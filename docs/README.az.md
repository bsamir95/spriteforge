![Spriteforge · Lokal 2D resurs studiyası](images/banner.png)

[English](../README.md)

Spriteforge lokal 2D resurs studiyasıdır. Brauzerdə resurs yaradın, qatları redaktə edin, animasiya hazırlayın və oyun üçün ixrac edin. Eyni mühərrik CLI, JavaScript SDK, REST və MCP ilə işləyir.

## Quraşdırma

Node.js 24 və ya yeni versiya tələb olunur. Layihənin qovluğunda işlədin.

```sh
npm ci
npm start
```

[127.0.0.1:4173](http://127.0.0.1:4173) ünvanını açın. **Settings → General → Interface language** bölməsindən Azərbaycanca, English və ya Русский seçin. Standart dil ingiliscədir. **Kömək** düyməsində redaktora, animasiyaya, generatora və alət reyestrinə aparan təlimat var.

Eyni əmrlər Windows, macOS və Linux üçün nəzərdə tutulub. Port tutulubsa, PowerShell-də `$env:PORT=0`, Bash və Zsh-də `export PORT=0` yazıb serveri yenidən başladın. Terminalda göstərilən ünvanı açın. Bu versiya lokal Node.js serveri tələb edir.

Layihə menyusundan **Redaktə edilən layihəni saxla** seçərək `.spriteforge` faylı yaradın. Digər kompüterdə **Redaktə edilən layihəni aç** ilə qatları, kadrları, vektorları və əlaqələri yeni layihə kimi bərpa edə bilərsiniz. Fayl layihənin hazırkı vəziyyətini saxlayır. Undo tarixçəsi və snapshot-lar orijinal bazada qalır. Hazırkı hədd sıxılmamış təsvir məlumatları üçün 12 MB-dır.

Mənbə kodundan başladıqda layihələr `data/studio.sqlite` faylında saxlanır. npm arxivindən quraşdırılmış versiya istifadəçinin ev qovluğunda `.spriteforge/studio.sqlite` faylından istifadə edir. Tarixçəni köçürmək üçün bütün yazan prosesləri dayandırın, bazanın yerləşdiyi qovluğu kopyalayın və `SPRITEFORGE_DB` dəyişənini yeni faylın tam yoluna yönəldin.

## İlk resurs

1. **Yarat → Müqayisə et** seçin. Eyni obyekt və toxum üçün altı üsluba baxın.
2. Variantı seçib **Yarat** düyməsi ilə redaktə edilə bilən resurs saxlayın.
3. **Studiya** bölməsində qatları redaktə edin və **Xüsusiyyətlər** panelindən keyfiyyəti yoxlayın.
4. **İxrac** bölməsində PNG, SVG, animasiya, atlas və ya oyun mühərriki paketi seçin.

![Eyni kottecin altı fərqli üslubda müqayisəsi](images/compare.png)

## Personaj və xəritə

**Generate → More generators → Character → All cycles** seçimi ilə 17 qatlı səyyah yaradın. Vaxt xəttində dayanma, yerimə və qaçışı ayrıca oynadın. Seçilmiş qatı tək göstərərək çəkmənin, əlcəyin və ya şərfin hərəkətinə baxın.

Character Creator-da geyim və saç rəngini, saçın uzunluğunu, çantanı, lələyi və şərfi seçin. Yaradılmış səyyahın **Properties → Create character variant** bölməsində yeni variant yarada bilərsiniz. Variant ilkin generator parametrlərindən yaranır. Əllə çəkilmiş dəyişikliklər orijinal personajda qalır.

| Dayanma | Yerimə | Qaçış |
| --- | --- | --- |
| ![Dayanma](images/idle.gif) | ![Yerimə](images/walk.gif) | ![Qaçış](images/run.gif) |

**İxrac → Hissələr atlası** paketini açın. `preview.html` faylında qatları gizlədib göstərə, hərəkəti seçə və animasiyanı kadr-kadr yoxlaya bilərsiniz. `parts.png` hissələri, `parts.json` isə hər kadr üçün mövqeləri, müddəti və ayağın yerə dəydiyi anları saxlayır. Təkqatlı PNG idxal etdikdə şəkil bir qat kimi qalır.

Spriteforge sprite sheet faylını bərpa etmək üçün əvvəlcə onun PNG faylını idxal edib seçin. Ctrl+K ilə əmrləri açın və **Restore sprite sheet JSON** əmrində həmin sheet-in JSON faylını seçin. Kadrlar, müddətlər və hərəkət adları bərpa olunur. Sprite sheet ixracı bütün qatları birləşdirdiyindən bərpa edilmiş animasiya bir qatlı olur.

Xəritədə yumru və ya klassik kənarları seçin. Siçanın sol düyməsi ilə torpağı, sağ düyməsi ilə suyu çəkin. Fırça sürətli hərəkətlər arasındakı boşluqları doldurur və sahil künclərini yeniləyir.

```sh
node cli.js make cottage --style watercolor --seed 59 --size 256 --out cottage.png
node cli.js make oak,pine,tower --style cartoon --out woodland.zip
```

Ətraflı CLI, SDK və MCP nümunələri üçün [ingiliscə README](../README.md#use-in-a-build-pipeline), provayderlər üçün isə [quraşdırma bələdçisi](PROVIDERS.md) mövcuddur. [Qalan işlər](ROADMAP.md) və [MIT lisenziyası](../LICENSE) repozitoriyadadır.
