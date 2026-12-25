# İnsan animasiyası — native balıqçılıq genişləndirilməsi

## Nə dəyişdi

Əsas məqsəd yeni generator yaratmaq yox, mövcud 32×32 redaktə olunan insan rig/cel alətlərinin real istifadəsidir. Əvvəlki 320 native kadr və 55 klipin hamısı saxlanıldı. Ön istiqamətdə 6 yeni misina yığma kadrı, arxa baxışda 5 atış və 3 gözləmə kadrı əl ilə seçilən skelet hədəfləri və yerli lay pikselləri ilə hazırlandı.

| Yön | Native kadr | Klip |
|---|---:|---:|
| Ön (down) | 101 | 17 |
| Sol | 87 | 15 |
| Sağ | 95 | 16 |
| Arxa (up) | 51 | 10 |
| **Cəm** | **334** | **58** |

10 ümumi klip: idle, walk, run, floor-pickup, floor-putdown, attack, jump, death, fish-cast, fish-wait. Arxa pickup əvvəldən məhdud vizual görünüşlü pilot kimi saxlanıb. Misina yığma ön, sol və sağ istiqaməti əhatə edir; arxa yığma əlavə olunmayıb.

## Sübut

- Ön mərhələ: 95/95 əvvəlki kadr, 2 660/2 660 əvvəlki lay renderi; 6/6 görünən əsas əl-çubuq, 3/3 tələb olunan görünən dəstək əli–makara kontaktı. Başlanğıc və son əlaqəli kliplərin sərhəd pikselləri eynidir.
- Arxa mərhələ: 43/43 əvvəlki kadr, 731/731 əvvəlki lay renderi; 8/8 görünən əl, çubuq, davamlı misina xətti və üzgəc sübutu. Atış→gözləmə sərhədi dəqiqdir.
- Vahid paket: 320/320 əvvəlki kadr, 55/55 klip metadatası, 7 949/7 949 lay renderi, rig və kadr metadatası dəqiq müqayisə olunub. 14 yeni kadr. Godot 4.8 və faktiki Phaser browser hər biri 58 klip /342 oynatma halı, kadrlar və hadisələr dəqiq. Godot yoxlayıcısında atlası fayldan oxuma xəbərdarlığı mövcuddur; bu sınaq oyun project ixracının build testi deyil.
- V1 birləşmiş arxiv limiti ilk cəhddə düzgün rədd edildi. Mövcud məhdudiyyətləri dəyişdirmədən, əvvəlcə bütün mənbə arxivlərini yoxlanılmış import ilə açaraq mövcud portable exporter-in v2 sıxılmasını təkrar istifadə etdik: 3 778 822 B v2 daxili birləşmə, sonra seçilmiş asılılıqlı oyun paketi yenə v1 kimi ixrac olundu və dəqiq açıldı.

## Dürüst vizual qiymətləndirmə

Kompakt sprite miqyasında makara və çubuq incədir. Qolların birgə hərəkəti və atış istiqaməti oxunur, amma premium qiymət iddiası yoxdur. Arxa ikinci əlin həqiqi görünən makara təması gövdənin arxasında gizləndiyi üçün süni animasiya əlavə edilməyib. Bu yalnız animasiya klipləridir; oyun içi su, balıq tutma mexanikası və misina fizikası deyil.

## Fayllar

- human-cardinal-editable.spriteforge: bütün 4 istiqamətdə redaktə olunan native ümumi paket.
- cardinal-common-clips.zip / cardinal-common-sheet.png: 10 ortaq animasiya.
- godot.zip / phaser.zip: oyun mühərriki ixracı.
- front-reel/ və rear-fishing/: ayrıca editable layihə, native görüntülər və ayrı sübut.
- preservation-proof.json: əvvəlki tam paketin eynilik matrisi.
- godot-runtime/ və phaser-runtime/: faktiki runtime sübutları və Phaser hadisə kadrları.

Mənbə və təkrar icra faylları sample/human-cardinal-motion-pro/ altında. Branch work/human-animation-next üzərində saxlanılır. GitHub-a göndəriş workflow səlahiyyəti tələb etdiyinə görə istifadəçinin göstərişi ilə təxirə salınıb. Main dəyişməyib; versiya və release irəli çəkilməyib.

## Təkrar icra

Repository kökündə əvvəlki sinxron native mənbə arxivləri mövcud olduqda, front-reel/replay.mjs və rear-fishing/replay.mjs ilə yeni arxivlər hazırlanır; müvafiq check skriptləri müstəqil yoxlamanı aparır. Yeni UUID yarandıqda input.json-dakı source ID-ləri replay-in proof.json nəticələrindən götürülməlidir. Sonra:

    node sample/human-cardinal-motion-pro/package-cardinal.mjs sample/human-cardinal-motion-pro/proof/fishing-expanded/input.json output/human-cardinal-fishing-complete
    node sample/human-cardinal-motion-pro/verify-cardinal-increment.mjs output/human-cardinal-expanded output/human-cardinal-fishing-complete output/human-cardinal-fishing-complete/preservation-proof.json

İkinci komanda eski paketdəki 320 kadrın və 55 klipin yenidə qorunması üçün nəzərdə tutulub.
