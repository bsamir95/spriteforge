# İstinadlar və dizayn qərarları

## Qatlar və animasiya

- [Aseprite sprite sheet](https://aseprite.org/docs/sprite-sheet/) kadrların üfüqi, şaquli və matris düzülüşlərini göstərir. Spriteforge-da `columns` parametri ilə eyni ixrac funksiyası bu üç düzülüşü idarə edir.
- [Pixelorama timeline](https://pixelorama.org/user_manual/user_interface/timeline/) kadrların klonlanması, müddət və teq üzrə qruplaşdırılması üçün istinad oldu. Teq və müddət hər kadrın özündə saxlanır.
- [Krita animation timeline](https://docs.krita.org/en/reference_manual/dockers/animation_timeline.html) qat, oxutma və qonşu kadrın müqayisəsi arasında əlaqəni göstərir. Redaktorda əvvəlki kadrı yarımşəffaf göstərmək olur.
- [Photoshop non-destructive editing](https://helpx.adobe.com/photoshop/desktop/create-manage-layers/create-layer-compositions/non-destructive-editing-techniques.html) qatın mənbə piksellərinin qorunması üçün istinaddır. Ofset, alfa, qarışdırma rejimi və maska render zamanı tətbiq edilir. Piksel dəyişiklikləri əvvəlki versiyanı tarixçədə saxlayır.
- [Adobe Animate timeline](https://helpx.adobe.com/animate/desktop/workspace-and-workflow/timeline.html) əsasında oxutma, kadr əməliyyatları və açar kadrlar ayrılıb. `timeline.keyframe` aralıq ofsetləri və şəffaflığı hesablaya bilir.
- [Spine bones](https://esotericsoftware.com/spine-bones) iyerarxik transformasiyaların skelet üçün əhəmiyyətini izah edir. Cari versiyada animator raster qatlarını və fərdi kadrları idarə edir. Sümük iyerarxiyası və mesh deformasiyası gələcək işdir.

## Xəritə və ixrac

[Tiled terrain](https://doc.mapeditor.org/en/latest/manual/terrain/) künc və kənar uyğunluğunu ayrı təsvir edir. Spriteforge-da istiqamətlər aşağı bitdən başlayaraq N, E, S, W, NE, SE, SW, NW ardıcıllığındadır. Diaqonal yalnız hər iki yan qonşu olduqda Blob 47 maskasında qalır. 256 elementlik `lookup` atlasla birlikdə əmələ gəlir. `lookup[raw]` sıfırdan başlayan hüceyrə indeksidir. Sütun `index % columns`, sətir `floor(index / columns)` düsturu ilə hesablanır. 16 və 256 rejimləri də həmin bit sırasından istifadə edir. Tam Wang redaktoru gələcək işdir.

[TexturePacker parametrləri](https://www.codeandweb.com/texturepacker/documentation/commandline/parameters) boş kənarların kəsilməsi, dolğu və kənar piksellərin təkrarlanması üçün istinaddır. `rect` çıxış pikselindədir. `trim` və `sourceSize` orijinal ölçüdədir. Kadrı bərpa etmək üçün `rect` sahəsini çıxarın, `scale` nisbətində kiçildin, ilkin ölçülü şəffaf səthdə `trim` ofsetinə yerləşdirin. Çevrilmə deaktivdir, `rotated` həmişə `false` olur.

## AI və inteqrasiya

[OpenAI Images yaratma](https://developers.openai.com/api/reference/resources/images/methods/generate) və [redaktə](https://developers.openai.com/api/reference/resources/images/methods/edit) sorğuları ilə [ComfyUI server marşrutları](https://docs.comfy.org/development/comfyui-server/comms_routes) arasında iş axını fərqlidir. Buna görə adapterlər autentifikasiya, model seçimi və cavabın oxunmasını mühərrikdən ayırır. Provayder nəticəsi yeni qaralama olur. Təsdiq üçün ayrıca insan qərarı tələb olunur.

[MCP alətləri](https://modelcontextprotocol.io/specification/2025-06-18/server/tools) sxem, strukturlaşdırılmış cavab və şəkil məzmununu birgə təqdim etməyə imkan verir. Lokal serverin stdio nəqli hostun yaratdığı prosesə bağlıdır. REST redaktora və lokal skriptlərə xidmət edir.
