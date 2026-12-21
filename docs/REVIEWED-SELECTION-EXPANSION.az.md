# Yoxlanmış seçimin genişləndirilməsi

Statik rastr qatında əvvəlcədən düzgün olan bir və ya bir neçə sahəni seç. **Layer actions → Suggest material areas → Expand reviewed selection** bölməsində yalnız yoxladığın dəqiq rəng kodlarını daxil et. Rəngləri vergül və ya boşluqla ayır. Önizləmədə firuzəyi cari seçimi, qızılı əlavə olunacaq pikselləri göstərir. Nəticə yaxşıdırsa **Apply selection expansion** düyməsini bas.

Alət yalnız seçilmiş, görünən və təsdiqlənmiş rəngdə pikseldən başlaya bilər. Sağ, sol, yuxarı və aşağı bitişik görünən opaq pikselləri bu rənglər üzrə əlavə edir. Diaqonal toxunuş, şəffaflıq, örtülən piksel və təsdiqlənməmiş rəngdən keçmir. Rənglər material adı deyil: eyni rənglə bitişik çəkilmiş başqa material varsa önizləmədə bunu yoxla. Ayrı qalan hissəni əvvəlcə seçimə əl ilə əlavə etmək olar. Hədd keçiləndə qismən seçim yazılmır. Rəsm dəyişmir, bir Undo əvvəlki seçimi qaytarır.

SDK/MCP: `material_regions.expand_preview` üçün `assetId`, `layerId`, `swatches` (1–16 dəqiq `#rrggbb`) və istəyə görə `maxAddedPixels` (1–4096, standart 512). `exceedsLimit` olarsa `addedPixels: 0` və dəyişməyən seçim önizlənir. `material_regions.expand_select` eyni parametrlərə əlavə olaraq önizləmənin `fingerprint` və `expectedVersion` dəyərlərini tələb edir. Kompakt MCP-də `expectedVersion` `system.invoke` zərfində göndərilir.
