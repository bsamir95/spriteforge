# Native ork prototipi

32×32, 16px dünya tile miqyası, açıq [16,28] root/anchor, əvvəlki
native-cluster personajın fiziki 8-istiqamətli rig və addım dövrü.
Yeni native baş (en, çənə, qulaq, diş) və geniş dəri geyim/çiyin
konturu, daha enli qol pixel klasterləri; sadə palette swap deyil.
Oynaq koordinatları, axın və vaxt saxlanılıb; yeni animasiya növü
iddia edilmir. Qollarda genişlənmə native kontur əlavə etmədir,
bitmap resize deyil.

Təkrar: node sample/character-archetype-pro/orc/replay.mjs, sonra
python sample/character-archetype-pro/orc/presentation.py.

Sınaq yalnız actual engine-dən render/lay/cel/pose/ZIP/reopen
yoxlamalarını sənədləşdirir. Oyun runtime sınağı ayrıca aparılmalıdır.
Universal 3D deformasiya və bütün mümkün animasiyalarda clipping
yoxluğu barədə iddia yoxdur; mövcud diagonal source-da bəzi
tam çəkilən piksellər aşağı canvas sərhədinə toxunur,
heç bir piksel canvas xaricində nəzərdə tutulmayıb.
