# Botanika, yeni siluetlər və dörd fəsil — blank benchmark

**Nəticə:** işlək native rəsm alətləri ilə 7 orijinal, redaktə olunan asset. Bədii nəticə prototipdir, premium təsdiqi yoxdur. İkinci, məhdud vizual iterasiyadan sonra donduruldu.

## Referans və məhdudiyyət

- [Slynyrd, Top Down Trees](https://www.slynyrd.com/blog/2023/5/22/pixelblog-44-top-down-trees): müəllifin izahından ardıcıl leaf-bundle rəng ramp-ı, asimmetrik paylanma, üst-üstə düşən tac qatlarının həcm və material oxunuşu, gövdə işığı və torpaq kölgəsi prinsipləri götürüldü.
- [Noricsqu Pixel Tree Pack](https://noricsqu.itch.io/pixel-tree-pack): müəllifin indekslənmiş səhifəsi fərqli növləri, böyümə variantlarını, quru və qarlı formaları göstərir. Saytın öz lisenziyası AI təlimini və yenidən yayılmanı qadağan edir; heç bir fayl yüklənmədi, kopyalanmadı və təlimə verilmədi.
- [Pinterest grid/siluet prinsipi](https://guide.pinterest.com/diy-and-crafts/alpha-pattern-grid-pixel-art-ideas/): əsas ideya aydın siluet, boşluq və məhdud rəng palitrası. Verilmiş Pinterest pin səhifəsi birbaşa əlçatan olmadı; ayrı-ayrı ağac pinləri üzrə tam vizual müqayisə iddia olunmur.

Yuxarıda qeyd edilən nümunələrin heç bir pikseli output-a gətirilməyib. Bu nəticələr generativ model və ya AI imagegen deyil; SDK-nın mövcud native alətlərinə verilmiş orijinal polygon/pencil/ellipse reseptləridir.

## Reproduksiya

Repo kökündən:
- node scripts/blank-asset-benchmark/botany-pilot.js
- python3 scripts/blank-asset-benchmark/botany-qa.py (Pillow, yalnız obyektiv ölçü; rəsm yaratmır).

Layihə boş workspace-dən, hər rəsm şəffaf blank canvas-dan başlayır. Orijinal locked 28 rəng, 32px logical tile, worldScale32, 1:1 piksel. Beş lay: torpaq kölgəsi; arxa tac/budaq; gövdə/kök; əsas yarpaq və/ya qar; işıq və material detalları.

7 target:
- Söyüd 80×96, uzun və asimmetrik sallanan tac, ağacın gövdə hissəsi görünür.
- Ağcaqayın 48×96, daha incə və açıq gövdə, ayrı istiqamətli yarpaq kütlələri.
- Quru ağac 64×80, əyilmiş, sınmış və boş tac/budaqlar.
- Bağ ağacı 72×88 eyni skelet və torpaq kontaktı: yaz (kiçik açıq çiçək qrupları), yay (tam tac), payız (seyrək, narıncı/sarı, budaqlar görünür və tökülən yarpaqlar), qış (çılpaq budaqlar və istiqamətli qar).

## Sübut

Son iterasiyada 403 native draw.stroke, 31 workflow.batch. 7/7 blank, 7/7 binary alpha/canonical palette, 7/7 editable archive restore, 35/35 lay piksel hash eyni, 7/7 portable reopen. SDK icra müddəti summary.json-da, insan/agent dizayn vaxtı ilə eyniləşdirilməsin. Hər asset ayrıca PNG, blank source, layların PNG-si, editable sfasset ZIP; ümumi layihə botany.spriteforge. tool-log.json faktiki SDK alətləri və ölçülən icra müddəti. native-contact-sheet.png (1×) və nearest 4× proof; attempt-1/ ilk vizual proof və PNG-lər.

Python QA (morphology-qa.json): 7/7 ağacın kölgə xaricində vahid 8-neighbor bağlı struktur silueti var; 0 struktur sərhəd clipping; alpha/palitra və boş mənbə yoxlanılıb.
- Söyüd/ağcaqayın siluet IoU 0.46413; söyüd/quru 0.24238; ağcaqayın/quru 0.24448.
- Fəsil cütlərində IoU 0.42614–0.81860 (kökə görə hizalanmış, rəngdən asılı deyil). Eyni gövdə layının SHA256-sı dörd fəsildə eynidir, anchor/collision eyni. Üst tac dəyişdiyi üçün bunlar sadəcə recolor deyil.
- V2: söyüdün tac kənarında qırılmalar və daha idarəli çalar; ağcaqayında 5 ayrı istiqamətli formalaşmış tac səthi; yayda dairəvi təkrarlanan modullar yerinə böyük əl çəkilmiş təbəqələr; yazda daha xırda açıq çiçək topaları; payızda daha çox boş yer və azalmış/asimmetrik yarpaq. Quru və qış formaları bir meaningful attempt, əvvəlki PNG hash eynidir.
- Rəqəmli göstəricilər sənət balı deyil, yalnız texniki göstəricidir.

## Vizual qərar

1× və 4× göstərilən nəticələrdə əsas növlər oxunur, payız/yaz ayrılığı və budaqların görünməsi V2-də yaxşılaşıb. Lakin söyüdün aşağı uzun ritmi hələ bir qədər saç kimi görünür; incə ağcaqayının tacı stilizədir, yay ağacı həddən artıq konsentrik görünə bilir; açıq çiçək palitrası məhdud profilə görə daha krem/narıncıdır, canlı çəhrayı deyil; qışın qar örtüyü stilizə edilmiş nazik çalarlar səviyyəsindədir. Bədii premium iddiası yoxdur. Yenidən avtomatik çəkim, toxumdan növ tanıma, ağac külək animasiyası, korrekt oyun-engine collision/occlusion testləri bu dar benchmark-da sübut edilməyib.

**Alət qərarı:** asset.create, draw.stroke, workflow.batch, layer.create/update, style.update, asset.update, editable_asset.export/preview/restore, render.preview, project.export_file/import_file saxlanılmalıdır: hər biri burada real iş görüb. Əsas inkişaf yeri alət sayını artırmaq deyil, mövcud native yarpaq-topası yerləşdirmə keyfiyyətini və struktur-aware budaq konstruksiyasını daha az təkrarla rahatlaşdırmaqdır. Heç bir işlək aləti silmək barədə dəlil yoxdur.
