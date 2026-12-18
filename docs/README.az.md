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

## Personaj və animasiya studiyası

![Fermer, Temple Knight və orkun ön, sol, sağ və arxa görünüşləri](images/character-templates.png)

1. **Kömək → Personaj qurucusunu aç** seç. Hazır şablonla başla və ya öz 4/8 görünüşünü layihədən, PNG-dən, yaxud boş kətandan yığ. Diaqonal görünüşləri özün çəkirsən. Təkqatlı PNG avtomatik hissələrə bölünmür.
2. **Animasiya** bölməsində bir kadrın surətini yarat, ikinci pozanı dəyiş və kadr müddətini yaz. İstiqamətli sprite sheet üçün bütün görünüşlərdə eyni klip etiketlərindən istifadə et. İlk dəfə hazır personajla başlamaq istəyirsənsə, dörd istiqamətli modul şablonun standart 24 və ya geniş 37 kliplik dəstini seç.
3. Qatları, skelet pozasını və vaxtı ayrı redaktə et. Sümük əyrisi kadrlararası FK dəyərlərini yazır. İki sümüklü mesh bir qatı əyir. Animasiyanın yoxlaması mümkün piksel sıçrayışını göstərə bilər; bədii qərar yenə sənindir.
4. Layihəni redaktə üçün **.spriteforge**, oyun üçün **PNG + JSON**, **Hissələr atlası** və ya mühərrik profili kimi ixrac et. Bütün iş sahəsini tarixçə ilə qorumaq üçün **Layihə → Ehtiyat nüsxə və bərpa** bölməsindən istifadə et.

| Dayanma | Yerimə | Qaçış |
| --- | --- | --- |
| ![Dayanma](images/idle.gif) | ![Yerimə](images/walk.gif) | ![Qaçış](images/run.gif) |

Godot-da real oxutma yoxlanılıb. Unity paketi yoxlanılıb, amma Unity Editor-da işə salınmayıb. [Ətraflı personaj və animasiya nümunələri](CHARACTER-ANIMATION-RECIPES.md) · [Vizual qəbul qaydaları](CHARACTER-CREATOR-STANDARD.az.md) · [MCP istifadəsi](../README.md#export-for-a-game-or-automate-with-mcp)

### Animasiya qalereyası

| Suvarma | Mədən | Oraq |
| --- | --- | --- |
| ![Suvarma](images/animation-gallery/water.gif) | ![Külünglə mədən işi](images/animation-gallery/mine.gif) | ![Oraqla biçmə](images/animation-gallery/scythe.gif) |
| **Tilovu at** | **Gözlə** | **Sarğı ilə çək** |
| ![Tilovu atmaq](images/animation-gallery/fish-cast.gif) | ![Balığı gözləmək](images/animation-gallery/fish-wait.gif) | ![Tilovu çəkmək](images/animation-gallery/fish-reel.gif) |

[Bütün 37 klipə bax](ANIMATION-GALLERY.md). Nümunələr Spriteforge-dan çıxan həqiqi kadrlardır. Burada GIF-lər baxış üçün təkrarlanır; oyunda birdəfəlik kliplər birdəfəlik qalır.

![Dörd redaktə olunan personaj variantı, ön, yan və arxa görünüş](images/character-wardrobe.png)

Bu dörd görünüş hazır şablonların fərqli palitra, avadanlıq və nisbətlərlə hazırlanmış variantlarıdır, ayrıca konsept rəsmi deyil.

## Xəritə

Xəritədə yumru və ya klassik kənarları seçin. Siçanın sol düyməsi ilə torpağı, sağ düyməsi ilə suyu çəkin. Fırça sürətli hərəkətlər arasındakı boşluqları doldurur və sahil künclərini yeniləyir.

```sh
node cli.js make cottage --style watercolor --seed 59 --size 256 --out cottage.png
node cli.js make oak,pine,tower --style cartoon --out woodland.zip
```

Ətraflı CLI, SDK və MCP nümunələri üçün [ingiliscə README](../README.md#use-in-a-build-pipeline), provayderlər üçün isə [quraşdırma bələdçisi](PROVIDERS.md) mövcuddur. [Qalan işlər](ROADMAP.md) və [MIT lisenziyası](../LICENSE) repozitoriyadadır.
