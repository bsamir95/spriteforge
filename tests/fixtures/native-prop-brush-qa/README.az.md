# Native prop fırçası — müstəqil QA (beşinci pilot)

Fırça hazır redaktə edilə bilən SpriteForge-native obyektləri yerləşdirir; yeni ağac/qaya çəkmir. Native 1× görünüşdə bu iki pilot yoxlanıldı.

**Meşə:** V1 24 əlavə forma, V2 20 əlavə forma (8 ağac + 6 ağac + 6 kol). V2 geniş radius, məsafə və aşağı sıxlıqla daha az xətti görüntü verir, aşağı hissəni daha təbii doldurur; bəzi kollar hələ tacın altında gizlənir. Üst ağaclar seyrək və nisbətən bərabər səpələnir. V1/V2 fərqli sayda obyekt istifadə edir; müqayisə fırça parametrlərinin təsirini göstərir, təkbaşına anti-repetition ölçüsü deyil.

**Qaya:** 10 eyni qayanı iki düz sıraya düzən qəsdən mexaniki müqayisə ilə 10 fırça forması (3 native ailə üzvü) yan-yana göstərilib. Daha qeyri-bərabər yerləşmə, real kiçik/iri siluetlər, boşluqlar görünür. Bu, təcrübəli rəssamın manual yerləşdirməsindən üstünlük sübutu deyil. Mövcud kvadrat yol və sadə ot teksturası dəyişməyib; hələ bağlı geoloji qaya layları deyil.

**Müstəqil texniki yoxlama:** Hər yeni anchor fırça polyline radiusundadır, minimum məsafə bütün əvvəlki obyektlərə görə qorunur, native anchor/collision metadata dəqiqdir. Anchor və hər footprint tile-ı icazə verilən terrain-dədir, blocked/spawn hüceyrəsində deyil, collider overlap yoxdur. Əvvəlki obyektlərin siyahısı eynidir; final plan tam uyğun gəlir. Meşə 20/20 (40+12+51 cəhd), qaya 10/10 (107 cəhd), 5 sabit obyekt qorunub. Tacların vizual overlap-ı fırçanın collision anlayışı deyil. Heç bir premium bal iddiası yoxdur.
