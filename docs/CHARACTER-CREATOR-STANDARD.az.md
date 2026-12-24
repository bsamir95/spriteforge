# Spriteforge: personaj yaratmaq üçün qəbul standartı

**Məqsəd:** insan öz piksel personajını çəkə və ya gətirə, əsas hərəkətləri düzəldə və oyunda işlədə bilsin. MCP həmin layihədə eyni işi görə bilsin. Məqsəd rəqibin klip sayına çatmaq deyil.

Bu sənəd qərar və qəbul qaydasıdır. Keçmiş sınaqlar və geniş yol xəritəsi üçün [keyfiyyət auditinə](QUALITY-AUDIT.az.md) və [yol xəritəsinə](ROADMAP.md) bax.

## Bu mərhələdə nə edirik?

- **Bir tam iş axını:** şablon, boş kətan və ya öz rəsmindən başla → görünüşləri və qatları hazırla → animasiyanı yoxla → redaktə olunan layihəni saxla → oyuna ixrac et. Hazır qatlı rəsmdə skelet təkrar istifadə oluna bilər. Təkqatlı PNG avtomatik qol və ayağa bölünmür. İstifadəçi skelet qurmağı öyrənmədən şablondan başlaya və ya kadrları əllə çəkə bilməlidir.
- **Məcburi pilot:** dörd istiqamətdə dayanma və gediş; layihədən asılı olaraq bir əsas iş hərəkəti. Fermer üçün suvarma və ya mədən qazması, başqa personaj üçün ona uyğun hərəkət. Qaçış yalnız oyunda qaçış varsa bu mərhələyə daxildir. Yeni itələmə, dırmaşma və başqa kliplər bu axını tamamlamadan prioritet deyil.
- **İki fərqli yoxlama personajı:** Temple Knight və ork. Onlar məhsulun son rəsmi deyil, fərqli siluet və addımın eyni alətdə qurula bildiyini sınamaq üçündür.

## Dəyişməz qaydalar

| Nəyi qoruyuruq? | Nəyi yoxlayırıq? |
| --- | --- |
| **Oxunan siluet** | Native 1× ölçüdə və eyni fonda xarakteri rəngsiz, yazısız tanımaq olurmu? Dörd görünüşdə əsas proporsiya qalırmı? Kiçik detal silueti və ayaqları gizlətməsin. Knight üçün nişan və aydın plaş, ork üçün çiyin və bədən forması rəngdən daha çox iş görməlidir. |
| **Piksel və dayaq xətti** | Ölçü layihənin piksel sıxlığına uyğun olsun, 32 px universal məcburiyyət deyil. Böyüdülmüş baxışda pikselləri yumşaltma. Ayaq dayağı, pivot və kamera bucağı istiqamətlər arasında izlənə bilsin; kadrı kəsmək və ya boş sahə əlavə etmək dayaq nöqtəsini tərpətməsin. |
| **Rəsm və hərəkət bir-birindən ayrıdır** | Bədən, saç, geyim və əl aləti müstəqil qatlarda olsun. Lazımsız aksesuarı söndürəndə bədənə toxunulmasın. Bir istiqaməti və ya bir klipi düzəldəndə qalanları səssiz dəyişməsin. Simmetrik görünüşü çevirmək seçimdir, məcburiyyət deyil. |
| **Çəki və təmas** | Gedişdə dayaq ayağı dünya koordinatında sürüşməsin, diz və gövdə yükü daşısın, birinci və sonuncu kadrın keçidi sıçramasın. Alət tutuşdan ayrılmasın, kontakt hadisəsi məhz təmas kadrında gəlsin. Yavaşlatmaq təkbaşına ağırlıq yaratmır. |
| **Creator və MCP eyni qaydada işləyir** | Hər ikisində eyni qatlar və kadrlar redaktə oluna bilsin. Agent əvvəl şəkilli önizləmə göstərsin, sonra yalnız istənən sahəni dəyişsin. Layihə arada dəyişibsə köhnə önizləmənin üstündən yazmasın. Undo və layihəni yenidən açmaq imkanı qalmalıdır. |
| **İxrac işləyir** | PNG+JSON-da şəffaflıq, kadr sırası, müddət, istiqamət, dövr rejimi, hadisə və pivot saxlanılsın. Faylı sadəcə yaradıldığından yox, oyunda import edib oxutmaqla yoxla. Godot keçibsə Phaser üçün ayrıca sınaq olmadan «keçdi» yazma. |

## Necə qəbul edirik?

1. Yaradıcıya hazır təlimat ver, amma işi onun yerinə görmə: bir personaj yaratsın, bir qatı özü çəksin və ya dəyişsin, bir kadrın vaxtını düzəltsin, gedişi izləsin və oyuna ixrac etsin. 10 dəqiqə ilkin hədəfdir, ölçülmüş nəticə deyil. İlişdiyi addım növbəti təkmilləşdirmədir.
2. Eyni tapşırığın kiçik variantını MCP ilə et: yalnız bir aksesuar qatını dəyiş, əvvəl/sonra PNG-ni müqayisə et. Digər qatlar və animasiya vaxtları eyni qalsın. Modelin piksel qüsurunu həqiqətən görə bildiyini ayrıca yoxla; şəkil qaytarmaq hələ bunu sübut etmir.
3. Pilotları 1× ölçüdə və normal oyun sürətində yoxla: ön, sol, sağ və arxa. Oynatma dövrünə bir neçə dəfə bax, sonra kadr-kadr təması yoxla. Gedişdə **0,5 native piksel və ya daha az** dayaq sürüşməsi ilkin qəbul hədəfidir. Bu, xarici standart deyil. Ölçməni eyni fonda, sürəti qeyd etməklə və sabit addım fazasında apar.
4. Yekunda ayrıca qeyd et: **fayl testi**, **vizual baxış**, **oyunda oxutma**. Qəbul üçün üçünün də keçməsi lazımdır. Birinci dəfə istifadəçi testini etməmişiksə «istifadəçiyə rahatdır» demə.

**Dayanma qaydası:** bir tam pilot bu yoxlamalardan keçənə qədər yeni klip siyahısını böyütmə. Qüsur yoxdursa sırf dəyişiklik olsun deyə rəsmi yenidən yaratma. Növbəti klipi ancaq konkret oyun ehtiyacı və ya istifadəçi sınağı əsaslandırır. Texniki «keçdi», vizual «qəbul oldu» və rəqibdən «daha yaxşıdır» fərqli iddialardır.

## Son ölçü və ilk növbə

Godot 4-də sağa gediş yoxlamasında eyni sürətlə Knight-ın dayaq sürüşməsi 0,00 px, orkunki 1,19 px oldu. Orkun hərəkət sürətini addımına uyğunlaşdıranda 0,32 px qaldı. Bu, sağ görünüşdə ölçülmüş texniki nəticədir, bütün istiqamətlərin vizual təsdiqi deyil. Birinci iş **iki silueti ayırmaq** və **orkun ağırlığını gövdə, diz və ayaq basışı ilə göstərməkdir**. Sonra eyni sınağı təkrar et.

## Nəyi nümunə götürürük?

- [Mana Seed Farmer Sprite System, itch.io](https://seliel-the-shaper.itch.io/farmer-base): eyni bədən standartında uyğun görünüş qatları və hansı kadrın nə etdiyini izah edən bələdçi. Klip sayı hədəf deyil.
- [Aseprite Timeline](https://aseprite.org/docs/timeline/) və [Onion Skinning](https://aseprite.org/docs/onion-skinning/): kadrı çəkərkən əvvəlki və sonrakı kadrı görmək, kadr və qatları bir vaxt xəttində idarə etmək.
- [Spine First Steps](https://esotericsoftware.com/spine-first-steps) və [Skins](https://en.esotericsoftware.com/spine-skins): skeletin quruluşunu hərəkətdən ayırmaq və dəyişən geyimi eyni bağlama nöqtələrinə taxmaq. Meshlə deformasiya bu mərhələnin şərti deyil.
- [MCP Tools](https://modelcontextprotocol.io/specification/2025-11-25/server/tools): önizləmədə şəkil və struktur nəticəni ayrı təqdim etmək. Texniki hesabat rəssamın gözünü əvəz etmir.

## Animasiya bölməsini bağlama planı

1. **Mütləq: iki pilotun əsas qüsurunu düzəlt.** Orkdan şərfi və ucunu ayrı qatlarda çıxar, Knight üçün qısa plaşı ayrıca saxla. Əvvəl rəngsiz 1× silueti təsdiqlə, sonra yalnız gedişdə addım və oyun sürətini uyğunlaşdır. Yeni klip lazım deyil.
2. **Mütləq: mövcud axını başdan sona sınat.** Bir yaradıcı hazır və ya öz qatlı rəsmi ilə dörd görünüşü toplasın, bir kadrı redaktə etsin, geri alsın və oyunda oxutsun. Eyni kiçik işi MCP ilə təkrarla; yalnız bu sınağı dayandıran qüsurları düzəlt.
3. **Mütləq: bir real mühərrik ixracı və qısa nümunə.** Godot-da dayanma, gediş və bir mövcud iş klipini yoxla. Müddət, təmas hadisəsi və dövr davranışı pozulmasın. Sınaqdan keçən qısa nümunəni istifadəyə hazır saxla. Phaser canlı sınağı yalnız hədəf oyun Phaser-dirsə bu mərhələni bloklayır.
4. **Sonraya: yeni kliplər, daha zəngin geyimlər, avtomatik qatlara bölmə, mesh və geniş kataloq.** İtələmə, dartma və dırmaşmanı ehtiyat siyahıda saxla. Mütləq üç addım keçəndə animasiya mərhələsini bağla və növbəti modula keç; kosmetik istəklər bölməni açıq saxlamasın.

### Təkrar yoxlama

Əvvəlki redaktə olunan iki pilotun `.spriteforge` faylını götür. Yeni qovluq seç; skript ilkin fayla və istehsal generatoruna toxunmur:

```text
node scripts/refine-character-pilots.js <pilot.spriteforge> output/character-review [godot-executable]
```

Nəticə: ayrıca layihə nüsxəsi, iki PNG+JSON dəsti, 1× siluet müqayisəsi və `walk-audit.json`. Ölçü 8 px / 760 ms sürətində hər dayaq fazasının **kadr başlanğıclarına** aiddir; bütün mümkün sürətlər, döngələr və kadrlar arasındakı vizual sürüşmə haqqında iddia deyil. Godot veriləndə 16 pilot klipi və bir mövcud suvarma klipi mühərrikdə oxudulur. Real yeni istifadəçi sınağı bu daxili testdən ayrı qalır.

### 24 dekabr — proporsiya və faza qaydası

[Personaj proporsiyası və hərəkət standartı](character-proportion-spec.md): 32px native humanoid pilotu, sadə bədən sxemi əvvəl, 8 kadr contact/down/passing/swing, explicit dünya dayaq koordinatı, scoped ölçü həddi və vizual qəbul. Digər bədən profillərinə eyni eni mexaniki tətbiq etmə.
