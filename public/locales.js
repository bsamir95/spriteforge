// English UI text is the source key. User content and protocol values stay verbatim.
export const translations = {
  "Production pack preflight": ["Asset paketinin ilkin yoxlanışı", "Предварительная проверка набора ресурсов"],
  "Read-only native frame audit. Review color, alpha, scale, anchor and raster metadata. Visual quality and engine exports still need testing.": ["Yalnız oxunan native kadr auditi. Rəng, alfa, miqyas, dayaq nöqtəsi və rastr metadatasını yoxlayın. Vizual keyfiyyət və oyun mühərriki ixracı ayrıca sınaq tələb edir.", "Проверка исходных кадров без изменений. Цвет, альфа, масштаб, якорь и метаданные растра. Визуальное качество и экспорт в движок требуют отдельной проверки."],
  "Reviewing native frames…": ["Native kadrlar yoxlanılır…", "Проверка исходных кадров…"],
  "Review pack from start": ["Paketi əvvəldən yoxla", "Проверить набор с начала"],
  "Next review page": ["Növbəti yoxlama səhifəsi", "Следующая страница проверки"],
  "{assets} assets · frames {from}–{to} of {total} · {mismatch} frame errors on this page": ["{assets} asset · {total} kadrdan {from}–{to} · Bu səhifədə {mismatch} kadr xətası", "{assets} ресурсов · кадры {from}–{to} из {total} · ошибок кадров: {mismatch}"],
  "Frames {from}–{to} of {total}": ["{total} kadrdan {from}–{to}", "Кадры {from}–{to} из {total}"],
  "No measured warning; visual review still required.": ["Ölçülmüş xəbərdarlıq yoxdur; vizual baxış yenə lazımdır.", "Измеренных предупреждений нет; визуальная проверка обязательна."],
  "Review stopped. Restart to check the current project.": ["Yoxlama dayandı. Cari layihəni yoxlamaq üçün yenidən başladın.", "Проверка остановлена. Начните заново для текущего проекта."],
  "Advisories": ["Tövsiyə", "Рекомендации"],

  "Group preview is read-only. Larger images may dominate the alpha-weighted color fit. Eligible flat raster groups can save separate copies after every native preview; other groups show active sprite pixels and per-asset errors only.": ["Qrup önizləməsi yalnız oxuma üçündür. Böyük şəkillər alpha çəkili rəng uyğunluğuna daha çox təsir edə bilər. Uyğun birqatlı rastr qruplarında bütün native önizləmələrdən sonra ayrı surətlər saxlanıla bilər; digər qruplarda yalnız aktiv sprite-ın pikselləri və hər aktivin fərqləri göstərilir.", "Групповой предпросмотр не изменяет данные. Большие изображения сильнее влияют на взвешенный подбор цветов. Для подходящих однослойных растров после всех предпросмотров можно сохранить отдельные копии; другие группы показывают пиксели активного спрайта и ошибки каждого."],
  "Group copy review changed; preview again.": ["Qrup surətlərinin baxışı dəyişib; yenidən önizləyin.", "План копирования изменился; повторите предпросмотр."],
  "All native previews are ready. Save separate copies only if the shared palette suits every sprite.": ["Bütün native önizləmələr hazırdır. Ortaq palitra hər sprite-a uyğundursa ayrı surətləri saxlayın.", "Все исходные предпросмотры готовы. Сохраните отдельные копии, только если общая палитра подходит каждому спрайту."],
  "Group palette reviewed without saving. This group has no supported flat-raster copy plan.": ["Qrup palitrasına dəyişiklik etmədən baxıldı. Bu qrup üçün dəstəklənən birqatlı rastr surət planı yoxdur.", "Групповая палитра проверена без сохранения. Для этой группы нет поддерживаемого плана однослойных копий."],
  "Save shared palette copies": ["Ortaq palitralı surətləri saxla", "Сохранить копии с общей палитрой"],
  "Separate shared-palette copies saved. One Undo restores the whole group.": ["Ortaq palitralı ayrı surətlər saxlanıldı. Bir Undo bütün qrupu geri qaytarır.", "Отдельные копии с общей палитрой сохранены. Одна отмена восстанавливает всю группу."],
  "No supported group copy plan.": ["Dəstəklənən qrup surət planı yoxdur.", "Нет поддерживаемого плана копирования группы."],

  "Copy selected pixels": ["Seçilən pikselləri köçür", "Копировать выбранные пиксели"],
  "Paste copied pixels": ["Köçürülən pikselləri yapışdır", "Вставить скопированные пиксели"],
  "Choose an aligned static raster layer and select its pixels.": ["Düzülüşü dəyişməyən statik rastr qatı və onun piksellərini seçin.", "Выберите статический растровый слой без преобразований и выделите пиксели."],
  "Selection dimensions changed. Copy again.": ["Seçim ölçüləri dəyişdi. Yenidən köçürün.", "Размер выделения изменился. Скопируйте снова."],
  "Select at least one visible pixel on the active layer.": ["Aktiv qatda ən azı bir görünən piksel seçin.", "Выберите хотя бы один видимый пиксель активного слоя."],
  "Source changed. Copy the selection again.": ["Mənbə dəyişdi. Seçimi yenidən köçürün.", "Источник изменился. Скопируйте выделение снова."],
  "Copied {count} native pixels to the local editor clipboard.": ["{count} native piksel redaktorun lokal buferinə köçürüldü.", "{count} исходных пикселей скопировано в локальный буфер редактора."],
  "Copy selected pixels from another sprite in this project first.": ["Əvvəlcə bu layihədəki başqa sprite-dan seçilən pikselləri köçürün.", "Сначала скопируйте пиксели другого спрайта этого проекта."],
  "Paste requires an aligned unlocked static raster layer, without active selection or protected areas.": ["Yapışdırmaq üçün aktiv seçimi və qorunan sahələri olmayan kilidsiz, düzülüşü dəyişməyən statik rastr qatı lazımdır.", "Для вставки нужен разблокированный статический растровый слой без преобразований, выделения и защищённых областей."],
  "The copied pixels must fit entirely inside the target canvas.": ["Köçürülən piksellər hədəf kətana tam sığmalıdır.", "Скопированные пиксели должны полностью помещаться на целевом холсте."],
  "Local editor clipboard · same project only. Only selected visible source pixels are placed on the active layer. Transparent holes and all other layers stay unchanged. Existing visible pixels are never overwritten.": ["Lokal redaktor buferi · yalnız eyni layihə. Aktiv qata mənbədən seçilmiş görünən piksellər yerləşdirilir. Şəffaf boşluqlar və digər qatlar dəyişmir. Mövcud görünən piksellər əvəzlənmir.", "Локальный буфер редактора · только один проект. В активный слой вставляются выбранные видимые пиксели. Прозрачные промежутки и другие слои сохраняются. Существующие видимые пиксели не перезаписываются."],
  "Left · px": ["Sol · px", "Слева · px"],
  "Top · px": ["Üst · px", "Сверху · px"],
  "Paste": ["Yapışdır", "Вставить"],
  "Target changed. Reopen Paste copied pixels.": ["Hədəf dəyişdi. Yapışdırma dialoqunu yenidən açın.", "Цель изменилась. Откройте диалог вставки снова."],
  "Target dimensions changed. Review again.": ["Hədəf ölçüləri dəyişdi. Yenidən yoxlayın.", "Размер цели изменился. Повторите проверку."],
  "Copied pixels overlap visible pixels on the target layer. Choose an empty area or a new layer.": ["Köçürülən piksellər hədəf qatın görünən pikselləri ilə üst-üstə düşür. Boş sahə və ya yeni qat seçin.", "Скопированные пиксели пересекают видимые пиксели целевого слоя. Выберите пустое место или новый слой."],
  "Copied colors are outside the locked project palette.": ["Köçürülən rənglər kilidli layihə palitrasından kənardadır.", "Скопированные цвета не входят в закреплённую палитру проекта."],
  "Selection is too fragmented for one safe paste. Copy a smaller part.": ["Seçim bir təhlükəsiz yapışdırma üçün həddən çox parçalanıb. Daha kiçik hissəni köçürün.", "Выделение слишком фрагментировано. Скопируйте меньшую часть."],
  "Pasted {count} native pixels. One Undo restores the target layer.": ["{count} native piksel yapışdırıldı. Bir Undo hədəf qatı bərpa edir.", "Вставлено {count} исходных пикселей. Одна отмена восстанавливает целевой слой."],

  "Copy artwork to selected frames": ["Rəsmi seçilmiş kadrlara köçür", "Копировать рисунок в выбранные кадры"],
  "Raster layer": ["Rastr qatı", "Растровый слой"],
  "Frame {index}": ["Kadr {index}", "Кадр {index}"],
  "Replaces the selected cels’ artwork on this layer only. Their timing, events, poses and layer keys stay unchanged. Each copied cel is independent.": ["Yalnız bu qatın seçilmiş kadrlarındakı rəsm əvəzlənir. Vaxt, hadisə, poza və qat açarları dəyişmir. Hər surət müstəqildir.", "Заменяет рисунок выбранных кадров только в этом слое. Время, события, позы и ключи слоя сохраняются. Каждая копия независима."],
  "{count} target frames · one Undo": ["{count} hədəf kadr · bir əməliyyatla geri qaytarılır", "{count} целевых кадров · одна отмена"],
  "Choose an unlocked editable raster layer.": ["Kilidsiz redaktə olunan rastr qatı seçin.", "Выберите разблокированный редактируемый растровый слой."],
  "Choose a source frame outside the target selection.": ["Hədəf seçimindən kənar mənbə kadr seçin.", "Выберите исходный кадр вне целевой выборки."],
  "{count} target frames maximum for one artwork copy": ["Bir əməliyyatda maksimum {count} hədəf kadr", "Не более {count} целевых кадров за одну операцию"],
  "Too many target frames for one atomic artwork copy.": ["Bir əməliyyatda rəsm köçürmək üçün hədəf kadr sayı çoxdur.", "Слишком много целевых кадров для одной операции копирования."],

  "Graph scene source recipe or routing changed. Choose and review a new world scene.": ["Qraf səhnəsinin mənbə resepti və ya marşrutu dəyişib. Yeni dünya səhnəsini seçib yoxlayın.", "Рецепт или маршрут сцены изменился. Выберите и проверьте новую сцену мира."],
  "Saved graph scene preview is stale or edited. Reopen and review the scene before export.": ["Saxlanmış qraf səhnəsinin önbaxışı köhnəlib və ya dəyişdirilib. İxracdan əvvəl səhnəni açıb yoxlayın.", "Предпросмотр сцены устарел или изменен. Откройте и проверьте его перед экспортом."],
  "Projected Terrain World scene": ["Proyeksiyalı Terrain World səhnəsi", "Сцена проекционного мира"],
  "This scene keeps the original elevation, curved water, ramps, bridges and graph routing. It is not a tilemap or free movement scene.": ["Bu səhnə orijinal yüksəklikləri, qıvrım suyu, rampaları, körpüləri və qraf marşrutunu saxlayır. Bu, tilemap və ya sərbəst hərəkət səhnəsi deyil.", "Сохраняются исходные высоты, извилистая вода, склоны, мосты и граф маршрутов. Это не тайлмап и не свободное движение."],
  "Place static decorative props on clear ground anchors. They do not block the route. The runtime uses the existing graph test marker; custom players and animated props are not supported yet.": ["Statik dekorları açıq torpaq dayaqlarına yerləşdirin. Onlar marşrutu bağlamır. İcraçı mövcud qraf sınaq markerindən istifadə edir; xüsusi personaj və animasiyalı dekor hələ dəstəklənmir.", "Размещайте статичный декор на свободных точках земли. Он не блокирует маршруты. Используется тестовый маркер графа; свои персонажи и анимированный декор пока не поддерживаются."],
  "Open tilemap Scene Editor": ["Tilemap səhnə redaktorunu aç", "Открыть редактор сцены тайлмапа"],
  "Saved Terrain World": ["Saxlanmış Terrain World", "Сохраненный ландшафтный мир"],
  "Connected graph anchor": ["Bağlı qraf dayağı", "Связанная точка графа"],
  "Animate water in Godot": ["Godot-da su animasiyası", "Анимировать воду в Godot"],
  "Phaser graph export is static. Turn water motion off before downloading a Phaser scene.": ["Phaser qraf ixracı statikdir. Phaser səhnəsini yükləməzdən əvvəl su animasiyasını söndürün.", "Экспорт графа в Phaser статичен. Отключите анимацию воды перед загрузкой."],
  "Graph scene preview ready. {nodes} connected anchors, {bridges} connected bridges.": ["Qraf səhnəsinin önbaxışı hazırdır. {nodes} bağlı dayaq, {bridges} bağlı körpü.", "Предпросмотр графа готов. Связанных точек: {nodes}, мостов: {bridges}."],
  "Review the graph scene before saving.": ["Saxlamazdan əvvəl qraf səhnəsini yoxlayın.", "Проверьте сцену графа перед сохранением."],
  "Choose a connected Terrain World graph spawn anchor": ["Bağlı Terrain World qraf başlanğıc dayağını seçin", "Выберите связанную начальную точку графа ландшафта"],
  "Save a Terrain World copy first.": ["Əvvəl Terrain World surətini saxlayın.", "Сначала сохраните копию ландшафтного мира."],
  "Open saved world scene": ["Saxlanmış dünya səhnəsini aç", "Открыть сцену сохраненного мира"],
  "Open projected Terrain World scenes": ["Proyeksiyalı Terrain World səhnələrini aç", "Открыть сцены проекционного мира"],
  "Graph scene requires a saved Terrain World source, not a tilemap": ["Qraf səhnəsi tilemap yox, saxlanmış Terrain World mənbəyi tələb edir", "Для сцены графа нужен сохраненный ландшафтный мир, не тайлмап"],
  "Graph scenes use the authored world route only: no custom player, tile collision, path overlay or style override": ["Qraf səhnəsi yalnız müəllifin dünya marşrutundan istifadə edir: xüsusi personaj, tile toqquşması, yol qatı və üslub dəyişməsi yoxdur", "Сцена графа использует только исходный маршрут: без своего персонажа, коллизий тайлов, накладных путей и смены стиля"],
  "Saved Terrain World raster differs from its recipe. Reopen the recipe and save a fresh world copy.": ["Saxlanmış Terrain World rastrı reseptdən fərqlənir. Resepti açıb yeni dünya surətini saxlayın.", "Растр мира отличается от рецепта. Откройте рецепт и сохраните новую копию."],
  "Graph scenes accept static decorative props only; no collision, animation or style override": ["Qraf səhnəsi yalnız statik dekor qəbul edir; toqquşma, animasiya və üslub dəyişməsi yoxdur", "Сцена графа принимает только статичный декор; без коллизий, анимации и смены стиля"],
  "Graph scene prop must stand on a connected level-zero projected anchor": ["Qraf səhnə dekoru bağlı sıfır səviyyəli proyeksiya dayağında olmalıdır", "Декор должен стоять на связанной проекционной точке нулевой высоты"],
  "Graph scene prop has no visible pixels": ["Qraf səhnə dekorunda görünən piksel yoxdur", "У декора графа нет видимых пикселей"],
  "Graph scene prop visible bounds cross the projected world boundary": ["Dekorun görünən hüdudları proyeksiyalı dünya sərhədindən keçir", "Видимые границы декора выходят за пределы проекционного мира"],
  "Graph scene prop may overlap projected elevation; choose clear level-zero ground": ["Dekor proyeksiyalı yüksəkliklə üst-üstə düşə bilər; açıq sıfır səviyyəli yer seçin", "Декор может перекрыть проекцию высоты; выберите свободную землю нулевой высоты"],
  "Animated Terrain World graph scenes currently export to Godot only; turn water motion off for static Phaser": ["Animasiyalı Terrain World qraf səhnələri hələ yalnız Godot-a ixrac edilir; statik Phaser üçün su animasiyasını söndürün", "Анимированные сцены графа пока экспортируются только в Godot; отключите воду для статичного Phaser"],
  "Only mapped artwork is included": ["Yalnız uyğunlaşdırılmış rəsm daxil edilib", "Включены только сопоставленные рисунки"],
  "Source layer order is not copied": ["Mənbə qat sırası köçürülməyib", "Порядок слоев источника не перенесен"],
  "Mapped layer pairs: {count}": ["Uyğunlaşdırılmış qat cütləri: {count}", "Сопоставленные пары слоев: {count}"],
  "Include chosen authored artwork": ["Seçilmiş müəllif rəsmlərini də köçür", "Включить выбранные авторские рисунки"],
  "Only explicitly mapped source artwork and frame placement are copied into new frames. Existing target frames stay unchanged. Match existing rigid raster layers; no new parts are created.": ["Yalnız açıq uyğunlaşdırılmış mənbə rəsmi və kadr mövqeyi yeni kadrlara köçürülür. Mövcud hədəf kadrları dəyişmir. Eyni sərt rastr qatlarını seçin; yeni hissə yaradılmır.", "Только явно сопоставленные рисунки и их положение копируются в новые кадры. Старые кадры сохраняются. Нужны одинаковые жесткие растровые слои; новые части не создаются."],
  "Map matching layer names": ["Eyni adlı qatları uyğunlaşdır", "Сопоставить одноименные слои"],
  "Choose artwork layer": ["Rəsm qatını seçin", "Выберите слой рисунка"],
  "Copy complete source layer order": ["Mənbənin tam qat sırasını köçür", "Копировать полный порядок слоев"],
  "Layer order can be copied only when all source and target layers are mapped.": ["Qat sırası yalnız bütün mənbə və hədəf qatları uyğunlaşdırıldıqda köçürülür.", "Порядок копируется только при сопоставлении всех слоев."],
  "Only selected source artwork is copied; unmapped details and gameplay are not transferred. Review the actual target preview.": ["Yalnız seçilmiş mənbə rəsmləri köçürülür. Digər detallar və oyun mexanikası daşınmır. Hədəf önbaxışını yoxlayın.", "Копируются только выбранные рисунки; другие детали и игровая логика не переносятся. Проверьте предпросмотр."],
  "Selected authored artwork included": ["Seçilmiş müəllif rəsmi daxil edilib", "Выбранный авторский рисунок включен"],
  "Some donor raster details omitted": ["Bəzi mənbə rastr detalları köçürülməyib", "Некоторые растровые детали источника не перенесены"],

  "Check visible boot sole too": ["Görünən çəkmə altını da yoxla", "Проверять также видимую подошву"],
  "Declared boot layer": ["Müəyyən edilmiş çəkmə qatı", "Указанный слой обуви"],
  "Visible sole tolerance · px": ["Görünən altlığın xəta həddi · px", "Допуск видимой подошвы · px"],
  "Measures the lowest visible pixel row of the declared boot layer. Hidden or clipped soles are not comparable; physical contact is not inferred.": ["Seçilmiş çəkmə qatının ən aşağı görünən piksel sırası ölçülür. Örtülən və ya kəsilən altlıq müqayisə edilmir; fiziki təmas avtomatik müəyyən olunmur.", "Измеряется нижний видимый ряд указанного слоя. Скрытая или обрезанная подошва не сравнивается; физический контакт не предполагается."],
  "Choose a boot layer bound to this bone and a valid tolerance.": ["Bu sümüyə bağlanmış çəkmə qatını və düzgün xəta həddini seçin.", "Выберите слой обуви, привязанный к этой кости, и допустимый порог."],
  "Visible sole drift: {drift} px / {tolerance} px at position {position}.": ["Görünən altlıq sürüşməsi: {drift} px / {tolerance} px, mövqe {position}.", "Сдвиг видимой подошвы: {drift} px / {tolerance} px, позиция {position}."],
  "Visible sole not comparable: {unknown} positions have no reliable measurement.": ["Altlıq müqayisə edilmir: {unknown} mövqedə etibarlı ölçü yoxdur.", "Подошва несопоставима: {unknown} позиций без надежного измерения."],
  "Measured sole positions": ["Altlığın ölçülən mövqeləri", "Измеренные положения подошвы"],
  "Visible sole drift above tolerance": ["Altlıq sürüşməsi həddi keçir", "Сдвиг подошвы превышает допуск"],
  "Visible sole not comparable": ["Altlıq müqayisə edilmir", "Подошва несопоставима"],
  "hidden-layer": ["Gizli qat", "Скрытый слой"],
  "non-opaque-or-non-normal-layer": ["Şəffaf və ya fərqli qarışdırma rejimi", "Прозрачный слой или иной режим смешивания"],
  "non-rigid-raster-layer": ["Sərt rastr qatı deyil", "Не жесткий растровый слой"],
  "empty-placed-layer": ["Yerləşdirilmiş qat boşdur", "Размещенный слой пуст"],
  "canvas-edge-layer": ["Kanvas kənarına toxunur", "Касается края холста"],
  "partial-alpha-layer": ["Yarı şəffaf piksel var", "Частичная прозрачность"],
  "empty-bottom-edge": ["Alt piksel sırası boşdur", "Нижний ряд пуст"],
  "sole-occluded": ["Altlıq örtülüb", "Подошва перекрыта"],
  "composite-pixel-mismatch": ["Kompozit piksel uyğun gəlmir", "Пиксель композита не совпадает"],

  "IK target rejected": ["IK hədəfi rədd edildi", "Цель IK отклонена"],
  "Bones": ["Sümüklər", "Кости"],
  "Rotation": ["Fırlanma", "Вращение"],
  "IK chains": ["IK zəncirləri", "Цепи IK"],
  "Add layer pair": ["Qat cütü əlavə et", "Добавить пару слоев"],
  "Choose both layers in each pair.": ["Hər cütdə iki qatı seçin.", "Выберите оба слоя в каждой паре."],
  "Layer pairs must be one-to-one": ["Qat cütləri təkrarlanmamalıdır.", "Пары слоев должны быть однозначными."],
  "Choose target layer": ["Hədəf qatını seçin", "Выберите целевой слой"],
  "Choose source layer": ["Mənbə qatını seçin", "Выберите исходный слой"],
  "Target artwork layer": ["Hədəf rəsm qatı", "Целевой слой рисунка"],
  "Source artwork layer": ["Mənbə rəsm qatı", "Исходный слой рисунка"],
  "Remove pair": ["Cütü çıxart", "Удалить пару"],
  "Target {layer} has painted cels in the selection. Explicitly allow replacing them.": ["Seçimdə {layer} üçün çəkilmiş kadrlar var. Əvəzləməyə açıq icazə verin.", "В выбранных кадрах слой {layer} содержит рисунки. Явно разрешите замену."],

  "Choose specific pose channels": ["Müəyyən poza kanallarını seçin", "Выберите отдельные каналы позы"],
  "Translate X": ["X üzrə sürüşdür", "Перемещение X"],
  "Translate Y": ["Y üzrə sürüşdür", "Перемещение Y"],
  "Legacy rig angles": ["Köhnə rig bucaqları", "Углы прежнего рига"],
  "Existing IK can override selected FK angles. Unselected channels and drawings are preserved.": ["Aktiv IK seçilmiş FK bucaqlarını üstələyə bilər. Digər kanallar və rəsmlər qorunur.", "Активная IK может переопределить углы FK. Остальные каналы и рисунки сохраняются."],
  "Reset selected poses": ["Seçilmiş pozaları sıfırla", "Сбросить выбранные позы"],
  "Reset selected pose keys to the rest pose; drawings, timing and events stay unchanged.": ["Seçilmiş poza açarlarını baza pozaya qaytarın; rəsm, zaman və hadisələr dəyişmir.", "Сбросить выбранные ключи к исходной позе; рисунки, время и события сохраняются."],
  "Select at least one pose channel.": ["Ən azı bir poza kanalı seçin.", "Выберите хотя бы один канал позы."],
  "Some selected rotations are controlled by IK or limits; review the poses.": ["Bəzi seçilmiş bucaqlar IK və ya məhdudiyyətlə idarə olunur; pozaları yoxlayın.", "Некоторые углы управляются IK или ограничениями; проверьте позы."],
  "Swap selected frame artwork": ["Seçilmiş kadrların rəsmini dəyiş", "Заменить рисунки выбранных кадров"],
  "No editable raster layers for this operation.": ["Bu əməliyyat üçün redaktə edilə bilən rastr qatı yoxdur.", "Нет редактируемых растровых слоев."],
  "Only selected frame pixels change. Bone poses, layer order, base art and other frames stay unchanged.": ["Yalnız seçilmiş kadrların pikselləri dəyişir. Sümük pozaları, qat sırası, əsas rəsm və digər kadrlar qorunur.", "Меняются только пиксели выбранных кадров. Позы, порядок слоев, основа и другие кадры сохраняются."],
  "Match the artwork layers to the same rest skeleton and pivot. An incompatible source is rejected.": ["Rəsm qatlarını eyni baza skeleti və pivotla uyğunlaşdırın. Uyğun olmayan mənbə rədd edilir.", "Сопоставьте слои с той же исходной позой и центром. Несовместимый источник отклоняется."],
  "Choose at least one layer replacement.": ["Ən azı bir qat əvəzləməsi seçin.", "Выберите хотя бы одну замену слоя."],
  "Keep current artwork": ["Cari rəsmi saxla", "Сохранить текущий рисунок"],
  "Artwork layer mapping": ["Rəsm qatlarının uyğunlaşdırılması", "Сопоставление слоев рисунка"],

  "Rig canvas action": ["Kanvasda skelet əməliyyatı", "Действие со скелетом на холсте"],
  "Move joint": ["Oynağı köçür", "Переместить сустав"],
  "Rotate FK bone": ["FK sümüyünü fırlat", "Повернуть кость FK"],
  "Drag IK target": ["IK hədəfini sürüklə", "Перетащить цель IK"],
  "Choose an IK chain": ["IK zəncirini seçin", "Выберите цепь IK"],
  "Select a chain and drag its target. Unreachable poses are not saved.": ["Zənciri seçin və hədəfini sürükləyin. Əlçatmaz pozalar saxlanmır.", "Выберите цепь и перетащите цель. Недостижимые позы не сохраняются."],
  "FK rotation is disabled while IK targets are active. Use Drag IK target.": ["Aktiv IK hədəfləri olduqda FK fırlanması bağlıdır. IK hədəfini sürükləyin.", "Поворот FK отключён при активных целях IK. Перетащите цель IK."],
  "Select a bone and drag the rotation handle. Artwork updates on release.": ["Sümüyü seçin və fırlatma tutacağını sürükləyin. Rəsm buraxdıqda yenilənir.", "Выберите кость и перетащите рычаг поворота. Изображение обновится при отпускании."],
  "Local angle: {angle}°": ["Lokal bucaq: {angle}°", "Локальный угол: {angle}°"],
  "Pinned target": ["Bərkidilmiş hədəf", "Закреплённая цель"],
  "Drag the end joint to pin a new target": ["Yeni hədəfi bərkitmək üçün son oynağı sürükləyin", "Перетащите конечный сустав для закрепления новой цели"],
  "Contact error: {error} px": ["Təmas xətası: {error} px", "Ошибка контакта: {error} px"],
  "Unreachable or misaligned IK target; release cancels.": ["IK hədəfinə çatmaq və ya hizalama mümkün deyil; buraxmaqla ləğv olunur.", "Цель IK недостижима или несовмещена; отпускание отменит правку."],
  "Choose target bone": ["Hədəf sümüyü seçin", "Выберите целевую кость"],
  "Not mapped": ["Bağlanmayıb", "Не сопоставлено"],
  "Different rest geometry: check the bone and IK mapping before preview. Only matching anatomy and rest directions are supported.": ["Fərqli baza həndəsəsi: önbaxışdan əvvəl sümük və IK uyğunluğunu yoxlayın. Yalnız uyğun anatomiya və baza istiqamətləri dəstəklənir.", "Разная геометрия: проверьте сопоставление костей и IK. Поддерживаются совпадающие анатомия и направления."],
  "Different rest geometry: check the bone and IK mapping before preview. By default only matching anatomy and rest directions are supported.": ["Fərqli baza həndəsəsi: önbaxışdan əvvəl sümük və IK uyğunluğunu yoxlayın. Standart rejimdə yalnız uyğun anatomiya və baza istiqamətləri dəstəklənir.", "Разная геометрия: проверьте сопоставление костей и IK. По умолчанию поддерживаются совпадающие анатомия и направления."],
  "Allow different rest-link directions (FK only)": ["Fərqli baza sümük istiqamətlərinə icazə ver (yalnız FK)", "Разрешить разные направления костей в исходной позе (только FK)"],
  "FK link basis adapts local movement to new rest directions. It never transfers active IK contacts or donor pixels.": ["FK baza istiqaməti lokal hərəkəti yeni sümük istiqamətlərinə uyğunlaşdırır. Aktiv IK təmasını və donor piksellərini köçürmür.", "Локальный базис FK адаптирует движение к новым направлениям костей. Активные контакты IK и пиксели источника не переносятся."],
  "Bone mapping": ["Sümüklərin uyğunlaşdırılması", "Сопоставление костей"],
  "IK chain mapping": ["IK zəncirlərinin uyğunlaşdırılması", "Сопоставление цепей IK"],
  "Map the chains used by the chosen clips. Unmapped active IK is rejected.": ["Seçilmiş kliplərin istifadə etdiyi zəncirləri uyğunlaşdırın. Bağlanmamış aktiv IK qəbul edilmir.", "Сопоставьте используемые цепи. Активная IK без сопоставления отклоняется."],
  "Root motion scale": ["Kök hərəkətinin miqyası", "Масштаб движения корня"],
  "Map every source bone to a different target bone.": ["Hər mənbə sümüyünü fərqli hədəf sümüyünə bağlayın.", "Сопоставьте каждую исходную кость с отдельной целевой."],
  "Each IK chain must have a different target.": ["Hər IK zəncirinin fərqli hədəfi olmalıdır.", "У каждой цепи IK должна быть отдельная цель."],
  "Root motion scale must be between 0.125 and 8.": ["Kök hərəkətinin miqyası 0,125–8 aralığında olmalıdır.", "Масштаб движения корня должен быть от 0,125 до 8."],
  "IK orientation cannot be preserved": ["IK istiqamətini qorumaq mümkün deyil", "Не удается сохранить ориентацию IK"],
  "IK reach adapted; world contact is not locked": ["IK məsafəsi uyğunlaşdırılıb; dünya koordinatında təmas kilidlənməyib", "Дальность IK адаптирована; контакт в мировых координатах не закреплен"],
  "Retargeted bone motion; check shape and contact on your own artwork.": ["Uyğunlaşdırılmış sümük hərəkəti: öz rəsminizdə forma və təmasları yoxlayın.", "Адаптированное движение: проверьте форму и контакт на своем рисунке."],
  "Retargeted local FK link basis; inspect the target silhouette.": ["Lokal FK baza istiqaməti uyğunlaşdırılıb; hədəfin siluetini yoxlayın.", "Локальный базис FK адаптирован; проверьте силуэт персонажа."],
  "The proposed pack has blank frames; review target drawing and pose before applying": ["Təklif olunan paketdə boş kadrlar var. Tətbiqdən əvvəl hədəf rəsmi və pozanı yoxlayın.", "В наборе есть пустые кадры. Проверьте рисунок и позу перед применением."],
  "frames": ["kadr", "кадр."],
  "No compatible source with missing clips in this project. Open an editable action pack or create a compatible rig first.": ["Bu layihədə əlavə edilə biləcək klipləri olan uyğun mənbə yoxdur. Əvvəl redaktə olunan animasiya paketini açın və ya uyğun skelet qurun.", "В проекте нет совместимого источника с отсутствующими клипами. Откройте редактируемый набор или создайте совместимый скелет."],
  "Prepare skeleton only (no motion clips)": ["Yalnız skeleti hazırla (animasiya klipi olmadan)", "Подготовить только скелет (без клипов движения)"],
  "Prepare skeleton only": ["Yalnız skeleti hazırla", "Подготовить только скелет"],
  "Skeleton-only preparation keeps one neutral frame for manual binding. Motion reuse needs visible artwork on at least one bound layer.": ["Yalnız skelet hazırlığı əl ilə bağlamaq üçün bir neytral kadr saxlayır. Hərəkətin köçürülməsi üçün ən azı bir bağlı qatda görünən rəsm lazımdır.", "Подготовка скелета сохраняет один нейтральный кадр для ручной привязки. Для переноса движения нужен видимый рисунок хотя бы на одном привязанном слое."],
  "Motion reuse requires at least one visible, nonempty bound artwork layer. Separate or map artwork layers, or choose rig-only preparation.": ["Hərəkətin köçürülməsi üçün ən azı bir görünən, boş olmayan bağlı rəsm qatı lazımdır. Rəsm qatlarını ayırın və ya uyğunlaşdırın, yaxud yalnız skelet hazırlığını seçin.", "Для переноса движения нужен хотя бы один видимый непустой привязанный слой рисунка. Разделите или сопоставьте слои либо выберите подготовку только скелета."],
  "Rig-only preparation does not copy motion clips": ["Yalnız skelet hazırlığı animasiya kliplərini köçürmür", "Подготовка только скелета не копирует клипы движения"],
  "Rig-only preparation requires static unrigged artwork with no frame overrides": ["Yalnız skelet hazırlığı üçün skeleti olmayan, kadr düzəlişsiz statik rəsm lazımdır", "Для подготовки только скелета нужен статичный рисунок без скелета и переопределений кадров"],
  "Bind at least one artwork layer to a template bone.": ["Ən azı bir rəsm qatını şablon sümüyünə bağlayın.", "Привяжите хотя бы один слой рисунка к кости шаблона."],
  "New clip cel links are detached to preserve existing frames.": ["Mövcud kadrları qorumaq üçün yeni kliplərin ortaq kadr rəsmi bağlantıları ayrılır.", "Связи рисунков новых кадров разъединены для сохранения существующих кадров."],
  "Distinct native drawings": ["Fərqli orijinal ölçülü rəsmlər", "Различные исходные рисунки"],
  "No visible pose change in this preview": ["Bu önbaxışda görünən poza dəyişikliyi yoxdur", "В этом предпросмотре поза визуально не меняется"],
  "Lock IK contact": ["IK təmas nöqtəsini kilidlə", "Закрепить контакт IK"],
  "Canvas rig edit": ["Kanvasda skelet redaktəsi", "Редактирование скелета на холсте"],
  "Selected bone": ["Seçilmiş sümük", "Выбранная кость"],
  "Select a visible joint": ["Görünən oynağı seçin", "Выберите видимый сустав"],
  "Drag a joint to translate its local offset. Artwork updates on release.": ["Oynağı sürükləyərək lokal mövqeyini dəyişin. Rəsm buraxdıqda yenilənir.", "Перетащите сустав для изменения локального смещения. Изображение обновится при отпускании."],
  "Joint translation is disabled while IK targets are active. Use Edit IK target.": ["Aktiv IK hədəfləri olduqda oynaq sürüşdürülmür. IK hədəfini redaktə edin.", "Перемещение сустава отключено при активных целях IK. Используйте изменение цели IK."],
  "Rig edit cancelled because the project or frame changed.": ["Layihə və ya kadr dəyişdiyi üçün skelet redaktəsi ləğv edildi.", "Редактирование скелета отменено: проект или кадр изменился."],
  "Edit selected bone pose": ["Seçilmiş sümüyün pozasını redaktə et", "Изменить позу выбранной кости"],
  "Append motion pack": ["Animasiya paketi əlavə et", "Добавить набор движений"],
  "Remove affected events when donor artwork is incomplete (pose only)": ["Mənbə rəsmi natamamdırsa, təsirlənən hadisələri sil (yalnız poza)", "Удалить затронутые события при неполных рисунках источника (только поза)"],
  "Affected events removed: {count}": ["Silinən təsirlənmiş hadisələr: {count}", "Затронутые события удалены: {count}"],
  "Affected events require review: {count}": ["Təsirlənmiş hadisələr yoxlama tələb edir: {count}", "Затронутые события требуют проверки: {count}"],
  "Cannot copy affected events with missing artwork. Map complete artwork or choose event removal, then preview again.": ["Rəsmlər natamam olduqda təsirlənmiş hadisələr köçürülə bilməz. Rəsmləri tam xəritələyin və ya hadisələrin silinməsini seçib yenidən önbaxış edin.", "Нельзя копировать затронутые события при неполных рисунках. Сопоставьте все рисунки или выберите удаление событий, затем повторите предпросмотр."],
  "Append selected clips": ["Seçilmiş klipləri əlavə et", "Добавить выбранные клипы"],
  "Choose or create a neutral frame without active IK targets first.": ["Əvvəl aktiv IK hədəfləri olmayan neytral kadr seçin və ya yaradın.", "Сначала выберите или создайте нейтральный кадр без активных целей IK."],
  "Append selected skeletal clips to your own layered character. Existing clips and artwork stay unchanged.": ["Seçilmiş skelet kliplərini öz qatlı personajınıza əlavə edin. Mövcud kliplər və rəsmlər dəyişmir.", "Добавьте выбранные скелетные клипы к своему многослойному персонажу. Существующие клипы и рисунки сохраняются."],
  "Neutral artwork frame": ["Neytral rəsm kadrı", "Нейтральный кадр рисунка"],
  "Source cel drawings, equipment and other per-frame effects are not copied. Review the actual target preview before adding the motion.": ["Mənbədəki kadr rəsmləri, avadanlıq və digər kadr effektləri köçürülmür. Hərəkəti əlavə etməzdən əvvəl öz personajınızın önbaxışını yoxlayın.", "Рисунки кадров, экипировка и эффекты источника не копируются. Проверьте предпросмотр персонажа перед добавлением движения."],
  "Available missing clips": ["Əlavə oluna bilən kliplər", "Доступные отсутствующие клипы"],
  "Clips in preview": ["Önbaxışdakı kliplər", "Клипы предпросмотра"],
  "Motion pack preview on destination artwork": ["Hədəf rəsmində animasiya paketi önbaxışı", "Предпросмотр набора движений на целевом рисунке"],
  "Pose only: source raster details omitted": ["Yalnız poza: mənbənin rastr detalları köçürülmür", "Только поза: растровые детали источника не копируются"],
  "Review blank or edge-touching frames": ["Boş və ya kənara toxunan kadrları yoxlayın", "Проверьте пустые кадры или касание края"],
  "Creates a separate asset with your artwork and the selected template poses. No donor pixels are imported.": ["Rəsminiz və seçilmiş şablon pozaları ilə ayrıca obyekt yaradır. Mənbə rəsminin pikselləri köçürülmür.", "Создаёт отдельный ресурс с вашим рисунком и выбранными позами шаблона. Пиксели источника не импортируются."],
  "A single flat image cannot articulate independently. Separate body parts into editable layers before binding them.": ["Tək yastı rəsm hissələr üzrə müstəqil hərəkət edə bilməz. Bağlamadan əvvəl bədən hissələrini redaktə olunan qatlara ayırın.", "Единое плоское изображение не может двигаться по частям. Перед привязкой разделите части тела на редактируемые слои."],
  "Select at least one motion clip.": ["Ən azı bir animasiya klipi seçin.", "Выберите хотя бы один клип движения."],
  "Bind your artwork layers": ["Rəsm qatlarınızı skeletə bağlayın", "Привяжите слои рисунка к скелету"],
  "Automatic name match / unbound": ["Ad uyğunluğu / bağlantısız", "Автосовпадение имени / без привязки"],
  "Motion clips to reuse": ["Təkrar istifadə ediləcək animasiya klipləri", "Клипы для повторного использования"],
  "Explicitly selected bindings": ["Açıq seçilmiş bağlantılar", "Явно выбранные привязки"],
  "Automatic name matches": ["Avtomatik ad uyğunluğu", "Автосовпадения имён"],
  "Choose one artwork layer for each template slot": ["Hər şablon hissəsi üçün bir rəsm qatı seçin.", "Выберите один слой рисунка для каждого слота шаблона."],
  "Declared phases (optional)": ["Müəyyən edilmiş fazalar (istəyə bağlı)", "Заданные фазы (необязательно)"],
  "Use one phase label per frame of the full loop. Leave empty if the phases are unknown.": ["Tam dövrənin hər kadrı üçün bir faza adı yazın. Fazalar məlum deyilsə, boş saxlayın.", "Укажите одну метку фазы для каждого кадра полного цикла. Оставьте пустым, если фазы неизвестны."],
  "Phase comparison needs one phase per frame of a complete looping clip": ["Faza müqayisəsi üçün tam dövri klipin hər kadrına bir faza lazımdır.", "Для сравнения фаз нужна одна фаза на каждый кадр полного цикла."],
  "Declared phase comparison": ["Müəyyən edilmiş fazaların müqayisəsi", "Сравнение заданных фаз"],
  "Independent comparable transitions": ["Müqayisə edilə bilən müstəqil keçidlər", "Независимые сопоставимые переходы"],
  "Measured": ["Ölçüldü", "Измерено"],
  "Unmeasurable parts": ["Ölçülməyən hissələr", "Неизмеримые части"],
  "Declared skeletal and pixel measurements": ["Müəyyən edilmiş skelet və piksel ölçüləri", "Заданные измерения скелета и пикселей"],
  "Declared pixel parts only": ["Yalnız müəyyən edilmiş piksel hissələri", "Только заданные пиксельные части"],
  "Playback position": ["Oynatma sırasındakı mövqe", "Позиция воспроизведения"],
  "Bone length change": ["Sümük uzunluğunun dəyişməsi", "Изменение длины кости"],
  "Part separation": ["Hissələr arasındakı məsafə", "Разрыв между частями"],
  "IK target distance": ["IK hədəfinə məsafə", "Расстояние до цели IK"],
  "empty-source": ["Boş mənbə", "Пустой источник"],
  "placed-empty": ["Kadrda yerləşdirilmiş piksel yoxdur", "Нет размещённых пикселей"],
  "below-minimum": ["Minimumdan aşağı", "Ниже минимума"],
  "joint-detached-candidate": ["Oynaqdan uzaqlaşma namizədi", "Возможный отрыв от сустава"],
  "Skeletal and pixel anatomy": ["Skelet və piksel anatomiyası", "Скелет и пиксельная анатомия"],
  "Frame sequence": ["Kadr ardıcıllığı", "Последовательность кадров"],
  "Raw timeline frames": ["Xam zaman xətti kadrları", "Кадры временной шкалы"],
  "Source frame order": ["Mənbə kadrlarının sırası", "Порядок исходных кадров"],
  "Partial clip window": ["Animasiya klipinin bir hissəsi", "Часть клипа"],
  "Anatomy review uses declared rig bindings and native pixels. No automatic species or body-part recognition.": ["Anatomiya yoxlaması müəyyən edilmiş skelet bağlantılarına və orijinal piksellərə əsaslanır. Növ və bədən hissələri avtomatik tanınmır.", "Проверка анатомии использует заданные привязки рига и исходные пиксели. Автораспознавания вида и частей тела нет."],
  "Existing bone bindings are used by default. Unbound or occluded parts may be unmeasurable.": ["Mövcud sümük bağlantıları istifadə edilir. Bağlanmamış və ya örtülmüş hissələr ölçülməyə bilər.", "Используются существующие привязки костей. Непривязанные или закрытые части могут не измеряться."],
  "No authored skeleton. Choose known body-part layers for pixel-only evidence; joint geometry cannot be measured.": ["Müəyyən edilmiş skelet yoxdur. Yalnız piksel analizi üçün məlum bədən qatlarını seçin; oynaq həndəsəsi ölçülmür.", "Нет заданного скелета. Выберите известные слои частей тела; геометрия суставов не измеряется."],
  "Select at least one known body-part layer.": ["Ən azı bir məlum bədən hissəsi qatını seçin.", "Выберите хотя бы один известный слой части тела."],
  "Repeated clip occurrences require anatomy review or a window with distinct frames.": ["Təkrarlanan klip kadrları üçün anatomiya yoxlamasını və ya təkrarsız kadr aralığını seçin.", "Для повторов кадров выберите проверку анатомии или диапазон без повторов."],
  "Anatomy frames checked": ["Anatomiyası yoxlanmış kadrlar", "Кадры с проверенной анатомией"],
  "Grid phase and complete cell dimensions are invalid": ["Şəbəkə fazası və bütöv xana ölçüləri yanlışdır.", "Некорректная фаза сетки или размеры полных ячеек."],
  "Terrain requires one raster with at least two complete aligned cells per side": ["Terrain üçün hər tərəfdə ən azı iki bütöv, şəbəkəyə uyğun xanası olan bir rastr lazımdır.", "Для ландшафта нужен один растр с минимум двумя полными выровненными ячейками на каждой стороне."],
  "Palette review requires at least three ordered frames and a unique approved palette": ["Palitra yoxlaması üçün ən azı üç ardıcıl kadr və təkrarsız təsdiqlənmiş palitra lazımdır.", "Для проверки палитры нужны минимум три последовательных кадра и уникальные утверждённые цвета."],
  "Choose at most 8 frames, 512 pixels per side, and 1 megapixel total": ["Ən çox 8 kadr, hər tərəf 512 piksel və ümumilikdə 1 meqapiksel seçin.", "Выберите не более 8 кадров, до 512 пикселей на сторону и 1 мегапиксель суммарно."],
  "Python worker returned an invalid review report": ["Python etibarsız yoxlama hesabatı qaytardı.", "Python вернул недействительный отчёт проверки."],
  "Nonuniform cells": ["Eynicinsli olmayan xanalar", "Неоднородные ячейки"],
  "Unresolved cells": ["Müəyyənləşməmiş xanalar", "Неразрешённые ячейки"],
  "Review locations and counts": ["Yoxlama koordinatları və sayları", "Координаты и количества"],
  "transient-addition": ["Keçici əlavə", "Временное добавление"],
  "transient-removal": ["Keçici silinmə", "Временное удаление"],
  "transient-partial-alpha": ["Keçici yarı-şəffaflıq", "Временная полупрозрачность"],
  "Loop boundary change": ["Dövrə sərhədinin dəyişməsi", "Изменение на стыке цикла"],
  "Interior median": ["Daxili keçid medianı", "Медиана внутренних переходов"],
  "Exact repeats": ["Dəqiq təkrarlar", "Точные повторы"],
  "Similar texture patterns": ["Oxşar tekstura naxışları", "Похожие текстурные узоры"],
  "Analysis source": ["Analiz mənbəyi", "Источник анализа"],
  "Full composite": ["Bütün qatların yekun görünüşü", "Полная композиция"],
  "An isolated layer includes its mask and native frame placement, ignoring visibility and layer opacity.": ["Ayrıca qatın maskası və kadrdakı mövqeyi saxlanılır; görünürlük və qatın şəffaflığı nəzərə alınmır.", "Отдельный слой учитывает маску и положение в кадре, без учёта видимости и непрозрачности слоя."],
  "Choose an existing analysis layer": ["Mövcud analiz qatını seçin", "Выберите существующий слой для анализа"],
  "Analysis mode": ["Analiz rejimi", "Режим анализа"],
  "Contour overview": ["Kontur icmalı", "Обзор контура"],
  "Shared pixel lattice": ["Ortaq piksel şəbəkəsi", "Общая пиксельная сетка"],
  "Palette stability": ["Palitra sabitliyi", "Стабильность палитры"],
  "Motion review": ["Hərəkət yoxlaması", "Проверка движения"],
  "Terrain raster review": ["Terrain rastr yoxlaması", "Проверка растра ландшафта"],
  "Enter a reviewed grid scale and phase; this does not infer the original grid.": ["Yoxladığınız şəbəkənin miqyası və fazasını daxil edin; orijinal şəbəkə avtomatik müəyyənləşdirilmir.", "Укажите проверенный масштаб и фазу; исходная сетка не определяется автоматически."],
  "Reviewed scale": ["Yoxlanmış miqyas", "Проверенный масштаб"],
  "Grid phase X": ["Şəbəkə fazası X", "Фаза сетки X"],
  "Grid phase Y": ["Şəbəkə fazası Y", "Фаза сетки Y"],
  "Review three or more ordered frames against an approved RGB palette.": ["Ən azı üç ardıcıl kadrı təsdiqlənmiş RGB palitrası ilə müqayisə edin.", "Сравните три или более последовательных кадров с утверждённой палитрой RGB."],
  "Approved RGB palette": ["Təsdiqlənmiş RGB palitrası", "Утверждённая палитра RGB"],
  "Treat as complete looping clip": ["Tam dövri animasiya kimi yoxla", "Считать полным циклом"],
  "Small transient changes and loop jumps are review candidates, not confirmed defects.": ["Kiçik keçici dəyişikliklər və dövrə sıçrayışları yoxlama namizədidir, təsdiqlənmiş xəta deyil.", "Малые временные изменения и скачки цикла — кандидаты для проверки, а не подтверждённые дефекты."],
  "Require binary alpha": ["İkili alpha tələb et", "Требовать бинарную альфу"],
  "Maximum candidate size (px)": ["Namizədin maksimum ölçüsü (px)", "Максимальный размер кандидата (px)"],
  "Select a complete, aligned terrain map raster (not an atlas). Only one frame is analyzed.": ["Bütöv, şəbəkəyə uyğun xəritə rastrı seçin (atlas deyil). Yalnız bir kadr analiz edilir.", "Выберите полный выровненный растр карты (не атлас). Анализируется один кадр."],
  "Choose existing frames.": ["Mövcud kadrları seçin.", "Выберите существующие кадры."],
  "Enter valid RGB colors and at least three frames.": ["Düzgün RGB rəngləri və ən azı üç kadr daxil edin.", "Укажите корректные цвета RGB и не менее трёх кадров."],
  "Grid compatibility": ["Şəbəkə uyğunluğu", "Совместимость сетки"],
  "exact-compatible": ["Dəqiq uyğun", "Точное совпадение"],
  "repair-review": ["Düzəlişə baxış", "Проверка исправления"],
  "abstain": ["Nəticə yetərsizdir", "Недостаточно данных"],
  "Out-of-palette pixels": ["Palitradan kənar piksellər", "Пиксели вне палитры"],
  "Review candidates": ["Yoxlama namizədləri", "Кандидаты проверки"],
  "Loop boundary outlier": ["Dövrə sərhədində sıçrayış", "Аномалия стыка цикла"],
  "Grid edge candidates": ["Şəbəkə kənarı namizədləri", "Кандидаты на стыках сетки"],
  "Opaque cells": ["Tam qeyri-şəffaf xanalar", "Непрозрачные ячейки"],
  "Python analysis (optional)": ["Python analizi (istəyə bağlı)", "Анализ Python (необязательно)"],
  "Python analysis is unavailable. See the optional installation guide.": ["Python analizi əlçatan deyil. İstəyə bağlı quraşdırma təlimatına baxın.", "Анализ Python недоступен. См. руководство по установке."],
  "Select an asset first.": ["Əvvəlcə asset seçin.", "Сначала выберите ресурс."],
  "Local contour and frame analysis. Source pixels are not changed.": ["Lokal kontur və kadr analizi. Mənbə pikselləri dəyişdirilmir.", "Локальный анализ контура и кадров. Исходные пиксели не изменяются."],
  "Frame": ["Kadr", "Кадр"],
  "Starting frame": ["Başlanğıc kadrı", "Начальный кадр"],
  "Frames to inspect": ["Yoxlanacaq kadrlar", "Кадры для проверки"],
  "Alpha threshold": ["Alpha həddi", "Порог альфа-канала"],
  "Frame differences can be intentional. Human visual review is required.": ["Kadr fərqləri məqsədli ola bilər. İnsan tərəfindən vizual baxış tələb olunur.", "Различия кадров могут быть намеренными. Требуется визуальная проверка."],
  "Analyze frames": ["Kadrları analiz et", "Анализ кадров"],
  "Analyzing…": ["Analiz edilir…", "Анализ…"],
  "Components": ["Bitişik komponentlər", "Связные компоненты"],
  "Enclosed holes": ["Qapalı boşluqlar", "Замкнутые отверстия"],
  "Colors": ["Rənglər", "Цвета"],
  "Baseline Y": ["Dayaq xətti Y", "Базовая линия Y"],
  "Frame comparison": ["Kadr müqayisəsi", "Сравнение кадров"],
  "Silhouette overlap": ["Siluet örtüşməsi", "Перекрытие силуэта"],
  "Baseline change": ["Dayaq xəttinin dəyişməsi", "Смещение базовой линии"],
  "Centroid change": ["Mərkəzin dəyişməsi", "Смещение центра"],
  "Detailed measurements": ["Ətraflı ölçülər", "Подробные измерения"],
  "Locked": ["Kilidli", "Заблокирована"],
  "Unlocked": ["Kilidsiz", "Не заблокирована"],
  "Inspect project style fit": ["Layihə üslubuna uyğunluğu yoxla", "Проверить соответствие стилю проекта"],
  "Declared source perspective (optional)": ["Mənbənin müşahidə edilmiş perspektivi (istəyə bağlı)", "Заявленная перспектива источника (необязательно)"],
  "Declared source lighting (optional)": ["Mənbənin müşahidə edilmiş işığı (istəyə bağlı)", "Заявленное освещение источника (необязательно)"],
  "Unknown (not observed)": ["Naməlum (müşahidə edilməyib)", "Неизвестно (не наблюдалось)"],
  "No scale comparison": ["Miqyas müqayisəsi yoxdur", "Без сравнения масштаба"],
  "Compare scale against asset": ["Miqyası obyektlə müqayisə et", "Сравнить масштаб с ресурсом"],
  "Comparison frame index": ["Müqayisə kadrının indeksi", "Индекс кадра сравнения"],
  "Source artwork at native scale": ["Mənbə rəsmi orijinal miqyasda", "Исходное изображение в исходном масштабе"],
  "Comparison artwork at native scale": ["Müqayisə rəsmi orijinal miqyasda", "Изображение сравнения в исходном масштабе"],
  "Review project style fit": ["Üslub uyğunluğunu ölç", "Оценить соответствие стилю проекта"],
  "Human visual review required": ["İnsan tərəfindən vizual baxış tələb olunur", "Требуется визуальная проверка человеком"],
  "Native raster evidence": ["Orijinal rastr göstəriciləri", "Показатели исходного растра"],
  "Canvas size": ["Kətan ölçüsü", "Размер холста"],
  "Visible bounds": ["Görünən sərhədlər", "Видимые границы"],
  "Transparent pixels": ["Şəffaf piksellər", "Прозрачные пиксели"],
  "Distinct visible RGB colors": ["Unikal görünən RGB rəngləri", "Уникальные видимые цвета RGB"],
  "Project palette evidence": ["Layihə palitrasının göstəriciləri", "Показатели палитры проекта"],
  "Palette membership": ["Palitraya uyğunluq", "Соответствие палитре"],
  "Visible pixels outside palette": ["Palitradan kənar görünən piksellər", "Видимые пиксели вне палитры"],
  "Visible colors outside palette": ["Palitradan kənar görünən rənglər", "Видимые цвета вне палитры"],
  "Mean / P95 / max OKLab distance": ["Orta / P95 / maksimum OKLab məsafəsi", "Среднее / P95 / максимальное расстояние OKLab"],
  "Not measured": ["Ölçülməyib", "Не измерено"],
  "Scale evidence": ["Miqyas göstəriciləri", "Показатели масштаба"],
  "Project tile / pixel / world scale": ["Layihə plitə / piksel / dünya miqyası", "Масштаб плитки / пикселя / мира проекта"],
  "Visible bounds in tile cells": ["Plitə xanaları ilə görünən ölçü", "Видимые границы в ячейках тайлов"],
  "Comparison visible bounds": ["Müqayisənin görünən ölçüsü", "Видимые границы сравнения"],
  "Width / height ratio to comparison": ["Müqayisəyə nisbətən en / hündürlük", "Отношение ширины / высоты к сравнению"],
  "Exact grid evidence": ["Dəqiq piksel şəbəkəsi göstəriciləri", "Показатели точной пиксельной сетки"],
  "Exact grid candidates": ["Dəqiq şəbəkə namizədləri", "Кандидаты точной сетки"],
  "None established": ["Təsdiqlənən yoxdur", "Не установлено"],
  "Grid review status": ["Şəbəkənin yoxlama vəziyyəti", "Статус проверки сетки"],
  "Ambiguous grid factors": ["Qeyri-müəyyən şəbəkə əmsalları", "Неоднозначные коэффициенты сетки"],
  "Possible integer grid": ["Mümkün tam ədəd şəbəkəsi", "Возможная целочисленная сетка"],
  "No exact grid established": ["Dəqiq şəbəkə müəyyən edilmədi", "Точная сетка не установлена"],
  "Recorded style metadata only": ["Yalnız saxlanmış üslub metadatası", "Только записанные метаданные стиля"],
  "Recorded perspective": ["Saxlanmış perspektiv", "Записанная перспектива"],
  "Recorded tile / pixel / world scale": ["Saxlanmış plitə / piksel / dünya miqyası", "Записанный масштаб плитки / пикселя / мира"],
  "Explicit declarations only": ["Yalnız açıq istifadəçi bəyanları", "Только явные заявления пользователя"],
  "Project perspective": ["Layihə perspektivi", "Перспектива проекта"],
  "Declared source perspective": ["Mənbə üçün bəyan edilmiş perspektiv", "Заявленная перспектива источника"],
  "Perspective label comparison": ["Perspektiv etiketlərinin müqayisəsi", "Сравнение обозначений перспективы"],
  "Project lighting": ["Layihənin işığı", "Освещение проекта"],
  "Declared source lighting": ["Mənbə üçün bəyan edilmiş işıq", "Заявленное освещение источника"],
  "Lighting label comparison": ["İşıq etiketlərinin müqayisəsi", "Сравнение обозначений освещения"],
  "Matches target label": ["Hədəf etiketi ilə eynidir", "Совпадает с обозначением цели"],
  "Differs from target label": ["Hədəf etiketindən fərqlənir", "Отличается от обозначения цели"],
  "Perspective and lighting are unknown until you declare them. A declared match is not visual verification.": ["Perspektiv və işıqlandırma istifadəçi bəyan edənə qədər naməlumdur. Etiket uyğunluğu vizual təsdiq deyil.", "Перспектива и освещение неизвестны до вашего заявления. Совпадение обозначений не является визуальной проверкой."],
  "Review the current declarations and project data.": ["Cari bəyanları və layihə məlumatlarını yoxla.", "Проверьте текущие заявления и данные проекта."],
  "Source changed; reopen style fit inspection.": ["Mənbə dəyişib; üslub yoxlamasını yenidən aç.", "Источник изменился; откройте проверку стиля заново."],
  "Read-only style evidence. No changes saved.": ["Yalnız oxunan üslub göstəriciləri. Dəyişiklik saxlanmayıb.", "Показатели стиля только для чтения. Изменения не сохранены."],
  "Measured bounds and palette do not establish artistic quality, actual perspective, or lighting.": ["Ölçülmüş sərhədlər və palitra bədii keyfiyyəti, faktiki perspektivi və işığı təsdiq etmir.", "Измеренные границы и палитра не доказывают художественное качество, реальную перспективу или освещение."],
  "Too many distinct RGB colors for perceptual distance. Exact membership is still measured.": ["Perseptual məsafə üçün unikal RGB rəngləri həddən çoxdur. Dəqiq palitra uyğunluğu yenə ölçülür.", "Слишком много уникальных цветов RGB для расчёта перцептивного расстояния. Точное соответствие палитре измерено."],
  "No visible artwork": ["Görünən rəsm yoxdur", "Нет видимого изображения"],
  "Partial alpha is present; inspect edges.": ["Yarı şəffaflıq var; kənarları yoxla.", "Обнаружена полупрозрачность; проверьте края."],
  "Some visible colors are outside the locked palette.": ["Bəzi görünən rənglər kilidli palitradan kənardır.", "Некоторые видимые цвета вне заблокированной палитры."],
  "Some visible colors are outside the project palette.": ["Bəzi görünən rənglər layihə palitrasından kənardır.", "Некоторые видимые цвета вне палитры проекта."],
  "Perceptual palette distance was not measured.": ["Perseptual palitra məsafəsi ölçülməyib.", "Перцептивное расстояние до палитры не измерено."],
  "Recorded pixel scale differs from project metadata.": ["Saxlanmış piksel miqyası layihə metadatasından fərqlənir.", "Записанный масштаб пикселей отличается от метаданных проекта."],
  "Recorded tile size differs from project metadata.": ["Saxlanmış plitə ölçüsü layihə metadatasından fərqlənir.", "Записанный размер плитки отличается от метаданных проекта."],
  "Recorded world scale differs from project metadata.": ["Saxlanmış dünya miqyası layihə metadatasından fərqlənir.", "Записанный масштаб мира отличается от метаданных проекта."],
  "Source perspective is not observed.": ["Mənbənin perspektivi müşahidə edilməyib.", "Перспектива источника не наблюдалась."],
  "Declared perspective differs from project.": ["Bəyan edilmiş perspektiv layihədən fərqlənir.", "Заявленная перспектива отличается от проекта."],
  "Source lighting is not observed.": ["Mənbənin işıqlandırması müşahidə edilməyib.", "Освещение источника не наблюдалось."],
  "Declared lighting differs from project.": ["Bəyan edilmiş işıqlandırma layihədən fərqlənir.", "Заявленное освещение отличается от проекта."],
  "Several exact grid factors fit; no automatic resize.": ["Bir neçə dəqiq şəbəkə əmsalı uyğundur; avtomatik ölçü dəyişməsi yoxdur.", "Подходят несколько точных коэффициентов сетки; автоматического изменения размера нет."],
  "A possible integer upscale was detected.": ["Mümkün tam ədəd böyütməsi aşkarlandı.", "Обнаружено возможное целочисленное увеличение."],
  "Comparison bounds are unavailable.": ["Müqayisənin görünən sərhədləri mövcud deyil.", "Границы сравнения недоступны."],
  "Fit geometry to selected face sizes": ["Həndəsəni seçilmiş səthlərin ölçülərinə uyğunlaşdır", "Подогнать геометрию по размерам выбранных граней"],
  "Enter valid native source rectangles before fitting.": ["Uyğunlaşdırmadan əvvəl düzgün yerli mənbə düzbucaqlıları daxil et.", "Перед подгонкой задайте корректные исходные прямоугольники."],
  "Fit requires front and right source rectangles of equal height.": ["Uyğunlaşdırma üçün ön və sağ mənbə düzbucaqlılarının hündürlüyü bərabər olmalıdır.", "Для подгонки высоты переднего и правого прямоугольников должны совпадать."],
  "Fit requires top width between half and twice front width.": ["Üst səthin eni ön səthin eninin yarısı ilə iki qatı arasında olmalıdır.", "Ширина верхней грани должна быть от половины до удвоенной ширины передней."],
  "The selected faces cannot fit a 256 pixel canvas without resizing.": ["Seçilmiş səthlər ölçü dəyişmədən 256 piksellik kətana yerləşmir.", "Выбранные грани не поместятся на холсте 256 пикселей без изменения размеров."],
  "Geometry fitted from rectangle sizes only. Adjust the slopes if needed, then preview and review.": ["Həndəsə yalnız düzbucaqlı ölçülərinə əsasən uyğunlaşdırılıb. Lazım gəlsə bucaqları dəyiş, önbaxışı yoxla.", "Геометрия рассчитана только по размерам прямоугольников. При необходимости скорректируйте наклон, затем просмотрите и проверьте результат."],
  "Assemble three visible faces": ["Üç görünən səthi birləşdir", "Соединить три видимые грани"],
  "Front face": ["Ön səth", "Передняя грань"],
  "Right face": ["Sağ səth", "Правая грань"],
  "Top face": ["Üst səth", "Верхняя грань"],
  "Face source sprite": ["Səthin mənbə spraytı", "Спрайт — источник грани"],
  "Face source layer": ["Səthin mənbə layı", "Слой — источник грани"],
  "Canvas width": ["Kətanın eni", "Ширина холста"],
  "Canvas height": ["Kətanın hündürlüyü", "Высота холста"],
  "Shared corner X": ["Ortaq künc X", "Общий угол X"],
  "Shared corner Y": ["Ortaq künc Y", "Общий угол Y"],
  "Left endpoint X": ["Sol son nöqtə X", "Левая крайняя точка X"],
  "Left endpoint Y": ["Sol son nöqtə Y", "Левая крайняя точка Y"],
  "Right endpoint X": ["Sağ son nöqtə X", "Правая крайняя точка X"],
  "Right endpoint Y": ["Sağ son nöqtə Y", "Правая крайняя точка Y"],
  "Common upright height": ["Şaquli səthlərin ortaq hündürlüyü", "Общая высота вертикальных граней"],
  "New asset name": ["Yeni obyektin adı", "Имя нового объекта"],
  "Assembled prop": ["Birləşdirilmiş obyekt", "Собранный объект"],
  "I reviewed all three faces and spatial metadata": ["Hər üç səthi və məkan metadatasını yoxladım", "Я проверил все три грани и пространственные метаданные"],
  "I confirm these are three visible flat faces": ["Bunların üç görünən düz səth olduğunu təsdiqləyirəm", "Подтверждаю, что это три видимые плоские грани"],
  "Three-face sources changed. Reopen the assembly panel.": ["Mənbələr dəyişib. Birləşdirmə panelini yenidən aç.", "Источники изменились. Откройте панель сборки заново."],
  "Preview three-face assembly": ["Üç səthin birləşməsinə önbaxış", "Предпросмотр сборки трёх граней"],
  "Enter a name and valid native pixel coordinates.": ["Ad və düzgün yerli piksel koordinatları daxil et.", "Введите имя и корректные исходные пиксельные координаты."],
  "Assembled visible faces": ["Birləşdirilmiş görünən səthlər", "Собранные видимые грани"],
  "{face}: {source} source · {target} projected · {lost} dropped · {rare} rare pixels lost": ["{face}: {source} mənbə pikseli · {target} proyeksiya pikseli · {lost} itki · nadir rəngli piksel itkisi: {rare}", "{face}: {source} исходных пикселей · {target} спроецировано · {lost} отброшено · {rare} потерянных пикселей редкого цвета"],
  "New asset: review pivot, anchors and collision manually before game export.": ["Yeni obyekti oyuna ixrac etməzdən əvvəl dönmə nöqtəsini, bağlanma nöqtələrini və toqquşmanı əl ilə yoxla.", "До игрового экспорта проверьте точку вращения, точки привязки и коллизию нового объекта вручную."],
  "Save assembled editable asset": ["Birləşdirilmiş obyekti redaktə edilə bilən fayl kimi saxla", "Сохранить собранный редактируемый объект"],
  "Use absolute output coordinates. The left and right endpoints sit at or above the shared corner; both upright faces must match their selected widths and common height.": ["Çıxış kətanının mütləq koordinatlarından istifadə et. Sol və sağ son nöqtələr ortaq künclə eyni hündürlükdə və ya ondan yuxarıda olmalıdır. Şaquli səthlər seçilmiş enlərə və ortaq hündürlüyə uyğun gəlməlidir.", "Координаты абсолютные. Левая и правая крайние точки находятся на уровне общего угла или выше. Вертикальные грани должны соответствовать выбранной ширине и общей высоте."],
  "Choose fully opaque, isolated rectangles for the front, right and top. SpriteForge joins existing pixels without inferring hidden geometry or changing lighting.": ["Ön, sağ və üst səthlər üçün tam qeyri-şəffaf, başqa layla örtülməyən düzbucaqlılar seç. SpriteForge mövcud pikselləri birləşdirir; gizli hissə yaratmır və işığı dəyişmir.", "Выберите непрозрачные изолированные прямоугольники для передней, правой и верхней граней. SpriteForge соединяет существующие пиксели, не достраивая скрытые части и не меняя освещение."],
  "Choose an unapproved standalone native raster face with normal blending and no linked geometry": ["Təsdiqlənməmiş, normal qarışdırma rejimli, bağlı həndəsəsi olmayan müstəqil rastr səthi seç", "Выберите неутверждённую отдельную растровую грань с обычным смешиванием и без связанной геометрии"],
  "Source faces must share the project pixel scale, world scale and perspective": ["Mənbə səthlərinin piksel və dünya miqyası, eləcə də perspektivi layihə ilə eyni olmalıdır", "Исходные грани должны иметь общие с проектом масштаб пикселей, мировой масштаб и перспективу"],
  "Source face leaves its native canvas": ["Mənbə səthi öz kətanının hüdudlarından çıxır", "Исходная грань выходит за пределы своего холста"],
  "Source face rectangles must not overlap in the same asset": ["Eyni obyektdəki mənbə düzbucaqlıları üst-üstə düşməməlidir", "Исходные прямоугольники одного объекта не должны перекрываться"],
  "Front and right source sizes must equal their exact native projected width and common height": ["Ön və sağ mənbə səthlərinin ölçüləri proyeksiyadakı eninə və ortaq hündürlüyə tam uyğun gəlməlidir", "Размеры передней и правой граней должны точно совпадать с шириной их проекций и общей высотой"],
  "Use a top source width and depth within half to twice its native projected grid size": ["Üst mənbənin eni və dərinliyi proyeksiya şəbəkəsinin 0,5–2 qatı arasında olmalıdır", "Ширина и глубина верхнего источника должны составлять от половины до удвоенного размера проекционной сетки"],
  "Source face must be fully opaque, visible and isolated for every rectangular texel": ["Mənbə düzbucaqlısındakı hər piksel tam qeyri-şəffaf və görünən olmalı, başqa layla örtülməməlidir", "Каждый пиксель исходного прямоугольника должен быть непрозрачным, видимым и не перекрываться другими слоями"],
  "Source face intersects protected artwork": ["Mənbə səthi qorunan rəsmlə kəsişir", "Исходная грань пересекает защищённое изображение"],
  "Source face contains a color outside the locked project palette": ["Mənbə səthində layihənin kilidli palitrasından kənar rəng var", "В исходной грани есть цвет вне заблокированной палитры проекта"],
  "Left and right endpoints must lie to either side of the shared corner, at or above it": ["Son nöqtələr ortaq küncün iki ayrı tərəfində, onunla eyni hündürlükdə və ya yuxarıda olmalıdır", "Крайние точки должны находиться по обе стороны общего угла на его уровне или выше"],
  "Assembled faces would leave the native canvas": ["Birləşdirilən səthlər kətanın hüdudlarından çıxır", "Собираемые грани выходят за пределы холста"],
  "The top face must have positive visible depth": ["Üst səthin görünən dərinliyi sıfırdan böyük olmalıdır", "Видимая глубина верхней грани должна быть больше нуля"],
  "Assembly would remove an entire source color from a face; choose a less compressed or different face": ["Birləşmə bir səthdə mənbə rəngini tam itirəcək. Daha az sıxma tətbiq et və ya başqa səth seç", "При сборке грань полностью потеряет один из исходных цветов. Уменьшите сжатие или выберите другую грань"],
  "Declare a nondegenerate planar quadrilateral with a bounded angle": ["Sahəsi sıfır olmayan və bucağı həddən artıq iti olmayan dördbucaqlı seç.", "Задайте невырожденный плоский четырёхугольник с допустимым углом."],
  "Rectified dimensions must be between half and twice each source edge length": ["Çıxış ölçüləri mənbənin uyğun kənar uzunluğunun yarısı ilə iki qatı arasında olmalıdır.", "Размеры результата должны быть от половины до удвоенной длины соответствующего исходного ребра."],
  "Declared visible surface leaves the native canvas": ["Qeyd edilmiş görünən səth kətanın sərhədindən çıxır.", "Заданная видимая грань выходит за пределы холста."],
  "Source surface must be fully opaque, visible and isolated": ["Mənbə səthi tam qeyri-şəffaf, görünən və digər laylarla örtülməmiş olmalıdır.", "Исходная грань должна быть полностью непрозрачной, видимой и изолированной."],
  "Source surface intersects protected artwork": ["Mənbə səthi qorunan rəsmlə kəsişir.", "Исходная грань пересекает защищённое изображение."],
  "Source surface contains a color outside the locked project palette": ["Mənbə səthində kilidli layihə palitrasından kənar rəng var.", "На исходной грани есть цвет вне заблокированной палитры проекта."],
  "Declared visible surface contains no source pixels": ["Seçilmiş görünən səthdə mənbə pikseli yoxdur.", "На заданной видимой грани нет исходных пикселей."],
  "A rectified pixel has no nearby source center inside the declared surface": ["Çıxış pikselinə seçilmiş səthin daxilində yaxın mənbə piksel mərkəzi tapılmadı.", "Для выходного пикселя нет близкого исходного центра внутри заданной грани."],
  "Rectification would remove an entire source color; use another output size or surface": ["Düzləşdirmə mənbə rəngini tam itirərdi; başqa çıxış ölçüsü və ya səth seç.", "Выпрямление полностью удалит один из исходных цветов; выберите другой размер или грань."],
  "Choose an unapproved standalone normal-blend native raster face without linked geometry": ["Təsdiqlənməmiş, normal qarışdırma rejimli və bağlı həndəsəsi olmayan ayrıca rastr səthi seç.", "Выберите неутверждённую самостоятельную растровую грань без связанной геометрии с обычным смешиванием."],
  "Colors outside project palette: {count}": ["Layihə palitrasından kənar rənglər: {count}", "Цветов вне палитры проекта: {count}"],
  "{color}: {count} source pixels lost": ["{color}: {count} mənbə pikseli itirilib", "{color}: потеряно исходных пикселей — {count}"],
  "Other affected colors: {count}": ["Digər təsirlənmiş rənglər: {count}", "Других затронутых цветов: {count}"],
  "Rectify one visible flat face": ["Bir görünən düz səthi düzbucaqlıya çevir", "Выпрямить одну видимую плоскую грань"],
  "Rectified face": ["Düzləşdirilmiş səth", "Выпрямленная грань"],
  "Source top-left X": ["Mənbə sol yuxarı X", "Верхний левый X источника"],
  "Source top-left Y": ["Mənbə sol yuxarı Y", "Верхний левый Y источника"],
  "Source top-right X": ["Mənbə sağ yuxarı X", "Верхний правый X источника"],
  "Source top-right Y": ["Mənbə sağ yuxarı Y", "Верхний правый Y источника"],
  "Source bottom-left X": ["Mənbə sol aşağı X", "Нижний левый X источника"],
  "Source bottom-left Y": ["Mənbə sol aşağı Y", "Нижний левый Y источника"],
  "Source top-left": ["Mənbənin sol yuxarı küncü", "Верхний левый угол источника"],
  "Source top-right": ["Mənbənin sağ yuxarı küncü", "Верхний правый угол источника"],
  "Source bottom-left": ["Mənbənin sol aşağı küncü", "Нижний левый угол источника"],
  "Rectified width": ["Düzləşdirilmiş səthin eni", "Ширина выпрямленной грани"],
  "Rectified height": ["Düzləşdirilmiş səthin hündürlüyü", "Высота выпрямленной грани"],
  "I declare this source is one visible flat face": ["Mənbənin bir görünən düz səth olduğunu təsdiqləyirəm", "Подтверждаю, что источник — одна видимая плоская грань"],
  "Rectification source changed. Reopen the panel.": ["Düzləşdirmə mənbəyi dəyişdi. Paneli yenidən aç.", "Источник выпрямления изменился. Откройте панель заново."],
  "Rectification source and edge anchors": ["Düzləşdirmə mənbəyi və kənar nöqtələri", "Источник выпрямления и угловые точки"],
  "Cyan: rectification edges · gold: selected corner (click the image or enter coordinates).": ["Firuzəyi: səthin kənarları · qızılı: seçilmiş künc (şəklə kliklə və ya koordinatı yaz).", "Голубой: границы выпрямления · золотой: выбранный угол (щёлкните изображение или введите координаты)."],
  "Preview visible face rectification": ["Görünən səthin düzləşdirilməsinə önbaxış", "Предпросмотр выпрямления видимой грани"],
  "Rectified visible face": ["Düzləşdirilmiş görünən səth", "Выпрямленная видимая грань"],
  "Selected source pixels": ["Seçilmiş mənbə pikselləri", "Выбранные пиксели источника"],
  "Lost source pixels": ["İtirilmiş mənbə pikselləri", "Потерянные исходные пиксели"],
  "Distinct source texels sampled: {count} · duplicated: {duplicate}": ["İstifadə olunan fərqli mənbə pikselləri: {count} · təkrar: {duplicate}", "Различных использованных исходных текселей: {count} · повторов: {duplicate}"],
  "Save rectified editable copy": ["Düzləşdirilmiş redaktə olunan nüsxəni saxla", "Сохранить выпрямленную редактируемую копию"],
  "Click sets source corner": ["Klik mənbə küncünü təyin edir", "Щелчок задаёт угол источника"],
  "Mark top-left, top-right and bottom-left integer pixel edges of one visible planar parallelogram. The fourth corner is derived. Choose the output rectangle size; hidden geometry and lighting are not inferred.": ["Bir görünən düz paraleloqramın sol yuxarı, sağ yuxarı və sol aşağı künclərini tam ədəd piksel kənarları ilə qeyd et. Dördüncü künc hesablanır. Çıxış düzbucaqlısının ölçüsünü seç; gizli həndəsə və işıq təxmin edilmir.", "Отметьте верхний левый, верхний правый и нижний левый углы видимого плоского параллелограмма по целочисленным границам пикселей. Четвёртый угол вычисляется. Выберите размер выходного прямоугольника; скрытая геометрия и освещение не достраиваются."],
  "Project one visible flat face": ["Bir görünən düz səthi proyeksiya et", "Спроецировать одну видимую плоскую грань"],
  "Face source X": ["Mənbə səthi X", "Грань-источник X"],
  "Face source Y": ["Mənbə səthi Y", "Грань-источник Y"],
  "Face source width": ["Mənbə səthinin eni", "Ширина исходной грани"],
  "Face source height": ["Mənbə səthinin hündürlüyü", "Высота исходной грани"],
  "Target top-left X": ["Hədəfin sol yuxarı X", "Верхний левый X назначения"],
  "Target top-left Y": ["Hədəfin sol yuxarı Y", "Верхний левый Y назначения"],
  "Target top-right X": ["Hədəfin sağ yuxarı X", "Верхний правый X назначения"],
  "Target top-right Y": ["Hədəfin sağ yuxarı Y", "Верхний правый Y назначения"],
  "Target bottom-left X": ["Hədəfin sol aşağı X", "Нижний левый X назначения"],
  "Target bottom-left Y": ["Hədəfin sol aşağı Y", "Нижний левый Y назначения"],
  "Face source origin": ["Mənbə səthinin başlanğıcı", "Начало исходной грани"],
  "Target top-left": ["Hədəfin sol yuxarı", "Верхний левый угол назначения"],
  "Target top-right": ["Hədəfin sağ yuxarı", "Верхний правый угол назначения"],
  "Target bottom-left": ["Hədəfin sol aşağı", "Нижний левый угол назначения"],
  "Click sets anchor": ["Şəklə toxunmaq bu nöqtəni seçir", "Нажатие задаёт эту точку"],
  "Preserve source columns (optional)": ["Mənbə sütunlarını saxla (ixtiyari)", "Сохранить исходные столбцы (необязательно)"],
  "Toggle preserved source column": ["Mənbə sütununu seç/çıxart", "Выбрать/снять исходный столбец"],
  "Click sets anchor or column": ["Şəklə toxunaraq nöqtə və ya sütun seç", "Нажатие задаёт точку или столбец"],
  "Use absolute native source X coordinates, comma-separated, or toggle columns by clicking the guide. Entire selected columns move with the face; these are not protected regions.": ["Vergüllə ayrılmış mütləq mənbə X koordinatları yazın və ya göstəriciyə toxunaraq sütunları seçin/çıxarın. Seçili bütöv sütunlar səthlə birlikdə hərəkət edir; bunlar qorunan sahələr deyil.", "Введите абсолютные исходные X через запятую или выберите столбцы нажатием на направляющую. Целые выбранные столбцы перемещаются вместе с гранью; это не защищённые области."],
  "Enter ascending unique integer source X columns, separated by commas.": ["Mənbə X sütunlarını artan sıra ilə unikal tam ədədlər kimi vergüllə ayırıb daxil edin.", "Введите уникальные целые исходные X по возрастанию через запятую."],
  "Preserved columns must lie inside the source rectangle.": ["Saxlanılan sütunlar mənbə düzbucaqlısının daxilində olmalıdır.", "Сохраняемые столбцы должны находиться внутри исходного прямоугольника."],
  "Select no more preserved columns than the target width.": ["Sütun sayı hədəfin enindən çox olmamalıdır.", "Число сохраняемых столбцов не должно превышать ширину назначения."],
  "Gold: source rectangle · cyan: target edges · green: preserved source columns (guides only)": ["Qızılı: mənbə düzbucaqlısı · firuzəyi: hədəf kənarları · yaşıl: saxlanılan mənbə sütunları (yalnız göstəricilər)", "Золотой: исходный прямоугольник · голубой: целевые края · зелёный: сохраняемые столбцы (только направляющие)"],
  "Preserved source X: {columns} · texels preserved: {texels}": ["Saxlanılan mənbə X: {columns} · saxlanılan piksel: {texels}", "Сохраняемые исходные X: {columns} · сохранено текселей: {texels}"],
  "Retained source X ({count}): {columns}": ["Qalan mənbə X ({count}): {columns}", "Оставшиеся исходные X ({count}): {columns}"],
  "Dropped source X ({count}): {columns}": ["İtirilən mənbə X ({count}): {columns}", "Потерянные исходные X ({count}): {columns}"],
  "Plane source and target anchors": ["Səthin mənbə və hədəf nöqtələri", "Исходная грань и целевые точки"],
  "Gold: source rectangle · cyan: target edge guides (not rendered pixels)": ["Qızılı: mənbə düzbucaqlısı · firuzəyi: hədəf kənar göstəriciləri (render pikselləri deyil)", "Золотой: исходный прямоугольник · голубой: направляющие целевых краёв (не пиксели результата)"],
  "I declare this source rectangle is one visible flat face": ["Bu mənbə düzbucaqlısının bir görünən düz səth olduğunu təsdiqləyirəm", "Подтверждаю, что исходный прямоугольник — одна видимая плоская грань"],
  "I reviewed the texel loss and spatial metadata": ["Piksel itkisini və məkan metadatasını yoxladım", "Я проверил потери текселей и пространственные метаданные"],
  "Plane source changed. Reopen the projection panel.": ["Səthin mənbəyi dəyişib. Proyeksiya panelini yenidən açın.", "Источник грани изменился. Откройте панель проекции заново."],
  "Preview visible plane projection": ["Görünən səthin proyeksiyasını önizlə", "Предпросмотр проекции видимой грани"],
  "Original visible face": ["Görünən ilkin səth", "Исходная видимая грань"],
  "Projected visible face": ["Proyeksiya edilmiş səth", "Спроецированная видимая грань"],
  "Source texels: {source} · projected: {target} · dropped: {lost}": ["Mənbə pikselləri: {source} · proyeksiya: {target} · itki: {lost}", "Исходные тексели: {source} · проекция: {target} · потеря: {lost}"],
  "Colors: {before} → {after}; entire colors lost: {count}": ["Rənglər: {before} → {after}; tam itirilmiş rənglər: {count}", "Цвета: {before} → {after}; полностью утрачено: {count}"],
  "Rare color texels lost: {count}": ["Nadir rəngli piksel itkisi: {count}", "Потеря текселей редких цветов: {count}"],
  "Compression discards source texels. Review small details at native resolution.": ["Sıxılma mənbə piksellərinin bir hissəsini itirir. Kiçik detalları yerli ölçüdə yoxlayın.", "Сжатие теряет часть исходных текселей. Проверьте мелкие детали в исходном разрешении."],
  "Pivot, anchor, collision and other spatial metadata are not transformed. Review them manually before export.": ["Pivot, dayaq nöqtəsi, toqquşma və digər məkan metadatası dəyişdirilmir. İxracdan əvvəl onları əl ilə yoxlayın.", "Опорная точка, якорь, коллизии и другие пространственные метаданные не преобразуются. Проверьте их вручную перед экспортом."],
  "Save projected editable copy": ["Proyeksiya edilmiş redaktə olunan nüsxəni saxla", "Сохранить редактируемую спроецированную копию"],
  "Choose a fully opaque isolated rectangular face and three integer target edge points. Height stays unchanged; width may compress to 80–100% with bounded shear. No hidden side or full object perspective is reconstructed.": ["Tam örtülü, ayrılmış düzbucaqlı səth və üç tam ədəd hədəf kənar nöqtəsi seçin. Hündürlük dəyişmir; en məhdud əyilmə ilə 80–100%-ə sıxıla bilər. Gizli tərəflər və obyektin tam perspektivi bərpa edilmir.", "Выберите полностью непрозрачную изолированную прямоугольную грань и три целочисленные точки края назначения. Высота сохраняется; ширина может сжаться до 80–100% с ограниченным сдвигом. Скрытые стороны и перспектива всего объекта не восстанавливаются."],
  "Use an upright rectangular face: positive horizontal foreshortening 80–100%, original height, and bounded shear": ["Şaquli düzbucaqlı səth seçin: üfüqi sıxılma 80–100%, ilkin hündürlük və məhdud əyilmə", "Используйте вертикальную прямоугольную грань: горизонтальное сокращение 80–100%, исходная высота и ограниченный сдвиг"],
  "Source plane leaves the native canvas": ["Mənbə səthi kətandan kənara çıxır", "Исходная грань выходит за пределы холста"],
  "Projected plane leaves the native canvas": ["Proyeksiya edilmiş səth kətandan kənara çıxır", "Спроецированная грань выходит за пределы холста"],
  "For isolated openwork flat faces, this option keeps the original width and all genuinely empty gaps. It does not reconstruct curved or hidden geometry.": ["Ayrılmış açıq işləməli yastı səthlərdə bu seçim ilkin eni və həqiqətən boş sahələri saxlayır. Əyri və ya gizli həndəsəni bərpa etmir.", "Для изолированных ажурных плоских граней этот режим сохраняет исходную ширину и действительно пустые промежутки. Он не восстанавливает криволинейную или скрытую геометрию."],
  "Preserve exact silhouette and transparent gaps (no compression)": ["Silueti və şəffaf boşluqları dəqiq saxla (sıxılma yoxdur)", "Сохранить точный силуэт и прозрачные промежутки (без сжатия)"],
  "Preserved silhouette: {opaque} opaque · {transparent} transparent texels · {components} components · {holes} enclosed holes": ["Qorunan siluet: {opaque} örtülü · {transparent} şəffaf piksel · {components} komponent · {holes} qapalı boşluq", "Сохранённый силуэт: {opaque} непрозрачных · {transparent} прозрачных текселей · {components} компонентов · {holes} замкнутых отверстий"],
  "Silhouette preservation requires original native width without compression": ["Silueti qorumaq üçün sıxılmadan ilkin piksel eni tələb olunur", "Для сохранения силуэта нужна исходная ширина без сжатия"],
  "Silhouette source must contain only isolated opaque pixels or genuinely empty transparent pixels": ["Siluet mənbəyində yalnız ayrılmış örtülü və ya həqiqətən boş şəffaf piksellər olmalıdır", "Источник силуэта должен содержать только изолированные непрозрачные или действительно пустые прозрачные пиксели"],
  "Silhouette preservation requires both opaque artwork and genuinely transparent pixels": ["Silueti qorumaq üçün həm örtülü təsvir, həm də həqiqətən boş şəffaf piksellər tələb olunur", "Для сохранения силуэта нужны и непрозрачные, и действительно пустые прозрачные пиксели"],
  "Silhouette projection must preserve every reviewed native texel exactly": ["Siluet proyeksiyası yoxlanmış hər bir ilkin pikseli dəqiq saxlamalıdır", "Проекция силуэта должна точно сохранить каждый проверенный исходный тексель"],
  "Projected silhouette would change connected components or enclosed holes": ["Proyeksiya siluetin bağlı komponentlərini və ya qapalı boşluqlarını dəyişərdi", "Проекция изменила бы связные компоненты или замкнутые отверстия силуэта"],
  "Projected silhouette would split or merge a reviewed component or hole": ["Proyeksiya yoxlanmış komponenti və ya boşluğu bölər və ya birləşdirərdi", "Проекция разделила бы или объединила проверенный компонент или отверстие"],
  "Source plane must be fully opaque, visible and isolated for every rectangular texel": ["Mənbə səthinin bütün düzbucaqlı pikselləri tam örtülü, görünən və ayrılmış olmalıdır", "Все тексели исходной прямоугольной грани должны быть непрозрачными, видимыми и изолированными"],
  "Source plane intersects protected artwork": ["Mənbə səthi qorunan təsvirə toxunur", "Исходная грань пересекает защищённое изображение"],
  "Projected face would overlap protected or other visible artwork": ["Hədəf səthi qorunan və ya başqa görünən təsvirlə üst-üstə düşər", "Целевая грань наложится на защищённое или другое видимое изображение"],
  "Projected face would overwrite artwork outside the selected source rectangle": ["Proyeksiya seçilmiş mənbə düzbucaqlısından kənar təsviri əvəz edər", "Проекция перезапишет изображение вне выбранного исходного прямоугольника"],
  "Projection would remove an entire source color; choose a less compressed or different face": ["Proyeksiya mənbə rəngini tam itirər; daha az sıxılmış və ya başqa səth seçin", "Проекция полностью удалит исходный цвет; выберите менее сжатую или другую грань"],
  "The visible plane would not change": ["Görünən səth dəyişməyəcək", "Видимая грань не изменится"],
  "Repair missing pixels from matching part": ["İtkin pikselləri uyğun hissədən bərpa et", "Восстановить недостающие пиксели из совпадающей части"],
  "Donor X": ["Donor X", "Источник X"],
  "Donor Y": ["Donor Y", "Источник Y"],
  "Repair rectangle width": ["Bərpa düzbucaqlısının eni", "Ширина прямоугольника ремонта"],
  "Repair rectangle height": ["Bərpa düzbucaqlısının hündürlüyü", "Высота прямоугольника ремонта"],
  "Destination X": ["Hədəf X", "Назначение X"],
  "Destination Y": ["Hədəf Y", "Назначение Y"],
  "Translate exactly": ["Dəqiq köçür", "Точное перемещение"],
  "Reflect horizontally": ["Üfüqi əks et", "Отразить по горизонтали"],
  "Reflect vertically": ["Şaquli əks et", "Отразить по вертикали"],
  "Matching-part transform": ["Uyğun hissənin çevrilməsi", "Преобразование совпадающей части"],
  "Donor sprite": ["Donor sprite", "Спрайт-источник"],
  "Donor layer": ["Donor qatı", "Слой-источник"],
  "Donor composite (choose top-left)": ["Donor təsviri (sol yuxarı nöqtəni seçin)", "Композиция источника (выберите верхнюю левую точку)"],
  "Destination composite (choose top-left)": ["Hədəf təsviri (sol yuxarı nöqtəni seçin)", "Композиция назначения (выберите верхнюю левую точку)"],
  "Active repair selection": ["Aktiv bərpa seçimi", "Активное выделение для восстановления"],
  "I reviewed the repair and matching context": ["Bərpanı və uyğun qonşu pikselləri yoxladım", "Я проверил восстановление и совпадающий контекст"],
  "Repair source or selection changed. Reopen the repair panel.": ["Mənbə və ya seçim dəyişib. Bərpa panelini yenidən açın.", "Источник или выделение изменились. Откройте панель заново."],
  "Preview matching-part repair": ["Uyğun hissə ilə bərpanı önizlə", "Предпросмотр восстановления из совпадающей части"],
  "Enter valid native rectangle coordinates.": ["Düzgün yerli piksel koordinatlarını daxil edin.", "Введите допустимые координаты в исходных пикселях."],
  "Selected: {selected} · added: {added} · unresolved: {unresolved}": ["Seçilmiş: {selected} · əlavə: {added} · həll edilməmiş: {unresolved}", "Выбрано: {selected} · добавлено: {added} · не разрешено: {unresolved}"],
  "Context matches: {opaque} opaque, {transparent} transparent · mismatches: {mismatch}": ["Qonşu uyğunluğu: {opaque} örtülü, {transparent} şəffaf · uyğunsuz: {mismatch}", "Совпадения контекста: {opaque} непрозрачных, {transparent} прозрачных · несовпадения: {mismatch}"],
  "Opaque context support: {percent}%": ["Örtülü qonşu piksel sübutu: {percent}%", "Подтверждение непрозрачным контекстом: {percent}%"],
  "Repair refused: {reason}": ["Bərpa rədd edildi: {reason}", "Восстановление отклонено: {reason}"],
  "Insufficient matching context": ["Uyğun qonşu piksel sübutu kifayət deyil", "Недостаточно совпадающего контекста"],
  "context-mismatch": ["Qonşu piksellər uyğun gəlmir", "Контекст не совпадает"],
  "unresolved-donor": ["Donorda bəzi seçilmiş piksellər yoxdur", "В источнике нет некоторых выбранных пикселей"],
  "insufficient-context": ["Uyğun qonşu piksel sübutu kifayət deyil", "Недостаточно совпадающего контекста"],
  "outside-locked-palette": ["Donor rəngi kilidli palitradan kənardır", "Цвет источника вне заблокированной палитры"],
  "Save repaired editable copy": ["Bərpa edilmiş redaktə olunan nüsxəni saxla", "Сохранить восстановленную редактируемую копию"],
  "Select only missing transparent pixels on the canvas first. Choose a matching donor rectangle and destination with intact surrounding context. Coordinates are native pixels from the top-left; click either image or enter coordinates. Composite guides may include other layers. The repair copies existing donor pixels only; it does not invent geometry.": ["Əvvəlcə kətanda yalnız itkin şəffaf pikselləri seçin. Ətrafı bütöv olan uyğun donor və hədəf düzbucaqlısını seçin. Koordinatlar sol yuxarıdan hesablanan yerli piksellərdir: şəklə toxunun və ya koordinatları daxil edin. Təsvirlərdə başqa qatlar da ola bilər. Bərpa yalnız mövcud donor piksellərini köçürür, yeni forma yaratmır.", "Сначала выделите только отсутствующие прозрачные пиксели. Выберите совпадающие прямоугольники источника и назначения с сохранившимся контекстом. Координаты исходных пикселей отсчитываются от верхнего левого угла: нажмите изображение или введите координаты. Композиции могут включать другие слои. Восстановление копирует существующие пиксели, не придумывает форму."],
  "Selected damage must be fully transparent in the raw target and composite, without overlapping artwork": ["Seçilmiş zədə hədəf qatında və ümumi təsvirdə tam şəffaf olmalıdır; üst-üstə düşən təsvir olmamalıdır", "Выбранное повреждение должно быть полностью прозрачным в слое и композиции, без наложений"],
  "Donor and repair rectangles on the same asset must be disjoint": ["Eyni sprite daxilində donor və bərpa düzbucaqlıları kəsişməməlidir", "Прямоугольники источника и ремонта одного спрайта не должны пересекаться"],
  "The entire damage selection must fit the destination rectangle": ["Zədənin bütün seçimi hədəf düzbucaqlısına sığmalıdır", "Всё выделение повреждения должно помещаться в прямоугольник назначения"],
  "Donor and destination rectangles must entirely fit the native canvas": ["Donor və hədəf düzbucaqlıları kətana tam sığmalıdır", "Прямоугольники источника и назначения должны полностью помещаться в холст"],
  "Selected damage intersects a protected pixel": ["Seçilmiş zədə qorunan pikselə toxunur", "Выбранное повреждение пересекает защищённый пиксель"],
  "Repair requires a binary target selection, without feathered pixels": ["Bərpa tam seçilmiş və ya seçilməmiş piksellər tələb edir; yumşaq seçim olmaz", "Ремонт требует бинарного выделения без растушёвки"],
  "Donor or context contains partial alpha, obscured pixels or overlapping visible layers": ["Donorda və ya ətrafında yarı şəffaf, örtülmüş piksel və ya üst-üstə düşən görünən qat var", "Источник или контекст содержат полупрозрачные, скрытые пиксели или перекрывающиеся слои"],
  "Preserve strong fixed material contacts": ["Dəyişməyən piksellərlə güclü material sərhədlərini qoru", "Сохранить сильные границы материала с неизменяемыми пикселями"],
  "Optional: one isolated material with an explicit 5–12 color detail palette. Protect strong neighboring lightness boundaries against unchanged opaque pixels. An unsafe palette is refused; no shape or relighting is inferred.": ["İstəyə bağlıdır: ayrıca bir material və açıq seçilmiş 5–12 rəngli detal palitrası. Dəyişməyən qeyri-şəffaf qonşu piksellərlə güclü işıqlılıq sərhədləri qorunur. Uyğunsuz palitra rədd edilir; forma və yeni işıqlandırma təxmin olunmur.", "Необязательно: один изолированный материал с явно заданной палитрой 5–12 цветов. Защищает сильные границы светлоты с неизменными непрозрачными пикселями. Небезопасная палитра отклоняется; форма и новое освещение не достраиваются."],
  "Fixed contact comparison": ["Dəyişməyən piksellərlə sərhəd müqayisəsi", "Сравнение границ с неизменными пикселями"],
  "Measured fixed contacts: {count} · strong: {strong} · skipped partial-alpha: {skipped}": ["Ölçülmüş sərhədlər: {count} · güclü: {strong} · yarı şəffaflığa görə ötürülüb: {skipped}", "Измерено границ: {count} · сильных: {strong} · пропущено полупрозрачных: {skipped}"],
  "Fixed contacts collapsed (strong): {before} → {after}": ["Birləşən güclü sərhədlər: {before} → {after}", "Слитые сильные границы: {before} → {after}"],
  "Fixed contacts reversed (strong): {before} → {after}": ["İşıqlılığı tərsinə dönən güclü sərhədlər: {before} → {after}", "Инвертированные сильные границы: {before} → {after}"],
  "All fixed contact reversals: {before} → {after}": ["Tərsinə dönən bütün sərhədlər: {before} → {after}", "Все инверсии неизменяемых границ: {before} → {after}"],
  "Comparison is against the unconstrained detail palette, not a visual quality score.": ["Müqayisə sərhəd məhdudiyyəti olmayan detal palitrası ilə aparılıb; bu, bədii keyfiyyət balı deyil.", "Сравнение выполняется с палитрой деталей без дополнительных ограничений; это не оценка художественного качества."],
  "No ordered detail palette assignment can preserve the reviewed strong fixed contacts": ["Bu sıralanmış detal palitrası yoxlanmış güclü material sərhədlərini qoruya bilmir. Başqa təsdiqlənmiş rənglər seç.", "Упорядоченная палитра деталей не позволяет сохранить проверенные сильные границы. Выберите другие разрешённые цвета."],
  "The detail palette could not safely preserve strong fixed contacts": ["Detal palitrası güclü material sərhədlərini təhlükəsiz qoruya bilmədi.", "Палитра деталей не смогла безопасно сохранить сильные границы."],
  "Preserving fixed contacts would regress other reviewed neighboring details": ["Sərhədləri qorumaq yoxlanmış digər qonşu detalları pisləşdirərdi.", "Сохранение неизменяемых границ ухудшит другие проверенные соседние детали."],
  "Fixed contact preservation requires one explicit isolated material part with a detail palette": ["Sərhədləri qorumaq üçün ayrıca bir material hissəsi və seçilmiş detal palitrası lazımdır.", "Для сохранения границ необходим один явно выбранный изолированный материал с палитрой деталей."],
  "Prepare reference": ["Referansı hazırla", "Подготовить референс"],
  "Select pixels": ["Pikselləri seç", "Выбрать пиксели"],
  "Edit asset": ["Obyekti redaktə et", "Редактировать объект"],
  "Review result": ["Nəticəni yoxla", "Проверить результат"],
  "Export files": ["Faylları ixrac et", "Экспортировать файлы"],
  "Change the selected shape, material or detail with the existing tools.": ["Mövcud alətlərlə seçilmiş forma, material və ya detalları dəyiş.", "Измените выбранную форму, материал или детали существующими инструментами."],
  "Back to Reference Studio": ["Referans Studiyasına qayıt", "Назад в студию референсов"],
  "Suggested next steps": ["Tövsiyə olunan növbəti addımlar", "Рекомендуемые следующие шаги"],
  "Choose a workflow stage": ["İş mərhələsini seç", "Выберите этап работы"],
  "All Reference Studio tools": ["Referans Studiyasının bütün alətləri", "Все инструменты студии референсов"],
  "Unavailable tools need a compatible sprite, layer or selection.": ["Əlçatmaz alətlər üçün uyğun sprayt, lay və ya seçim lazımdır.", "Недоступным инструментам требуется совместимый спрайт, слой или выделение."],
  "Search Reference Studio tools": ["Referans Studiyası alətlərini axtar", "Поиск инструментов студии референсов"],
  "Search by name or purpose": ["Ada və ya məqsədə görə axtar", "Поиск по имени или назначению"],
  "{count} Reference Studio tools": ["{count} Referans Studiyası aləti", "Инструментов студии референсов: {count}"],
  "No matching tools. Try another name or stage.": ["Uyğun alət yoxdur. Başqa ad və ya mərhələni yoxla.", "Подходящих инструментов нет. Попробуйте другое имя или этап."],
  "Adapt full material tones": ["Tam material tonlarını uyğunlaşdır", "Адаптировать все тона материала"],
  "Adapted style": ["Uyğunlaşdırılmış üslub", "Адаптированный стиль"],
  "Automatic tone range": ["Avtomatik ton diapazonu", "Автоматический диапазон тонов"],
  "Preserve absolute lightness": ["Mütləq açıqlığı qoru", "Сохранить абсолютную светлоту"],
  "Use full material contrast": ["Tam material kontrastından istifadə et", "Использовать полный контраст материала"],
  "Restore compressed ordered tones": ["Sıxılmış sıralı tonların kontrastını bərpa et", "Восстановить контраст сжатых упорядоченных тонов"],
  "Choose 3–12 approved project colors, one for each remaining eligible source tone, in dark-to-light order. This expands existing compressed tones, not missing geometry or erased details. Flat or noisy sources may be refused.": ["Layihədən 3–12 təsdiqlənmiş rəng seçin: hər qalan uyğun mənbə tonuna bir rəng, tünddən açığa. Bu yalnız mövcud sıxılmış tonları genişləndirir, itmiş forma və detalları yox. Yastı və ya səs-küylü mənbələr rədd edilə bilər.", "Выберите 3–12 утверждённых цветов проекта, по одному на каждый оставшийся допустимый тон источника, от тёмного к светлому. Это расширяет существующие сжатые тона, а не утраченные формы и детали. Плоские или шумные источники могут быть отклонены."],
  "Ordered contrast palette HEX colors": ["Kontrast palitrasının sıralanmış HEX rəngləri", "Упорядоченные HEX-цвета контрастной палитры"],
  "Choose 3–12 distinct approved project palette colors.": ["Layihənin palitrasından 3–12 fərqli təsdiqlənmiş rəng seçin.", "Выберите 3–12 разных утверждённых цветов палитры проекта."],
  "Ordered contrast requires the exact same number of editable source and target tones": ["Sıralı kontrast üçün redaktə olunan mənbə və hədəf tonlarının sayı eyni olmalıdır", "Для упорядоченного контраста число редактируемых исходных и целевых тонов должно совпадать"],
  "Contrast palette must be strictly ordered darkest to lightest": ["Kontrast palitrası ciddi şəkildə tünddən açığa sıralanmalıdır", "Контрастная палитра должна быть строго упорядочена от тёмного к светлому"],
  "Ordered contrast needs a narrow but distinct source lightness span (0.008 to below 0.08)": ["Sıralı kontrast üçün dar, lakin fərqlənən mənbə açıqlıq diapazonu tələb olunur (0,008–0,08-dən aşağı)", "Упорядоченный контраст требует узкого, но различимого диапазона светлоты (0,008–менее 0,08)"],
  "Source tones are too close or ambiguous for ordered contrast restoration": ["Mənbə tonları sıralı kontrast bərpası üçün həddindən artıq yaxın və ya qeyri-müəyyəndir", "Исходные тона слишком близки или неоднозначны для восстановления контраста"],
  "Contrast palette must expand the source lightness range": ["Kontrast palitrası mənbənin açıqlıq diapazonunu genişləndirməlidir", "Контрастная палитра должна расширять диапазон светлоты источника"],
  "Every source tone needs at least three eligible pixels and a same-tone neighboring pair": ["Hər mənbə tonu ən azı üç uyğun pikselə və eyni tonlu qonşu cütə malik olmalıdır", "Каждый исходный тон должен иметь не менее трёх допустимых пикселей и пару соседних пикселей того же тона"],
  "Every contrast palette color must already belong to the project palette": ["Kontrast palitrasının bütün rəngləri layihə palitrasında əvvəlcədən olmalıdır", "Все цвета контрастной палитры должны уже входить в палитру проекта"],
  "Restored ordered contrast": ["Bərpa edilmiş sıralı kontrast", "Восстановленный упорядоченный контраст"],
  "Lightness span: {before} → {after}": ["Açıqlıq diapazonu: {before} → {after}", "Диапазон светлоты: {before} → {after}"],
  "Eligible tones: {before} → {after}; collapsed: {count}": ["Uyğun tonlar: {before} → {after}; birləşmiş: {count}", "Допустимые тона: {before} → {after}; слившиеся: {count}"],
  "Only existing color structure is expanded; lost geometry is not restored.": ["Yalnız mövcud rəng strukturu genişlənir; itmiş forma bərpa edilmir.", "Расширяется только существующая цветовая структура; утраченная геометрия не восстанавливается."],
  "Use extra material shades": ["Əlavə material çalarlarından istifadə et", "Использовать дополнительные оттенки материала"],
  "Choose 5–12 project palette colors, including all four material anchors, in dark-to-light order. The project palette and material ramp stay unchanged.": ["Materialın dörd əsas rəngi daxil olmaqla, layihə palitrasından 5–12 rəngi tünddən açığa doğru sıralayın. Layihə palitrası və materialın rəng şkalası dəyişmir.", "Выберите 5–12 цветов палитры проекта, включая четыре опорных цвета материала, от тёмного к светлому. Палитра и шкала материала не изменятся."],
  "Choose a project palette color": ["Layihə palitrasından rəng seçin", "Выберите цвет палитры проекта"],
  "Add chosen shade": ["Seçilmiş çaları əlavə et", "Добавить выбранный оттенок"],
  "Sort selected tones dark to light": ["Seçilmiş çalarları tünddən açığa sırala", "Упорядочить оттенки от тёмного к светлому"],
  "Ordered detail palette HEX colors": ["Detallı palitranın sıralanmış HEX rəngləri", "Упорядоченные HEX-цвета детальной палитры"],
  "Choose 5–12 distinct project palette colors including all four material anchors.": ["Materialın dörd əsas rəngi daxil olmaqla, layihə palitrasından 5–12 fərqli rəng seçin.", "Выберите 5–12 разных цветов палитры проекта, включая четыре опорных цвета материала."],
  "Tone mapping mode": ["Ton uyğunlaşdırma rejimi", "Режим сопоставления тонов"],
  "Preserve source and outline colors": ["Mənbə və kontur rənglərini qoru", "Сохранить исходные цвета и контуры"],
  "Pin": ["Sabitlə", "Закрепить"],
  "Outline": ["Kontur", "Контур"],
  "Pinned source hex colors": ["Sabit mənbə HEX rəngləri", "Закреплённые HEX-цвета источника"],
  "Preserved outline hex colors": ["Qorunan kontur HEX rəngləri", "Сохранённые HEX-цвета контура"],
  "Choose exact colors to preserve. These are explicit swatches, not inferred outlines.": ["Qorunacaq dəqiq rəngləri seçin. Konturlar avtomatik tanınmır.", "Выберите точные цвета для сохранения. Контуры не определяются автоматически."],
  "{count} editable source colors; first 24 shown.": ["{count} redaktə olunan mənbə rəngi; ilk 24 göstərilir.", "{count} редактируемых исходных цветов; показаны первые 24."],
  "Choose a layer and project material for each part.": ["Hər hissə üçün qat və layihə materialı seçin.", "Выберите слой и материал проекта для каждой части."],
  "Use distinct #RRGGBB pinned and outline colors.": ["Fərqli #RRGGBB sabit və kontur rəngləri seçin.", "Используйте разные #RRGGBB для закреплённых цветов и контуров."],
  "Preview full material adaptation": ["Tam material uyğunlaşmasını önizlə", "Предпросмотр полной адаптации материала"],
  "Show changed pixel mask": ["Dəyişən piksel maskasını göstər", "Показать маску изменённых пикселей"],
  "Changed pixel mask": ["Dəyişən piksel maskası", "Маска изменённых пикселей"],
  "Changed pixels: {count}": ["Dəyişən piksellər: {count}", "Изменённые пиксели: {count}"],
  "Collapsed neighboring contrasts: {count} ({percent}%)": ["Birləşən qonşu kontrastlar: {count} ({percent}%)", "Схлопнутые соседние контрасты: {count} ({percent}%)"],
  "Reversed neighboring lightness: {count}": ["Tərsinə çevrilən qonşu açıqlıq: {count}", "Обращённая соседняя светлота: {count}"],
  "Visible colors outside project palette: {count}": ["Layihə palitrasından kənar görünən rənglər: {count}", "Видимые цвета вне палитры проекта: {count}"],
  "Many neighboring colors merge. Review texture and outline readability.": ["Çoxlu qonşu rəng birləşir. Tekstura və kontur oxunaqlığını yoxlayın.", "Многие соседние цвета сливаются. Проверьте текстуру и читаемость контуров."],
  "Some neighboring shading contrasts reverse. Review the result carefully.": ["Bəzi qonşu kölgə kontrastları tərsinə çevrilir. Nəticəni diqqətlə yoxlayın.", "Некоторые соседние контрасты светлоты обращаются. Внимательно проверьте результат."],
  "Existing colors outside the locked palette are retained; this is not a fully palette-conforming result.": ["Kilidli palitradan kənar mövcud rənglər saxlanılır; nəticə palitraya tam uyğun deyil.", "Существующие цвета вне заблокированной палитры сохранены; результат не полностью соответствует палитре."],
  "{source} source colors · {mapped} mapped colors · {changes} pixels changed": ["{source} mənbə rəngi · {mapped} uyğunlaşdırılan rəng · {changes} dəyişən piksel", "{source} исходных цветов · {mapped} сопоставленных · {changes} изменённых пикселей"],
  "Pinned: {pin} · protected: {protect} · partial alpha: {alpha} · overlapping: {overlap}": ["Sabit: {pin} · qorunan: {protect} · yarı şəffaf: {alpha} · üst-üstə düşən: {overlap}", "Закреплено: {pin} · защищено: {protect} · полупрозрачных: {alpha} · перекрытых: {overlap}"],
  "Lightness change P95: {value}": ["Açıqlıq dəyişikliyi P95: {value}", "Изменение светлоты P95: {value}"],
  "Four tones versus detail palette": ["Dörd ton və detallı palitranın müqayisəsi", "Четыре тона и детальная палитра"],
  "Collapsed strong edges: {before} → {after} (of {total})": ["Birləşmiş güclü sərhədlər: {before} → {after} (cəmi {total})", "Слившиеся сильные границы: {before} → {after} (всего {total})"],
  "All collapsed contrast edges: {before} → {after} (of {total})": ["Bütün birləşmiş kontrast sərhədləri: {before} → {after} (cəmi {total})", "Все слившиеся контрастные границы: {before} → {after} (всего {total})"],
  "Reversed strong edges: {before} → {after}": ["Tərsinə çevrilmiş güclü sərhədlər: {before} → {after}", "Обращённые сильные границы: {before} → {after}"],
  "These are measured neighboring contrasts, not a visual quality score.": ["Bunlar ölçülmüş qonşu kontrastlardır, vizual keyfiyyət balı deyil.", "Это измеренные соседние контрасты, а не оценка визуального качества."],
  "Additional shades did not reduce collapsed strong edges. Review before saving.": ["Əlavə çalarlar birləşmiş güclü sərhədləri azaltmadı. Saxlamazdan əvvəl yoxlayın.", "Дополнительные оттенки не сократили слитые сильные границы. Проверьте перед сохранением."],
  "Reviewed tone mappings": ["Yoxlanılan ton uyğunlaşdırmaları", "Проверенные сопоставления тонов"],
  "{count} additional mappings omitted from the summary.": ["{count} əlavə uyğunlaşdırma xülasədə göstərilmir.", "{count} дополнительных сопоставлений не показано в сводке."],
  "Editable copy name": ["Redaktə edilən nüsxənin adı", "Имя редактируемой копии"],
  "I reviewed the color changes and warnings": ["Rəng dəyişikliklərini və xəbərdarlıqları yoxladım", "Я проверил изменения цветов и предупреждения"],
  "No safe visible material pixels would change.": ["Heç bir təhlükəsiz görünən material pikseli dəyişməyəcək.", "Ни один безопасный видимый пиксель материала не изменится."],
  "Enter an editable copy name.": ["Redaktə edilən nüsxənin adını daxil edin.", "Введите имя редактируемой копии."],
  "Save material-adapted editable copy": ["Materialı uyğunlaşdırılmış redaktə edilən nüsxəni saxla", "Сохранить редактируемую адаптированную копию материала"],
  "Source changed; reopen full material adaptation.": ["Mənbə dəyişib; tam material uyğunlaşdırmasını yenidən açın.", "Источник изменился; откройте адаптацию материала снова."],
  "Assign one to six isolated layers to project material ramps. Review all eligible tones and preserve selected colors. This changes material colors only, not shape, perspective, lighting geometry or pixel density.": ["Bir-altı ayrılmış qatı layihə material tonlarına bağlayın. Bütün uyğun tonları yoxlayın və seçilmiş rəngləri qoruyun. Bu, yalnız material rənglərini dəyişir; forma, perspektiv, işıq həndəsəsi və piksel sıxlığı dəyişmir.", "Назначьте от одного до шести изолированных слоёв шкалам материалов проекта. Проверьте все допустимые тона и сохраните выбранные цвета. Меняются только цвета материалов, не форма, перспектива, геометрия освещения или плотность пикселей."],
  "Add allowed source color": ["İcazəli mənbə rəngi əlavə et", "Добавить допустимый исходный цвет"],
  "Restrict part {number} to chosen colors": ["{number}-ci hissəni seçilmiş rənglərlə məhdudlaşdır", "Ограничить часть {number} выбранными цветами"],
  "Restrict to chosen source colors": ["Seçilmiş mənbə rəngləri ilə məhdudlaşdır", "Ограничить выбранными исходными цветами"],
  "Part {number} allowed colors": ["{number}-ci hissənin icazəli rəngləri", "Допустимые цвета части {number}"],
  "Choose a fully opaque source color.": ["Tam qeyri-şəffaf mənbə rəngi seçin.", "Выберите полностью непрозрачный исходный цвет."],
  "Each part can allow up to 32 source colors.": ["Hər hissədə 32-dək mənbə rənginə icazə verilə bilər.", "Для каждой части допустимо до 32 исходных цветов."],
  "This seed color is not in the allowed source colors. Choose it first.": ["Bu toxum rəngi icazəli mənbə rəngləri arasında deyil. Əvvəlcə onu seçin.", "Цвет точки отсутствует среди допустимых исходных цветов. Сначала выберите его."],
  "Choose 1–32 unique six-digit source colors per restricted part.": ["Hər məhdudlaşdırılan hissəyə 1–32 unikal altırəqəmli mənbə rəngi seçin.", "Выберите 1–32 уникальных шестизначных исходных цвета для каждой ограниченной части."],
  "Each seed must belong to its part’s allowed source colors.": ["Hər toxum öz hissəsinin icazəli mənbə rənglərindən olmalıdır.", "Каждая точка должна принадлежать допустимым исходным цветам своей части."],
  "Color-restricted residual pixels": ["Rəng məhdudiyyətinə görə qalan piksellər", "Остаточные пиксели по ограничению цвета"],
  "Keep shared colors unassigned": ["Ortaq rəngləri bölüşdürmə", "Оставлять общие цвета нераспределёнными"],
  "Requires chosen source colors for every part. Any RGB used by multiple parts remains unassigned, and cannot be used as a seed.": ["Hər hissə üçün mənbə rəngləri seçilməlidir. Bir neçə hissədə istifadə olunan RGB bölüşdürülmür və başlanğıc nişanı ola bilməz.", "Требует выбранных исходных цветов для каждой части. RGB нескольких частей остаётся нераспределённым и не может быть начальной меткой."],
  "Seed RGB is shared between declared parts; choose an unambiguous material swatch": ["Başlanğıc nişanının RGB-si hissələr arasında ortaqdır; yalnız bir materiala aid rəng seçin.", "RGB начальной метки общий для нескольких частей; выберите однозначный цвет материала."],
  "Shared-color residual pixels": ["Ortaq rəngə görə qalan piksellər", "Остаточные пиксели общих цветов"],
  "Review at most 128 disconnected components": ["Ən çox 128 ayrı sahəni yoxlayın", "Проверяйте не более 128 разъединённых областей"],
  "Shared component must be assigned to a part declaring its source color": ["Ortaq sahəni həmin mənbə rəngini elan etmiş hissəyə təyin edin", "Назначьте общую область части, в которой указан этот исходный цвет"],
  "Shared component review is stale or unknown; discover again": ["Ortaq sahə yoxlaması köhnəlib və ya naməlumdur; yenidən önizləyin", "Проверка общей области устарела или неизвестна; выполните поиск снова"],
  "Review shared-color islands": ["Ortaq rəngli sahələri yoxla", "Проверить области общих цветов"],
  "Shared-color islands have no suggested owner. Assign each exact region yourself or leave it unassigned.": ["Ortaq rəngli sahələrə avtomatik hissə təyin edilmir. Hər dəqiq sahəni özünüz təyin edin və ya ayırmadan saxlayın.", "Для областей общих цветов нет автоматического назначения. Назначьте каждую точную область самостоятельно или оставьте её без назначения."],
  "Shared RGB {color}": ["Ortaq RGB {color}", "Общий RGB {color}"],
  "Leave region unassigned": ["Sahəni ayırmadan saxla", "Оставить область без назначения"],
  "Review disconnected regions": ["Ayrı material sahələrini yoxla", "Проверить разъединённые области"],
  "Choose shared-color safety first. Disconnected regions with matching colors may belong to other objects. Review each one; unchecked regions remain unassigned.": ["Əvvəlcə ortaq rəngləri bölüşdürməmə rejimini seçin. Eyni rəngli ayrı sahə başqa obyektə aid ola bilər. Hər birini yoxlayın; seçilməyən sahələr bölüşdürülmür.", "Сначала включите защиту общих цветов. Разъединённые области совпадающих цветов могут принадлежать другим объектам. Проверьте каждую; неотмеченные области не распределяются."],
  "Disconnected region review": ["Ayrı sahələrin yoxlanması", "Проверка разъединённых областей"],
  "Thumbnails show source context within each region’s bounds. Check the highlighted pixel and confirm the exact selection in a new preview before saving.": ["Kiçik şəkillər sahənin sərhədindəki mənbə görünüşünü göstərir. İşarələnmiş pikseli yoxlayın və saxlamazdan əvvəl yeni önizləmədə dəqiq seçimi təsdiqləyin.", "Миниатюры показывают исходный контекст в границах области. Проверьте отмеченный пиксель и подтвердите точное выделение в новом предпросмотре перед сохранением."],
  "{shown} of {total} candidate regions · {selected} selected ({pixels} pixels)": ["{total} namizəd sahədən {shown} göstərilir · {selected} seçilib ({pixels} piksel)", "Показано {shown} из {total} областей · выбрано {selected} ({pixels} пикселей)"],
  "Some candidates are not shown; they remain unassigned.": ["Bəzi namizədlər göstərilmir; onlar bölüşdürülməmiş qalır.", "Некоторые области не показаны; они остаются нераспределёнными."],
  "Selection changed. Preview again before saving.": ["Seçim dəyişib. Saxlamazdan əvvəl yenidən önizləyin.", "Выделение изменилось. Повторите предпросмотр перед сохранением."],
  "No disconnected candidate regions found.": ["Ayrı namizəd sahə tapılmadı.", "Разъединённых областей не найдено."],
  "Assign region to {name}": ["Sahəni {name} hissəsinə aid et", "Отнести область к части {name}"],
  "{count} pixels · anchor ({x}, {y})": ["{count} piksel · dayaq ({x}, {y})", "{count} пикселей · точка ({x}, {y})"],
  "Preview selected regions": ["Seçilmiş sahələri önizlə", "Предпросмотр выбранных областей"],
  "Locate region in source": ["Sahəni mənbədə göstər", "Показать область в источнике"],
  "Unassigned shared colors": ["Bölüşdürülməmiş ortaq rənglər", "Нераспределённые общие цвета"],
  "Name two to six parts yourself. Mark up to six representative opaque pixels per part, then review competing color and connectivity evidence. Mark other pixels as exclusions or barriers. For exact material boundaries, restrict a part to manually chosen source colors. Uncertain or unapproved colors stay in the original layer of the copy. No automatic material names.": ["İki-altı hissəyə özünüz ad verin. Hər hissədə altıya qədər uyğun qeyri-şəffaf piksel işarələyin, sonra rəng və bitişiklik dəlillərinə əsaslanan ayırmanı yoxlayın. Digər pikselləri istisna və ya maneə kimi işarələyin. Dəqiq material sərhədləri üçün hissəni əl ilə seçilən mənbə rəngləri ilə məhdudlaşdırın. Qeyri-müəyyən və icazəsiz rənglər nüsxənin orijinal qatında qalır. Avtomatik material adları yoxdur.", "Назовите две-шесть частей самостоятельно. Отметьте до шести характерных непрозрачных пикселей на часть, затем проверьте разделение по цветовым признакам и связности. Отмечайте другие пиксели как исключения или барьеры. Для точных границ материалов ограничьте часть вручную выбранными исходными цветами. Неоднозначные или недопустимые цвета остаются в исходном слое копии. Автоматических названий материалов нет."],

  "One or more parts lack enough evidence beyond their seed pixels.": ["Bir və ya bir neçə hissədə toxum piksellərindən kənar kifayət qədər dəlil yoxdur.", "Для одной или нескольких частей недостаточно признаков за пределами точек-затравок."],
  "Weak parts: {names}": ["Dəlili zəif hissələr: {names}", "Части со слабыми признаками: {names}"],

  "Separate marked material parts": ["İşarələnmiş material hissələrini ayır", "Разделить отмеченные части материалов"],
  "Source layer for marking parts": ["Hissələri işarələmək üçün mənbə qatı", "Исходный слой для отметки частей"],
  "Marked part segmentation preview": ["İşarələnmiş hissələrin ayrılma önizləməsi", "Предпросмотр сегментации отмеченных частей"],
  "Original unmarked composite": ["Orijinal işarəsiz kompozit", "Исходный композит без отметок"],
  "Mark a part seed": ["Hissənin toxum nöqtəsini işarələ", "Отметить точку-затравку части"],
  "Mark exclusion / barrier": ["İstisnanı / maneəni işarələ", "Отметить исключение / барьер"],
  "Source changed; reopen marked separation.": ["Mənbə dəyişdi; işarəli ayırmanı yenidən açın.", "Источник изменился; откройте разделение снова."],
  "{seeds} seed marks · {excluded} excluded pixels": ["{seeds} toxum işarəsi · {excluded} istisna piksel", "{seeds} точек-затравок · {excluded} исключённых пикселей"],
  "Remove seed mark": ["Toxum işarəsini sil", "Удалить точку-затравку"],
  "Mark this part": ["Bu hissəni işarələ", "Отмечать эту часть"],
  "Click or tap visible pixels belonging to the selected part.": ["Seçilmiş hissəyə aid görünən piksellərə klikləyin və ya toxunun.", "Нажмите на видимые пиксели выбранной части."],
  "Choose a fully opaque pixel as a material seed.": ["Materialın toxum nöqtəsi üçün tam qeyri-şəffaf piksel seçin.", "Выберите полностью непрозрачный пиксель для точки материала."],
  "Remove the exclusion mark before using this seed.": ["Bu toxumdan əvvəl istisna işarəsini silin.", "Удалите отметку исключения перед использованием этой точки."],
  "That pixel is already marked for another part.": ["Bu piksel artıq başqa hissə üçün işarələnib.", "Этот пиксель уже отмечен для другой части."],
  "This seed is already marked.": ["Bu toxum artıq işarələnib.", "Эта точка уже отмечена."],
  "Each part can have up to six seeds.": ["Hər hissənin maksimum altı toxum nöqtəsi ola bilər.", "У каждой части может быть до шести точек."],
  "Remove the seed before excluding this pixel.": ["Pikseli istisna etməzdən əvvəl toxum işarəsini silin.", "Удалите точку перед исключением пикселя."],
  "Exclusion marks are limited to 256 pixels.": ["İstisna işarələri 256 piksellə məhduddur.", "Отметки исключения ограничены 256 пикселями."],
  "Add another marked part": ["Başqa işarəli hissə əlavə et", "Добавить ещё одну отмеченную часть"],
  "Mark native coordinate": ["Orijinal piksel koordinatını işarələ", "Отметить нативную координату"],
  "Clear exclusion marks": ["İstisna işarələrini təmizlə", "Очистить отметки исключения"],
  "Preview marked separation": ["İşarəli ayırmanı önizlə", "Предпросмотр отмеченного разделения"],
  "Part names must be unique and different from existing layer names": ["Hissə adları unikal və mövcud qat adlarından fərqli olmalıdır", "Названия частей должны быть уникальными и отличаться от имён слоёв"],
  "Source pixels": ["Mənbə pikselləri", "Исходные пиксели"],
  "Assigned pixels": ["Təyin edilmiş piksellər", "Назначенные пиксели"],
  "Remaining source pixels": ["Qalan mənbə pikselləri", "Оставшиеся исходные пиксели"],
  "Ambiguous pixels": ["Qeyri-müəyyən piksellər", "Неоднозначные пиксели"],
  "Unseeded pixels": ["Toxumsuz piksellər", "Пиксели без затравок"],
  "Protected pixels": ["Qorunan piksellər", "Защищённые пиксели"],
  "Partial alpha pixels": ["Yarı şəffaf piksellər", "Полупрозрачные пиксели"],
  "Overlapping pixels": ["Üst-üstə düşən piksellər", "Перекрывающиеся пиксели"],
  "Noncontributing pixels": ["Görünüşə töhfə verməyən piksellər", "Пиксели без вклада в изображение"],
  "Excluded pixels": ["İstisna edilmiş piksellər", "Исключённые пиксели"],
  "Reviewed parts are ready. Unassigned pixels remain in the copied source layer.": ["Yoxlanmış hissələr hazırdır. Təyin edilməyən piksellər nüsxənin mənbə qatında qalır.", "Проверенные части готовы. Неназначенные пиксели остаются в исходном слое копии."],
  "No safe separation proposal. Add different seeds or exclusion marks.": ["Təhlükəsiz ayırma təklifi yoxdur. Fərqli toxum və ya istisna işarələri əlavə edin.", "Нет безопасного предложения разделения. Добавьте другие точки или исключения."],
  "Insufficient boundary evidence.": ["Sərhədi müəyyən etmək üçün kifayət qədər dəlil yoxdur.", "Недостаточно признаков границы."],
  "No source remainder; use manual extraction if all pixels belong to the marked parts.": ["Mənbə qalığı yoxdur; bütün piksellər işarəli hissələrə aiddirsə, əl ilə ayırmadan istifadə edin.", "Нет остатка источника; используйте ручное выделение, если все пиксели принадлежат отмеченным частям."],
  "The copy would exceed the editable layer limit.": ["Nüsxə redaktə olunan qat həddini keçəcək.", "Копия превысит лимит редактируемых слоёв."],
  "Save marked parts copy": ["İşarələnmiş hissələrin nüsxəsini saxla", "Сохранить копию отмеченных частей"],
  "Mark mode": ["İşarələmə rejimi", "Режим отметок"],
  "Active marked part": ["Aktiv işarəli hissə", "Активная отмечаемая часть"],
  "Name two to six parts yourself. Mark up to six representative opaque pixels per part, then review competing color and connectivity evidence. Mark other pixels as exclusions or barriers. Uncertain pixels stay in the original layer of the copy. No automatic material names.": ["İki-altı hissəyə özünüz ad verin. Hər hissədə altıya qədər uyğun qeyri-şəffaf piksel işarələyin, sonra rəng və bitişiklik dəlillərinə əsaslanan ayırmanı yoxlayın. Digər pikselləri istisna və ya maneə kimi işarələyin. Qeyri-müəyyən piksellər nüsxənin orijinal qatında qalır. Avtomatik material adları yoxdur.", "Назовите две-шесть частей самостоятельно. Отметьте до шести характерных непрозрачных пикселей на часть, затем проверьте разделение по цветовым признакам и связности. Отмечайте другие пиксели как исключения или барьеры. Неоднозначные пиксели остаются в исходном слое копии. Автоматических названий материалов нет."],
  "Use current native asset": ["Cari orijinal ölçülü obyektdən istifadə et", "Использовать текущий нативный объект"],
  "Selected file: {name}": ["Seçilmiş fayl: {name}", "Выбранный файл: {name}"],
  "Saved protection is enforced and retained in the copy.": ["Saxlanmış qoruma tətbiq edilir və surətdə qorunur.", "Сохранённая защита действует и сохраняется в копии."],
  "Current native asset: {name}": ["Cari orijinal ölçülü obyekt: {name}", "Текущий нативный объект: {name}"],
  "Current asset changed; load its native pixels again.": ["Cari obyekt dəyişdi; orijinal piksellərini yenidən yükləyin.", "Текущий объект изменился; загрузите нативные пиксели снова."],
  "Choose a standalone static single-layer raster asset.": ["Müstəqil statik birqatlı raster obyekt seçin.", "Выберите автономный статический однослойный растровый объект."],
  "Current asset input supports standalone static single-layer raster artwork without saved masks or links. A reviewed copy preserves its static canvas, anchor, pivot and collision metadata.": ["Cari obyekt girişi saxlanılmış maskaları və əlaqələri olmayan müstəqil statik birqatlı raster üçün mümkündür. Yoxlanmış nüsxə statik kətan, anchor, pivot və collision metadata-sını qoruyur.", "Текущий объект поддерживает автономный статический однослойный растр без сохранённых масок или связей. Проверенная копия сохраняет холст, привязку, центр и коллизию."],

  "Review approximate pixel grid": ["Təxmini piksel şəbəkəsini yoxla", "Проверить приблизительную пиксельную сетку"],
  "Approximate native pixels": ["Təxmini yerli piksellər", "Приблизительные нативные пиксели"],
  "Recovered grid at matching scale": ["Eyni miqyasda bərpa edilmiş şəbəkə", "Восстановленная сетка в том же масштабе"],
  "Original reviewed crop": ["Orijinal yoxlanılan kəsim", "Проверяемый фрагмент оригинала"],
  "Acknowledge approximate pixel loss": ["Təxmini piksel itkisini təsdiqlə", "Подтвердить приблизительные потери пикселей"],
  "I reviewed the changed pixels and accept this lossy editable copy.": ["Dəyişmiş pikselləri yoxladım və bu itkili redaktə olunan nüsxəni qəbul edirəm.", "Я проверил изменённые пиксели и принимаю эту редактируемую копию с потерями."],
  "Inspect approximate grid": ["Təxmini şəbəkəni yoxla", "Проверить приблизительную сетку"],
  "Preview approximate grid": ["Təxmini şəbəkəni önizlə", "Предпросмотр приблизительной сетки"],
  "Save approximate editable copy": ["Təxmini redaktə olunan nüsxəni saxla", "Сохранить приблизительную редактируемую копию"],
  "Matched comparison zoom": ["Eyni miqyaslı müqayisə böyütməsi", "Масштаб сравнения в одном размере"],
  "An approximate grid candidate was found. Select and review it.": ["Təxmini şəbəkə namizədi tapıldı. Seçib yoxlayın.", "Найден вариант приблизительной сетки. Выберите и проверьте его."],
  "Several approximate lattices are possible. Select one manually.": ["Bir neçə təxmini şəbəkə mümkündür. Birini əl ilə seçin.", "Возможны несколько приблизительных сеток. Выберите одну вручную."],
  "No reliable approximate grid was found. No image will be changed.": ["Etibarlı təxmini şəbəkə tapılmadı. Şəkil dəyişdirilməyəcək.", "Надёжная приблизительная сетка не найдена. Изображение не будет изменено."],
  "An exact grid is available. Use Recover native pixel grid instead.": ["Dəqiq şəbəkə mövcuddur. Yerli piksel şəbəkəsinin dəqiq bərpasından istifadə edin.", "Доступна точная сетка. Используйте точное восстановление нативной пиксельной сетки."],
  "Evidence is too weak, conflicting, clipped or would lose too many pixels.": ["Dəlillər zəif, ziddiyyətli, kəsilmişdir və ya çox piksel itkisi yaradır.", "Данные слишком слабые, противоречивые, обрезанные или ведут к слишком большим потерям пикселей."],
  "The supported lattice has measurable pixel loss.": ["Dəstəklənən şəbəkədə ölçülən piksel itkisi var.", "Поддерживаемая сетка имеет измеримые потери пикселей."],
  "More than one lattice is supported; these are not equivalent native dimensions.": ["Bir neçə şəbəkə dəstəklənir; yerli ölçülər eyni deyil.", "Поддерживается несколько сеток; их нативные размеры различаются."],
  "Strong transitions: X {x}, Y {y}.": ["Güclü keçidlər: X {x}, Y {y}.", "Сильные переходы: X {x}, Y {y}."],
  "Heuristic confidence: {score}% (not probability) · alignment X {x}% / Y {y}%": ["Evristik etibar: {score}% (ehtimal deyil) · uyğunluq X {x}% / Y {y}%", "Эвристическая уверенность: {score}% (не вероятность) · выравнивание X {x}% / Y {y}%"],
  "Predicted changes: {pixels} RGBA pixels ({percent}%) · {alpha} alpha pixels": ["Gözlənilən dəyişiklik: {pixels} RGBA piksel ({percent}%) · {alpha} alfa piksel", "Прогнозируемые изменения: {pixels} RGBA-пикселей ({percent}%) · {alpha} альфа-пикселей"],
  "Review coarser lossy grid alternatives": ["Daha iri, itkili şəbəkə alternativlərini yoxla", "Проверить более крупные сетки с потерями"],
  "A loss-free grid also exists. The coarser option deliberately loses detail. Select and review it only if intended.": ["İtkisiz şəbəkə də mövcuddur. Daha iri şəbəkə detalları itirir. Yalnız məqsədiniz budursa seçib yoxlayın.", "Есть сетка без потерь. Более крупная сетка теряет детали. Выбирайте и проверяйте её только осознанно."],
  "Loss-free grid scales: {scales}. Use Recover native pixel grid to preserve all source pixels.": ["İtkisiz şəbəkə miqyası: {scales}. Bütün mənbə piksellərini qorumaq üçün orijinal piksel şəbəkəsini bərpa edin.", "Масштабы без потерь: {scales}. Для сохранения всех исходных пикселей восстановите исходную сетку."],
  "Related harmonic scales: {scales}": ["Əlaqəli bölünən miqyaslar: {scales}", "Связанные кратные масштабы: {scales}"],
  "Approximate grid review did not provide a lossy result.": ["Təxmini şəbəkə yoxlaması itkili nəticə vermədi.", "Проверка приблизительной сетки не вернула результат с потерями."],
  "Lossy recovery: {width} × {height} native pixels. {pixels}/{visible} visible-union pixels changed ({percent}%).": ["İtkili bərpa: {width} × {height} yerli piksel. {pixels}/{visible} görünən birləşmə pikseli dəyişdi ({percent}%).", "Восстановление с потерями: {width} × {height} нативных пикселей. Изменено {pixels}/{visible} пикселей объединённой видимой области ({percent}%)."],
  "Alpha changed: {alpha} pixels · visibility changed: {visibility} · maximum channel difference: {delta}/255": ["Alfa dəyişdi: {alpha} piksel · görünmə dəyişdi: {visibility} · maksimum kanal fərqi: {delta}/255", "Изменение альфа: {alpha} пикселей · изменение видимости: {visibility} · максимальная разница канала: {delta}/255"],
  "Compare at the same displayed grid scale, then inspect the native 1× result. Saving creates a separate editable copy.": ["Eyni ekran miqyasında müqayisə edin, sonra yerli 1× nəticəyə baxın. Saxlama ayrıca redaktə olunan nüsxə yaradır.", "Сравните в одном масштабе, затем проверьте нативный результат 1×. Сохранение создаёт отдельную редактируемую копию."],
  "Approximate recovery chooses the existing majority color of each pixel block. It is lossy and never automatic. The original remains unchanged; inspect the predicted changes first.": ["Təxmini bərpa hər piksel blokunda mövcud çoxluq rəngini seçir. İtkilidir və avtomatik tətbiq edilmir. Orijinal dəyişmir; əvvəl proqnozlaşdırılan dəyişikliklərə baxın.", "Приблизительное восстановление выбирает существующий преобладающий цвет каждого блока. Оно выполняется с потерями и никогда не применяется автоматически. Оригинал остаётся неизменным; сначала проверьте ожидаемые изменения."],
  "Visible pixels": ["Görünən piksellər", "Видимые пиксели"],
  "Hidden RGB pixels": ["Gizli RGB pikselləri", "Скрытые RGB-пиксели"],
  "Possible mixed grid": ["Ehtimal olunan qarışıq tor", "Возможная смешанная сетка"],
  "Possible local grid": ["Ehtimal olunan lokal tor", "Возможная локальная сетка"],
  "No grid evidence": ["Tor dəlili yoxdur", "Нет признаков сетки"],
  "{total} marked": ["{total} işarələnmiş", "{total} отмечено"],

  "Inspect pixel defects": ["Piksel qüsurlarını yoxla", "Проверить дефекты пикселей"],
  "Reviewed pixel cleanup": ["Yoxlanmış piksel təmizləməsi", "Проверенная очистка пикселей"],
  "Remove selected partial-alpha pixels": ["Seçilmiş yarı şəffaf pikselləri sil", "Удалить выбранные полупрозрачные пиксели"],
  "Make selected partial-alpha pixels opaque": ["Seçilmiş yarı şəffaf pikselləri tam qeyri-şəffaf et", "Сделать выбранные полупрозрачные пиксели непрозрачными"],
  "Remove selected isolated pixels (8-neighbor)": ["Seçilmiş təcrid olunmuş pikselləri sil (8 qonşu)", "Удалить выбранные изолированные пиксели (8 соседей)"],
  "Original inspected image": ["Orijinal yoxlanan təsvir", "Исходное проверяемое изображение"],
  "Native pixel diagnostic marks": ["Piksel-dəqiq diaqnostik işarələr", "Нативные диагностические отметки"],
  "Reviewed pixel cleanup result": ["Yoxlanmış piksel təmizləmə nəticəsi", "Результат проверенной очистки пикселей"],
  "Partial alpha": ["Yarı şəffaflıq", "Частичная прозрачность"],
  "Small 4-connected component (diagnostic only)": ["Kiçik 4-qonşulu komponent (yalnız diaqnostika)", "Малый 4-связный компонент (только диагностика)"],
  "Small 8-connected component": ["Kiçik 8-qonşulu komponent", "Малый 8-связный компонент"],
  "Possible blended opaque edge (diagnostic only)": ["Ehtimal olunan qarışıq qeyri-şəffaf kənar (yalnız diaqnostika)", "Возможный смешанный непрозрачный край (только диагностика)"],
  "Possible mixed pixel grid (diagnostic only)": ["Ehtimal olunan qarışıq piksel toru (yalnız diaqnostika)", "Возможная смешанная пиксельная сетка (только диагностика)"],
  "Protected pixel": ["Qorunan piksel", "Защищённый пиксель"],
  "Protected connected component": ["Qorunan bağlı komponent", "Защищённый связный компонент"],
  "{selected} selected candidate pixels · {protected} protected pixels": ["{selected} seçilmiş namizəd piksel · {protected} qorunan piksel", "{selected} выбранных пикселей-кандидатов · {protected} защищённых пикселей"],
  "Project changed; reopen pixel diagnostics.": ["Layihə dəyişdi; piksel diaqnostikasını yenidən açın.", "Проект изменился; откройте диагностику пикселей снова."],
  "Inspect again after changing the component threshold.": ["Komponent həddini dəyişəndən sonra yenidən yoxlayın.", "Повторите диагностику после изменения порога компонента."],
  "{width} × {height} px · Grid: {grid}": ["{width} × {height} px · Tor: {grid}", "{width} × {height} пк · Сетка: {grid}"],
  "{total} marked, {editable} eligible": ["{total} işarələnmiş, {editable} uyğun", "{total} отмечено, {editable} допустимо"],
  "Candidate list limited to 4096 pixels.": ["Namizəd siyahısı 4096 piksellə məhduddur.", "Список кандидатов ограничен 4096 пикселями."],
  "Marks are candidates, not proven mistakes. Choose an action and individual pixels; no automatic cleanup.": ["İşarələr namizəddir, sübut edilmiş səhv deyil. Əməliyyatı və fərdi pikselləri seçin; avtomatik təmizləmə yoxdur.", "Отметки — кандидаты, а не доказанные ошибки. Выберите действие и отдельные пиксели; автоматической очистки нет."],
  "This pixel is not an editable listed candidate for the selected action.": ["Bu piksel seçilmiş əməliyyat üçün redaktə oluna bilən namizəd siyahısında deyil.", "Этот пиксель не является допустимым кандидатом для выбранного действия."],
  "Inspect diagnostic marks": ["Diaqnostik işarələri yoxla", "Проверить диагностические отметки"],
  "Toggle selected candidate": ["Namizəd seçimini dəyiş", "Переключить выбор кандидата"],
  "Toggle protection at coordinate": ["Koordinatda qorumanı dəyiş", "Переключить защиту в координате"],
  "Protection is limited to 4096 pixels.": ["Qoruma 4096 piksellə məhdudlaşır.", "Защита ограничена 4096 пикселями."],
  "Clear selected pixels": ["Seçilmiş pikselləri təmizlə", "Очистить выбор пикселей"],
  "Preview selected cleanup": ["Seçilmiş təmizləməni önizlə", "Предпросмотр выбранной очистки"],
  "Project changed; inspect the pixels again.": ["Layihə dəyişdi; pikselləri yenidən yoxlayın.", "Проект изменился; проверьте пиксели снова."],
  "{count} explicitly selected pixels changed. All unselected pixels are preserved.": ["Açıq seçilmiş {count} piksel dəyişdi. Seçilməyən bütün piksellər qorunur.", "Изменено {count} явно выбранных пикселей. Все невыбранные пиксели сохранены."],
  "Review the result. Saving creates a separate editable copy.": ["Nəticəni yoxlayın. Saxlama ayrıca redaktə olunan nüsxə yaradır.", "Проверьте результат. Сохранение создаёт отдельную редактируемую копию."],
  "Save reviewed pixel cleanup copy": ["Yoxlanmış piksel təmizləmə nüsxəsini saxla", "Сохранить проверенную копию очистки пикселей"],
  "Native X coordinate": ["Orijinal X koordinatı", "Нативная координата X"],
  "Native Y coordinate": ["Orijinal Y koordinatı", "Нативная координата Y"],
  "Pixel cleanup action": ["Piksel təmizləmə əməliyyatı", "Действие очистки пикселей"],
  "Small component maximum pixels": ["Kiçik komponentin maksimum piksel sayı", "Максимум пикселей малого компонента"],
  "Find partial alpha, isolated components, possible mixed grids and blended edges. Only explicit partial-alpha and 8-connected candidate selections can change pixels; other marks are diagnostic only.": ["Yarı şəffaflıq, təcrid olunmuş komponentlər, ehtimal olunan qarışıq torlar və qarışıq kənarları tapın. Yalnız açıq seçilmiş yarı şəffaf və 8-qonşulu namizədlər dəyişə bilər; digər işarələr yalnız diaqnostikadır.", "Найдите частичную прозрачность, изолированные компоненты, возможные смешанные сетки и края. Только явно выбранные полупрозрачные и 8-связные кандидаты изменяют пиксели; остальные отметки диагностические."],
  "OKLab × 100 distance · Mean: {mean} · P95: {p95} · Max: {max}": ["OKLab × 100 məsafəsi · Orta: {mean} · P95: {p95} · Maks: {max}", "Расстояние OKLab × 100 · Среднее: {mean} · P95: {p95} · Макс: {max}"],
  "{count} protected colors retained.": ["{count} qorunan rəng saxlanıldı.", "Сохранено {count} защищённых цветов."],
  "The source already fits this palette. No new copy is needed.": ["Mənbə artıq bu palitraya uyğundur. Yeni nüsxə lazım deyil.", "Источник уже соответствует палитре. Новая копия не нужна."],

  "Adaptive shared palette": ["Adaptiv ortaq palitra", "Адаптивная общая палитра"],
  "Per-asset palette review": ["Hər obyekt üzrə palitra baxışı", "Проверка палитры по каждому спрайту"],
  "Review with other sprites": ["Digər spritlərlə birlikdə yoxla", "Проверить вместе с другими спрайтами"],
  "Choose up to seven other standalone static raster assets. Layered assets are reviewed as visible composites, without changing or flattening any source.": ["Müstəqil statik rastr obyektlərindən 7-dək əlavə sprit seç. Çoxqatlı obyektlər görünən kompozit kimi yoxlanır; mənbələr dəyişdirilmir və qatlar birləşdirilmir.", "Выберите до семи других самостоятельных статических растровых спрайтов. Многослойные спрайты просматриваются как видимый композит, без изменения или сведения источников."],
  "Group review is read-only. Larger images may dominate the alpha-weighted color fit; compare each asset’s errors. Only the active sprite has a native before/after preview.": ["Qrup baxışı yalnız oxunandır. Alfa-çəkili rəng uyğunluğunda iri şəkillər üstün gələ bilər; hər obyektin rəng fərqini müqayisə et. Native əvvəl/sonra görüntüsü yalnız aktiv sprit üçündür.", "Групповая проверка только для чтения. Большие изображения могут доминировать в подборе с весом по альфа-каналу; сравните ошибки каждого спрайта. Просмотр до/после только у активного спрайта."],
  "Group review did not return a read-only plan.": ["Qrup baxışı yalnız oxunan plan qaytarmadı.", "Групповая проверка не вернула план только для чтения."],
  "{before} → {after} shared colors · {changed} changed pixels · {assets} sprites": ["{before} → {after} ortaq rəng · {changed} dəyişən piksel · {assets} sprit", "{before} → {after} общих цветов · {changed} изменённых пикселей · {assets} спрайтов"],
  "{before} → {after} colors · {changed} / {visible} changed/visible pixels": ["{before} → {after} rəng · {changed} / {visible} dəyişən/görünən piksel", "{before} → {after} цветов · {changed} / {visible} изменённых/видимых пикселей"],
  "{protected} protected visible pixels · {pins} explicit pin colors": ["{protected} qorunan görünən piksel · {pins} açıq sabitlənmiş rəng", "{protected} защищённых видимых пикселей · {pins} закреплённых цветов"],
  "Visible composite only; original layers stay intact.": ["Yalnız görünən kompozit; orijinal qatlar saxlanır.", "Только видимый композит; исходные слои сохраняются."],
  "Group palette reviewed without saving. To save an asset copy, return to a separate single-sprite review.": ["Qrup palitrası saxlanmadan yoxlanıldı. Obyekt nüsxəsi saxlamaq üçün ayrıca tək sprit baxışına qayıt.", "Групповая палитра проверена без сохранения. Для сохранения копии вернитесь к отдельной проверке одного спрайта."],
  "Pin exact hex colors from any selected sprite, or sample an opaque pixel in the active preview. All occurrences of those colors remain unchanged.": ["Seçilmiş istənilən spritin dəqiq HEX rəngini sabitlə və ya aktiv önizləmədə qeyri-şəffaf pikseli seç. Bu rənglərin bütün pikselləri dəyişməz.", "Закрепите точный HEX-цвет любого выбранного спрайта или возьмите непрозрачный пиксель в активном просмотре. Все пиксели этих цветов останутся неизменными."],
  "Project palette is unlocked. Result colors adapt to the selected sprites.": ["Layihə palitrası kilidsizdir. Nəticənin rəngləri seçilmiş spritlərə uyğunlaşdırılır.", "Палитра проекта не заблокирована. Цвета результата подстраиваются под выбранные спрайты."],
  "Reduced palette": ["Azaldılmış palitra", "Сокращённая палитра"],
  "Original palette frame": ["Orijinal palitra kadrı", "Исходный кадр палитры"],
  "Reduced palette frame": ["Azaldılmış palitra kadrı", "Кадр сокращённой палитры"],
  "Project or asset changed; reopen palette refinement.": ["Layihə və ya obyekt dəyişdi; palitra təkmilləşdirməsini yenidən açın.", "Проект или объект изменился; откройте уточнение палитры снова."],
  "Settings changed. Review the palette again.": ["Ayarlar dəyişdi. Palitranı yenidən yoxlayın.", "Настройки изменились. Проверьте палитру снова."],
  "Preview shared palette": ["Ortaq palitranı önizlə", "Предпросмотр общей палитры"],
  "Enter unique six-digit hex colors to pin.": ["Sabitləmək üçün unikal altırəqəmli HEX rəngləri daxil edin.", "Введите уникальные шестизначные HEX-цвета для закрепления."],
  "Pinned colors exceed the requested palette limit.": ["Sabitlənən rəng sayı palitra həddini keçir.", "Число закреплённых цветов превышает лимит палитры."],
  "Pinned colors must belong to the locked project palette.": ["Sabitlənən rənglər kilidli layihə palitrasına aid olmalıdır.", "Закреплённые цвета должны входить в заблокированную палитру проекта."],
  "Project changed; preview the palette again.": ["Layihə dəyişdi; palitranı yenidən önizləyin.", "Проект изменился; выполните предпросмотр палитры снова."],
  "{before} → {after} shared colors · {changed} changed pixels · {frames} frames ({unique} unique)": ["{before} → {after} ortaq rəng · {changed} dəyişmiş piksel · {frames} kadr ({unique} unikal)", "{before} → {after} общих цветов · {changed} изменённых пикселей · {frames} кадров ({unique} уникальных)"],
  "Mean color distance: {mean} · Maximum: {max}": ["Orta rəng məsafəsi: {mean} · Maksimum: {max}", "Среднее цветовое расстояние: {mean} · Максимум: {max}"],
  "Most frequent changed colors (up to 16)": ["Ən çox dəyişmiş rənglər (16-dək)", "Наиболее частые изменённые цвета (до 16)"],
  "Review the native pixels before saving. The original and project palette stay unchanged.": ["Saxlamadan əvvəl orijinal ölçülü pikselləri yoxlayın. Mənbə və layihə palitrası dəyişmir.", "Проверьте нативные пиксели перед сохранением. Источник и палитра проекта не изменяются."],
  "Save reduced palette copy": ["Azaldılmış palitra nüsxəsini saxla", "Сохранить копию сокращённой палитры"],
  "Choose preview to inspect this frame.": ["Bu kadrı yoxlamaq üçün önizləmə seçin.", "Выберите предпросмотр для проверки этого кадра."],
  "That color is outside the locked project palette.": ["Bu rəng kilidli layihə palitrasından kənardadır.", "Этот цвет не входит в заблокированную палитру проекта."],
  "Choose a fully opaque source pixel, or type its exact color.": ["Tam qeyri-şəffaf mənbə pikseli seçin və ya dəqiq rəngini yazın.", "Выберите полностью непрозрачный исходный пиксель или введите его точный цвет."],
  "Allow raster copy": ["Raster nüsxəsinə icazə ver", "Разрешить растровую копию"],
  "Allow raster copy: bake layers and rigs into one editable pixel layer.": ["Raster nüsxəsinə icazə: qatlar və skeletlər bir redaktə olunan piksel qatında birləşdirilir.", "Разрешить растровую копию: свести слои и скелеты в один редактируемый пиксельный слой."],
  "Maximum shared colors": ["Maksimum ortaq rəng sayı", "Максимум общих цветов"],
  "Palette preview frame": ["Palitra önizləmə kadrı", "Кадр предпросмотра палитры"],
  "Project palette is locked. Result colors are restricted to the project palette.": ["Layihə palitrası kilidlidir. Nəticə rəngləri layihə palitrası ilə məhdudlaşdırılır.", "Палитра проекта заблокирована. Цвета результата ограничены палитрой проекта."],
  "Project palette is unlocked. Result colors adapt to this asset.": ["Layihə palitrası kilidsizdir. Nəticə rəngləri bu obyektə uyğunlaşır.", "Палитра проекта разблокирована. Цвета результата адаптируются к объекту."],
  "Source: {name}": ["Mənbə: {name}", "Источник: {name}"],
  "Pinned source colors": ["Sabitlənmiş mənbə rəngləri", "Закреплённые исходные цвета"],
  "Pin exact hex colors or click a fully opaque source pixel after preview. Pins must occur in the source.": ["Dəqiq HEX rənglərini sabitləyin və ya önizləmədən sonra tam qeyri-şəffaf mənbə pikselinə klikləyin. Sabitlənən rənglər mənbədə olmalıdır.", "Закрепите точные HEX-цвета или нажмите полностью непрозрачный исходный пиксель после предпросмотра. Цвета должны присутствовать в источнике."],
  "Reduce colors across all frames together. Transparency and dimensions are unchanged. No dithering, geometry changes or redraw. Each result is a separate editable raster copy.": ["Bütün kadrların rənglərini birgə azaldın. Şəffaflıq və ölçülər dəyişmir. Dithering, həndəsə dəyişməsi və yenidən çəkmə yoxdur. Nəticə ayrıca redaktə olunan raster nüsxədir.", "Сокращайте цвета всех кадров вместе. Прозрачность и размеры не меняются. Без дизеринга, изменения геометрии или перерисовки. Результат — отдельная редактируемая растровая копия."],
  'Native preview zoom': ['Bərpa olunmuş piksel önizləməsinin miqyası', 'Масштаб нативного предпросмотра'],
  "Image is entirely transparent.": ["Təsvir tam şəffafdır.", "Изображение полностью прозрачное."],
  "Not enough color transitions on both axes.": ["Hər iki oxda kifayət qədər rəng keçidi yoxdur.", "Недостаточно цветовых переходов по обеим осям."],
  "Pixel blocks do not share one exact grid.": ["Piksel blokları vahid dəqiq tora uyğun gəlmir.", "Пиксельные блоки не соответствуют единой точной сетке."],
  "All visible blocks match one exact scale.": ["Bütün görünən bloklar bir dəqiq miqyasa uyğundur.", "Все видимые блоки соответствуют одному точному масштабу."],
  "Several scales reconstruct the same source exactly.": ["Bir neçə miqyas eyni mənbəni dəqiq bərpa edir.", "Несколько масштабов точно восстанавливают один источник."],
  "Recover native pixel grid": ["Orijinal piksel torunu bərpa et", "Восстановить исходную пиксельную сетку"],
  "Recovered pixel sprite": ["Bərpa olunmuş piksel obyekti", "Восстановленный пиксельный спрайт"],
  "Inspect pixel grid": ["Piksel torunu yoxla", "Проверить пиксельную сетку"],
  "Preview selected grid": ["Seçilmiş toru önizlə", "Предпросмотр выбранной сетки"],
  "Create recovered editable copy": ["Bərpa olunmuş redaktə edilə bilən nüsxə yarat", "Создать редактируемую восстановленную копию"],
  "Original pixel image": ["Orijinal piksel təsviri", "Исходное пиксельное изображение"],
  "Recovered native pixel sprite": ["Bərpa olunmuş orijinal ölçülü obyekt", "Восстановленный нативный спрайт"],
  "Pixel comparison zoom": ["Piksel müqayisəsi miqyası", "Масштаб сравнения пикселей"],
  "Project changed; reopen pixel grid recovery.": ["Layihə dəyişdi; piksel torunun bərpasını yenidən açın.", "Проект изменился; откройте восстановление сетки снова."],
  "Input: {width} × {height} px": ["Giriş: {width} × {height} px", "Вход: {width} × {height} пк"],
  "An exact grid candidate was found. Select and inspect it.": ["Dəqiq tor namizədi tapıldı. Seçib yoxlayın.", "Найден кандидат точной сетки. Выберите и проверьте."],
  "Several exact grids are possible. Choose one manually.": ["Bir neçə dəqiq tor mümkündür. Birini əl ilə seçin.", "Возможны несколько точных сеток. Выберите вручную."],
  "No reliable exact grid was found. No image will be changed.": ["Etibarlı dəqiq tor tapılmadı. Təsvir dəyişdirilməyəcək.", "Надёжная точная сетка не найдена. Изображение не будет изменено."],
  "Inspect stretched X/Y pixel grids": ["X/Y istiqamətlərində dartılmış piksel torlarını yoxla", "Проверить растянутые пиксельные сетки X/Y"],
  "Different X and Y factors reconstruct this raster exactly, but do not prove its intended aspect ratio. Choose only if the source was stretched.": ["Fərqli X və Y miqyasları bu rastri dəqiq bərpa edir, amma nəzərdə tutulan en-hündürlük nisbətini sübut etmir. Yalnız mənbə dartılıbsa seçin.", "Разные масштабы X и Y точно восстанавливают растр, но не доказывают исходные пропорции. Выбирайте только для растянутого источника."],
  "X {scaleX}× / Y {scaleY}× grid · {width} × {height} px · offset {x}, {y}": ["X {scaleX}× / Y {scaleY}× tor · {width} × {height} px · sürüşmə {x}, {y}", "Сетка X {scaleX}× / Y {scaleY}× · {width} × {height} пк · смещение {x}, {y}"],
  "Reviewed rectangular blocks; output uses square native pixels.": ["Yoxlanılan düzbucaqlı bloklar; nəticədə kvadrat nativ piksellər istifadə olunur.", "Проверенные прямоугольные блоки; результат использует квадратные исходные пиксели."],
  "Select an explicit pixel grid": ["Piksel torunu dəqiq seçin", "Явно выберите пиксельную сетку"],
  "{scale}× grid · {width} × {height} px · offset {x}, {y}": ["{scale}× tor · {width} × {height} px · sürüşmə {x}, {y}", "{scale}× сетка · {width} × {height} пк · смещение {x}, {y}"],
  "Crop: {x}, {y} · {width} × {height} px · transparent padding removed: {pixels} px": ["Kəsim: {x}, {y} · {width} × {height} px · silinən şəffaf sahə: {pixels} px", "Обрезка: {x}, {y} · {width} × {height} пк · удалённая прозрачная область: {pixels} пк"],
  "Grid selected. Preview is required before saving.": ["Tor seçildi. Saxlamadan əvvəl önizləmə tələb olunur.", "Сетка выбрана. Перед сохранением необходим предпросмотр."],
  "Project changed; inspect the grid again.": ["Layihə dəyişdi; toru yenidən yoxlayın.", "Проект изменился; проверьте сетку снова."],
  "The grid was not recovered exactly.": ["Tor dəqiq bərpa edilmədi.", "Сетка не восстановлена точно."],
  "Recovered: {width} × {height} px. Exact block recovery; no palette snapping.": ["Bərpa: {width} × {height} px. Dəqiq blok bərpası; palitra dəyişmir.", "Восстановлено: {width} × {height} пк. Точные блоки; без привязки к палитре."],
  "Review the original and native pixels. Saving creates a separate editable copy.": ["Orijinal və bərpa olunmuş pikselləri yoxlayın. Saxlama ayrıca redaktə olunan nüsxə yaradır.", "Проверьте исходные и нативные пиксели. Сохранение создаёт отдельную редактируемую копию."],
  "Recover only exact repeated pixel grids. This does not generate new art, smooth edges or recolor the source. A preview never changes the project.": ["Yalnız dəqiq təkrarlanan piksel torlarını bərpa edir. Yeni rəsm yaratmır, kənarları hamarlamır və mənbənin rənglərini dəyişmir. Önizləmə layihəni dəyişmir.", "Восстанавливает только точные повторяющиеся пиксельные сетки. Не рисует новое изображение, не сглаживает края и не меняет цвета источника. Предпросмотр не меняет проект."],
  "Visible pixels: {visible}. Partial alpha: {partial}. Distinct colors: {colors}.": ["Görünən piksel: {visible}. Yarı şəffaf: {partial}. Fərqli rəng: {colors}.", "Видимые пиксели: {visible}. Полупрозрачные: {partial}. Цвета: {colors}."],
  "Locked palette: {count} pixels outside palette will be preserved.": ["Kilidli palitra: palitradan kənar {count} piksel qorunacaq.", "Заблокированная палитра: {count} пикселей вне палитры сохранятся."],
  "Inspect portable brush palette": ["Daşına bilən fırçanın palitrasını yoxla", "Проверить палитру переносимой кисти"],
  "Too many portable brush colors for this mapping editor.": ["Bu uyğunlaşdırma redaktorunda daşına bilən fırçanın rəng sayı həddindən çoxdur.", "Слишком много цветов переносимой кисти для редактора сопоставления."],
  "Stamp and base color": ["Möhür və baza rəngi", "Цвет штампа и базы"],
  "Stamp color": ["Möhür rəngi", "Цвет штампа"],
  "Base color": ["Baza rəngi", "Базовый цвет"],
  "Map color {color}": ["{color} rəngini uyğunlaşdır", "Сопоставить цвет {color}"],
  "Map every source and base color before previewing. Import never replaces the original file.": ["Önizləmədən əvvəl hər mənbə və baza rəngini uyğunlaşdırın. İdxal orijinal faylı əvəz etmir.", "Сопоставьте каждый исходный и базовый цвет перед предпросмотром. Импорт не заменяет исходный файл."],
  "Preview palette adaptation": ["Palitra uyğunlaşdırmasını önizlə", "Предпросмотр адаптации палитры"],
  "Choose a target color for every mapping row.": ["Hər uyğunlaşdırma sətri üçün hədəf rəngi seçin.", "Выберите целевой цвет в каждой строке сопоставления."],
  "Original portable brush": ["Orijinal daşına bilən fırça", "Исходная переносимая кисть"],
  "Palette-adapted brush": ["Palitraya uyğunlaşdırılmış fırça", "Кисть с адаптированной палитрой"],
  "Review the actual palette-adapted native pixels. The import creates a separate editable source.": ["Palitraya uyğunlaşdırılmış faktiki pikselləri yoxlayın. İdxal ayrıca redaktə olunan mənbə yaradır.", "Проверьте реальные нативные пиксели адаптированной палитры. Импорт создаёт отдельный редактируемый источник."],
  "Import reviewed palette adaptation": ["Yoxlanmış palitra uyğunlaşdırmasını idxal et", "Импортировать проверенную адаптацию палитры"],
  "Explicit brush palette adaptation": ["Fırça palitrasının açıq uyğunlaşdırılması", "Явная адаптация палитры кисти"],

  "Choose grayscale height guide": ["Boztonlu hündürlük bələdçisi seçin", "Выберите карту высот в оттенках серого"],
  "Native grayscale height guide": ["Piksel-dəqiq boztonlu hündürlük bələdçisi", "Нативная карта высот в оттенках серого"],
  "Height guide preview zoom": ["Hündürlük bələdçisi önizləməsinin miqyası", "Масштаб предпросмотра карты высот"],
  "Manual relief ramp": ["Əl ilə relyef ton sırası", "Ручная шкала рельефа"],
  "Manual light direction": ["Əl ilə işıq istiqaməti", "Ручное направление света"],
  "Relief ramp colors (darkest to lightest)": ["Relyef tonları (tünddən açığa)", "Цвета рельефа (от тёмного к светлому)"],
  "Create a grayscale guide with exactly the target canvas dimensions. A separate hidden layer on the same asset can be used.": ["Hədəf kətanla tam eyni ölçüdə boztonlu bələdçi yaradın. Eyni obyektdə ayrıca gizli qat istifadə edilə bilər.", "Создайте карту высот точно по размеру целевого холста. Можно использовать отдельный скрытый слой того же объекта."],
  "Choose an explicit grayscale height guide.": ["Aydın təyin edilmiş boztonlu hündürlük bələdçisini seçin.", "Выберите явно заданную карту высот в оттенках серого."],
  "Canvas selection is active. Review relief before applying.": ["Kətan seçimi aktivdir. Relyefi tətbiq etməzdən əvvəl yoxlayın.", "Выделение холста активно. Проверьте рельеф перед применением."],
  "Preview material relief": ["Material relyefini önizlə", "Предпросмотр рельефа материала"],
  "Choose 1–8 exact relief base colors.": ["1–8 dəqiq relyef baza rəngi seçin.", "Выберите 1–8 точных базовых цветов рельефа."],
  "Choose 3–8 ordered relief ramp colors.": ["3–8 sıralanmış relyef tonu seçin.", "Выберите 3–8 упорядоченных тонов рельефа."],
  "Material relief output zoom": ["Material relyefi nəticəsinin miqyası", "Масштаб результата рельефа материала"],
  "Changed relief pixels": ["Dəyişmiş relyef pikselləri", "Изменённые пиксели рельефа"],
  "Applied light: {light}. Ramp: {ramp}.": ["Tətbiq edilmiş işıq: {light}. Ton sırası: {ramp}.", "Применённый свет: {light}. Шкала: {ramp}."],
  "Lightened: {lightened}. Darkened: {darkened}. Flat: {flat}. Protected: {protected}.": ["Açıqlaşmış: {lightened}. Tündləşmiş: {darkened}. Düz sahə: {flat}. Qorunan: {protected}.", "Осветлено: {lightened}. Затемнено: {darkened}. Плоских: {flat}. Защищено: {protected}."],
  "Apply material relief": ["Material relyefini tətbiq et", "Применить рельеф материала"],
  "Directional material relief": ["İstiqamətli material relyefi", "Направленный рельеф материала"],
  "Paint a grayscale height guide at the exact same canvas size. Dark pixels are low, light pixels high; transparent guide pixels are excluded. Use a separate asset or hide a same-asset guide layer. No shape or texture is inferred.": ["Tam eyni kətan ölçüsündə boztonlu hündürlük bələdçisi çəkin. Tünd piksellər alçaq, açıq piksellər yüksəkdir; şəffaf piksellər nəzərə alınmır. Ayrı obyekt istifadə edin və ya eyni obyektdəki bələdçi qatını gizlədin. Forma və tekstura avtomatik müəyyən edilmir.", "Нарисуйте карту высот в оттенках серого точно по размеру холста. Тёмные пиксели — низкие, светлые — высокие; прозрачные исключаются. Используйте отдельный объект или скройте слой-карту в том же объекте. Форма и текстура не выводятся автоматически."],
  "No plane labels": ["Səth etiketləri yoxdur", "Без меток плоскостей"],
  "Plane label layer (optional)": ["Səth etiketi qatı (istəyə bağlı)", "Слой меток плоскостей (необязательно)"],
  "Optional authored plane labels: use distinct opaque grayscale values 1–255 for different surfaces, and exactly the same transparent pixels as the height guide. The tool samples only within one labeled plane; it does not infer geometry.": ["İstəyə bağlı əl ilə çəkilmiş səth etiketləri: fərqli səthlər üçün 1–255 arası fərqli qeyri-şəffaf boz tonlardan istifadə edin. Şəffaf piksellər hündürlük bələdçisi ilə tam eyni olmalıdır. Alət yalnız eyni etiketli səth daxilində nümunə götürür, həndəsəni özü müəyyənləşdirmir.", "Необязательные рисованные метки: задайте отдельные непрозрачные оттенки серого 1–255 для разных поверхностей. Прозрачные пиксели должны точно совпадать с картой высот. Инструмент берёт образцы только внутри одной размеченной плоскости и не выводит геометрию."],
  "Authored planes: {count}. Plane boundary pixels: {boundary}.": ["Əl ilə etiketlənmiş səthlər: {count}. Səth sərhədindəki piksellər: {boundary}.", "Размеченных плоскостей: {count}. Пикселей на границах плоскостей: {boundary}."],
  "Height guide asset": ["Hündürlük bələdçisi obyekti", "Объект карты высот"],
  "Height guide layer": ["Hündürlük bələdçisi qatı", "Слой карты высот"],
  "Exact relief base colors": ["Dəqiq relyef baza rəngləri", "Точные базовые цвета рельефа"],
  "Relief ramp source": ["Relyef tonlarının mənbəyi", "Источник шкалы рельефа"],
  "Relief light source": ["Relyef işıq mənbəyi", "Источник света рельефа"],
  "Relief depth": ["Relyef dərinliyi", "Глубина рельефа"],
  "Height sampling radius (px)": ["Hündürlük nümunəsi radiusu (px)", "Радиус считывания высоты (пк)"],
  "Maximum ramp steps": ["Maksimum ton pillələri", "Максимум ступеней шкалы"],
  "Slope threshold (%)": ["Meyillik həddi (%)", "Порог наклона (%)"],
  "3. Material relief": ["3. Material relyefi", "3. Рельеф материала"],
  "Use saved material masks as planes": ["Saxlanmış material maskalarını səth kimi istifadə et", "Использовать сохранённые маски материалов как плоскости"],
  "Choose named plane masks": ["Adlandırılmış səth maskalarını seçin", "Выберите именованные маски плоскостей"],
  "Choose 2–8 saved material masks on this sprite. Masks must not overlap; every opaque height-guide pixel must belong to exactly one chosen mask.": ["Bu spritdə 2–8 saxlanmış material maskasını seçin. Maskalar üst-üstə düşməməli, hündürlük bələdçisinin hər qeyri-şəffaf pikseli seçilmiş maskalardan yalnız birinə aid olmalıdır.", "Выберите 2–8 сохранённых масок материалов спрайта. Маски не должны перекрываться; каждый непрозрачный пиксель карты высот должен принадлежать ровно одной выбранной маске."],
  "For saved material masks, native stamps and authored height relief, use Material brush studio.": ["Saxlanmış material maskaları, piksel-dəqiq möhürlər və əl ilə çəkilmiş hündürlük relyefi üçün Material fırçası studiyasından istifadə edin.", "Для сохранённых масок материалов, нативных штампов и рисованного рельефа используйте студию материальных кистей."],
  "Choose 2–8 distinct named material masks as planes": ["Səth kimi 2–8 fərqli adlandırılmış material maskası seçin.", "Выберите 2–8 различных именованных масок материалов как плоскости."],
  "Named plane material masks overlap; explicitly separate their regions": ["Səth maskaları üst-üstə düşür; sahələrini ayrılıqda dəqiqləşdirin.", "Маски плоскостей перекрываются; явно разделите их области."],
  "Plane material masks must match the height guide canvas": ["Səth material maskaları hündürlük bələdçisinin kətan ölçüsünə uyğun olmalıdır.", "Маски материалов плоскостей должны соответствовать холсту карты высот."],
  "Opaque height guide pixel has no named plane material mask": ["Hündürlük bələdçisinin qeyri-şəffaf pikseli heç bir səth maskasına aid deyil.", "Непрозрачный пиксель карты высот не входит ни в одну именованную маску плоскости."],
  "Every named plane material mask must contain an opaque height sample": ["Hər adlandırılmış səth maskasında qeyri-şəffaf hündürlük nümunəsi olmalıdır.", "Каждая именованная маска плоскости должна содержать непрозрачный образец высоты."],
  "Choose either a grayscale plane guide layer or named material masks, not both": ["Boztonlu səth etiketi qatını və ya adlandırılmış material maskalarını seçin, hər ikisini yox.", "Выберите слой серых меток или именованные маски материалов, но не оба варианта."],
  "Named plane material mask not found on the target asset": ["Hədəf obyektdə adlandırılmış səth maskası tapılmadı.", "Именованная маска плоскости в целевом объекте не найдена."],
  "Plane guide must be distinct from the height and target raster layers": ["Səth etiketi qatı hündürlük və hədəf rastr qatlarından fərqli olmalıdır.", "Слой меток должен отличаться от карты высот и целевого растрового слоя."],
  "Hide a same-asset plane guide layer before shading the artwork": ["İşıq-kölgə tətbiqindən əvvəl eyni obyektdəki səth etiketi qatını gizlədin.", "Перед затенением скройте слой меток в том же объекте."],
  "Plane guide requires a native static canvas-aligned raster without masks, transforms or overrides": ["Səth etiketi kətana uyğun, maskasız, çevrilməsiz və əvəzlənməsiz statik rastr olmalıdır.", "Для карты меток нужен статический растровый слой без масок, трансформаций и переопределений, выровненный по холсту."],
  "Plane guide must be fully opaque grayscale or transparent": ["Səth etiketi tam qeyri-şəffaf boztonlu və ya tam şəffaf olmalıdır.", "Метки должны быть полностью непрозрачными серыми или прозрачными."],
  "Plane guide must match height guide alpha coverage exactly": ["Səth etiketi qatının şəffaflıq sahəsi hündürlük bələdçisi ilə tam eyni olmalıdır.", "Прозрачность карты меток должна точно совпадать с картой высот."],
  "Plane guide requires opaque nonzero grayscale IDs (1–255)": ["Səth etiketləri sıfırdan fərqli qeyri-şəffaf boz tonlar olmalıdır (1–255).", "Метки должны быть ненулевыми непрозрачными оттенками серого (1–255)."],
  "Height guide must be grayscale, not a colored reference image": ["Hündürlük bələdçisi rəngli referans deyil, boztonlu olmalıdır.", "Карта высот должна быть серой, а не цветным референсом."],
  "Height guide must use the exact target canvas dimensions; no resize": ["Hündürlük bələdçisi hədəf kətanla tam eyni ölçüdə olmalıdır; ölçünü dəyişmək olmaz.", "Карта высот должна точно соответствовать размерам целевого холста; изменение размера запрещено."],
  "Relief ramp must be strictly ordered darkest to lightest": ["Relyef tonları tünddən açığa ciddi ardıcıllıqla sıralanmalıdır.", "Шкала рельефа должна строго идти от тёмного к светлому."],
  "Relief base colors must be unique, exact members of the chosen ramp": ["Relyef baza rəngləri unikal və seçilmiş ton sırasının dəqiq üzvləri olmalıdır.", "Базовые цвета рельефа должны быть уникальными и точно входить в выбранную шкалу."],
  "Every relief ramp color must exist in the locked project palette": ["Hər relyef tonu kilidli layihə palitrasında olmalıdır.", "Каждый цвет рельефа должен входить в заблокированную палитру проекта."],
  "Height guide must be fully opaque grayscale or transparent": ["Hündürlük bələdçisi tam qeyri-şəffaf boztonlu və ya tam şəffaf olmalıdır.", "Карта высот должна быть полностью непрозрачной серой или прозрачной."],

  "Teal added · Orange removed · Muted retained · Violet protected and unchanged.": ["Firuzəyi: əlavə · Narıncı: silinmiş · Solğun: saxlanmış · Bənövşəyi: qorunan və dəyişməyən.", "Бирюзовый: добавлено · Оранжевый: удалено · Приглушённый: сохранено · Фиолетовый: защищено и не меняется."],
  "Add selection pixels": ["Seçimə piksellər əlavə et", "Добавить пиксели выделения"],
  "Subtract selection pixels": ["Seçimdən piksellər çıxar", "Вычесть пиксели выделения"],
  "Named material mask delta overlay": ["Material maskasının dəyişiklik görüntüsü", "Наложение изменений именованной маски материала"],
  "Mask refinement zoom": ["Maska redaktəsinin miqyası", "Масштаб уточнения маски"],
  "Choose a saved mask and activate or create a canvas selection first.": ["Əvvəlcə saxlanmış maska seçin və kətan seçimini aktiv edin və ya yaradın.", "Сначала выберите сохранённую маску и активируйте или создайте выделение холста."],
  "Added: {added}. Removed: {removed}. Retained: {retained}. Protected differences: {blocked}.": ["Əlavə: {added}. Silinmiş: {removed}. Saxlanmış: {retained}. Qorunan fərqlər: {blocked}.", "Добавлено: {added}. Удалено: {removed}. Сохранено: {retained}. Защищённых различий: {blocked}."],
  "Preview saved mask update": ["Saxlanmış maska yeniləməsini önizlə", "Предпросмотр обновления сохранённой маски"],
  "Apply saved mask update": ["Saxlanmış maska yeniləməsini tətbiq et", "Применить обновление сохранённой маски"],
  "Saved mask updated. Active selection and artwork remain unchanged.": ["Saxlanmış maska yeniləndi. Aktiv seçim və rəsm dəyişmədi.", "Сохранённая маска обновлена. Активное выделение и рисунок не изменились."],
  "Refine or update saved mask": ["Saxlanmış maskanı dəqiqləşdir və ya yenilə", "Уточнить или обновить сохранённую маску"],
  "Activate the named mask, then paint add/subtract strokes on the current editable selection. Each stroke has one Undo. Preview and apply to update only the saved mask; the artwork is never painted.": ["Adlandırılmış maskanı aktiv edin, cari redaktə olunan seçimə əlavə/çıxarma vuruşları çəkin. Hər vuruş bir Undo-dur. Yalnız saxlanmış maskanı yeniləmək üçün önizləyin və tətbiq edin; rəsm heç vaxt rənglənmir.", "Активируйте именованную маску, затем добавляйте или вычитайте мазки текущего редактируемого выделения. Каждый мазок имеет одну отмену. Предпросмотр и применение обновляют только сохранённую маску; рисунок не меняется."],
  "Mask refinement mode": ["Maska redaktə rejimi", "Режим уточнения маски"],
  "Material mask update needs a binary selection (opaque white or transparent black)": ["Maska yeniləməsi ikili seçim (tam qeyri-şəffaf ağ və ya şəffaf qara) tələb edir.", "Обновлению маски нужно бинарное выделение (непрозрачный белый или прозрачный чёрный)."],
  "Cannot replace a named material mask with an empty mask": ["Adlandırılmış material maskası boş maska ilə əvəz edilə bilməz.", "Именованную маску материала нельзя заменить пустой маской."],
  "Material mask update changed; preview again": ["Maska yeniləməsi dəyişib; yenidən önizləyin.", "Обновление маски изменилось; обновите предпросмотр."],
  "No unprotected material mask pixels would change": ["Qorunmayan maska pikselləri dəyişməyəcək.", "Ни один незащищённый пиксель маски не изменится."],

  "Choose material brush preset": ["Material fırçası reseptini seçin", "Выберите пресет материальной кисти"],
  "No saved brush loaded. The fields below define a custom brush.": ["Saxlanmış fırça yüklənməyib. Aşağıdakı sahələr fərdi fırçanı təyin edir.", "Сохранённая кисть не загружена. Поля ниже задают пользовательскую кисть."],
  "Ready source crop": ["Mənbə kəsimi hazırdır", "Исходная область готова"],
  "Missing source asset or layer": ["Mənbə obyekti və ya qatı yoxdur", "Исходный объект или слой отсутствует"],
  "Stale source crop": ["Mənbə kəsimi köhnəlib", "Исходная область устарела"],
  "Brush preset: {name}. {state}.": ["Fırça resepti: {name}. {state}.", "Пресет кисти: {name}. {state}."],
  "The current locked palette is not compatible.": ["Cari kilidli palitra uyğun deyil.", "Текущая заблокированная палитра несовместима."],
  "Brush parameters changed. This is a custom brush now; save or explicitly update the preset to reuse it.": ["Fırça parametrləri dəyişib. Bu, artıq fərdi fırçadır; təkrar istifadə üçün saxlayın və ya resepti açıq şəkildə yeniləyin.", "Параметры кисти изменились. Это пользовательская кисть; сохраните её или явно обновите пресет для повторного использования."],
  "Enter a brush preset name.": ["Fırça reseptinin adını daxil edin.", "Введите имя пресета кисти."],
  "Brush preset saved and source crop pinned.": ["Fırça resepti saxlanıldı, mənbə kəsimi sabitləndi.", "Пресет кисти сохранён, исходная область зафиксирована."],
  "Update selected brush preset": ["Seçilmiş fırça reseptini yenilə", "Обновить выбранный пресет кисти"],
  "Remove brush preset": ["Fırça reseptini sil", "Удалить пресет кисти"],
  "Brush preset removed; source artwork is unchanged.": ["Fırça resepti silindi; mənbə rəsm dəyişmədi.", "Пресет кисти удалён; исходный рисунок не изменён."],
  "Export portable brush JSON": ["Daşına bilən fırça JSON-unu ixrac et", "Экспортировать переносимый JSON кисти"],
  "Import portable brush": ["Daşına bilən fırçanı idxal et", "Импортировать переносимую кисть"],
  "Choose a portable brush JSON file.": ["Daşına bilən fırça JSON faylı seçin.", "Выберите переносимый JSON-файл кисти."],
  "Invalid or oversized material brush file": ["Material fırçası faylı düzgün deyil və ya həddindən böyükdür.", "Неверный или слишком большой файл кисти материала."],
  "Portable brush imported as a separate editable source.": ["Daşına bilən fırça ayrıca redaktə olunan mənbə kimi idxal edildi.", "Переносимая кисть импортирована как отдельный редактируемый источник."],
  "Reusable material brush presets": ["Təkrar istifadə olunan material fırçası reseptləri", "Многоразовые пресеты материальной кисти"],
  "A preset pins the exact source crop and brush settings. Editing the crop requires explicit re-save. Only base colors may be overridden when replaying a loaded preset.": ["Resept dəqiq mənbə kəsimini və fırça parametrlərini saxlayır. Kəsimi dəyişdikdə açıq şəkildə yenidən saxlamaq lazımdır. Yüklənmiş reseptdə yalnız baza rəngləri əvəz edilə bilər.", "Пресет фиксирует точную исходную область и параметры кисти. Изменение области требует явного повторного сохранения. У загруженного пресета можно переопределить только основные цвета."],
  "Saved material brush preset": ["Saxlanmış material fırçası resepti", "Сохранённый пресет материальной кисти"],
  "Brush preset name": ["Fırça reseptinin adı", "Имя пресета кисти"],
  "Portable brush file": ["Daşına bilən fırça faylı", "Переносимый файл кисти"],
  "Portable import name (optional)": ["İdxal adı (istəyə görə)", "Имя импорта (необязательно)"],
  "source asset missing": ["mənbə obyekti yoxdur", "исходный объект отсутствует"],
  "source layer missing": ["mənbə qatı yoxdur", "исходный слой отсутствует"],
  "source crop is no longer a valid native texture": ["mənbə kəsimi artıq düzgün orijinal tekstura deyil", "исходная область больше не является допустимой нативной текстурой"],
  "source crop pixels changed": ["mənbə kəsiminin pikselləri dəyişib", "пиксели исходной области изменились"],
  "Material brush preset source is stale; explicitly review and save again": ["Fırça reseptinin mənbəyi köhnəlib; açıq şəkildə yoxlayıb yenidən saxlayın.", "Источник пресета кисти устарел; явно проверьте и сохраните снова."],
  "Material brush preset source is missing; explicitly review and save again": ["Fırça reseptinin mənbəyi yoxdur; açıq şəkildə yoxlayıb yenidən saxlayın.", "Источник пресета кисти отсутствует; явно проверьте и сохраните снова."],
  "Duplicate material brush preset name": ["Material fırçası reseptinin adı artıq istifadə olunur.", "Имя пресета материальной кисти уже занято."],
  "Material brush preset limit of 32 reached": ["32 material fırçası resepti limitinə çatılıb.", "Достигнут предел в 32 пресета материальной кисти."],

  "Edit saved native contour": ["Saxlanmış piksel-dəqiq konturu redaktə et", "Редактировать сохранённый нативный контур"],
  "Native contour pixels or canvas size changed; create a separate contour layer to preserve manual edits": ["Konturun pikselləri və ya kətan ölçüsü dəyişib; əl ilə edilən düzəlişləri qorumaq üçün ayrıca kontur qatı yaradın.", "Пиксели контура или размер холста изменились; создайте отдельный слой для сохранения ручных правок."],
  "Native contour layer must be unlocked, visible, aligned, unmasked and normal blend; restore layout or create a separate layer": ["Kontur qatı açıq, görünən, hizalanmış, maskasız və normal qarışdırma rejimində olmalıdır; düzülüşü bərpa edin və ya ayrıca qat yaradın.", "Слой контура должен быть разблокированным, видимым, выровненным, без маски и с обычным смешиванием; восстановите его или создайте отдельный слой."],
  "Native contour requires complete selection coverage of changed pixels": ["Kontur üçün dəyişən bütün piksellər seçilmiş olmalıdır.", "Контур требует полного покрытия выделением всех изменяемых пикселей."],
  "Native contour changes a protected pixel, including old pixels removed by the new shape": ["Kontur qorunan pikseli dəyişir, o cümlədən yeni formanın sildiyi köhnə pikselləri.", "Контур изменяет защищённый пиксель, включая старые пиксели, удаляемые новой формой."],
  "Native contour would not change any raster pixels": ["Kontur heç bir rastr pikselini dəyişdirməz.", "Контур не изменит ни одного растрового пикселя."],
  "Native contour changed; preview again": ["Kontur dəyişib; yenidən önizləyin.", "Контур изменился; обновите предпросмотр."],
  "Native contours require a standalone static raster asset at most 256 pixels per side": ["Piksel-dəqiq kontur ən çox 256 piksel ölçülü müstəqil statik rastr obyekt tələb edir.", "Нативному контуру нужен самостоятельный статический растровый объект до 256 пикселей на сторону."],

  "Native contour": ["Piksel-dəqiq kontur", "Нативный контур"],
  "Paint current raster layer": ["Cari rastr qatını rənglə", "Рисовать на текущем растровом слое"],
  "Create editable contour layer": ["Redaktə olunan kontur qatı yarat", "Создать редактируемый слой контура"],
  "Edit saved contour layer": ["Saxlanmış kontur qatını redaktə et", "Редактировать сохранённый слой контура"],
  "Update editable contour": ["Redaktə olunan konturu yenilə", "Обновить редактируемый контур"],
  "Add vertices": ["Təpələr əlavə et", "Добавлять вершины"],
  "Move vertices and control points": ["Təpələri və idarə nöqtələrini köçür", "Перемещать вершины и контрольные точки"],
  "Contour layer name": ["Kontur qatının adı", "Имя слоя контура"],
  "Re-render the saved native contour layer from its editable control points. Other layers are unchanged.": ["Saxlanmış piksel-dəqiq kontur qatını redaktə olunan idarə nöqtələrindən yenidən yarat. Digər qatlar dəyişmir.", "Перерисуйте сохранённый нативный слой контура из редактируемых контрольных точек. Другие слои не меняются."],
  "Create a separate native contour layer whose vertices and curves can be reopened later. Existing raster artwork is unchanged.": ["Təpələri və əyriləri sonradan açıla bilən ayrıca piksel-dəqiq kontur qatı yarat. Mövcud rastr rəsm dəyişmir.", "Создайте отдельный нативный слой контура, вершины и кривые которого можно открыть повторно. Исходный растр не меняется."],
  "Choose a yellow vertex or blue control point.": ["Sarı təpə və ya mavi idarə nöqtəsi seçin.", "Выберите жёлтую вершину или синюю контрольную точку."],
  "Native contour mode": ["Piksel-dəqiq kontur rejimi", "Режим нативного контура"],
  "Point editing mode": ["Nöqtə redaktə rejimi", "Режим изменения точек"],
  "Saved contour cannot be replaced. Create a new layer instead.": ["Saxlanmış kontur əvəz edilə bilməz. Ayrı yeni qat yaradın.", "Сохранённый контур нельзя заменить. Создайте новый слой."],

  "Material brush studio": ["Material fırçası studiyası", "Студия материальной кисти"],
  "Project changed; reopen Material brush studio.": ["Layihə dəyişib; Material fırçası studiyasını yenidən açın.", "Проект изменился; снова откройте студию материальной кисти."],
  "Material area": ["Material sahəsi", "Область материала"],
  "Choose an opaque material pixel.": ["Tam qeyri-şəffaf material pikselini seçin.", "Выберите непрозрачный пиксель материала."],
  "Choose 1–256 exact mask colors.": ["1–256 dəqiq maska rəngi seçin.", "Выберите 1–256 точных цветов маски."],
  "Up to 256 exact mask colors. Paste HEX values separated by spaces, commas or new lines. Stamp and relief colors remain separate (up to 16).": ["256-dək dəqiq maska rəngi. HEX dəyərlərini boşluq, vergül və ya yeni sətirlə ayırıb yapışdırın. Möhür və relyef rəngləri ayrıca qalır (16-dək).", "До 256 точных цветов маски. Вставьте HEX через пробел, запятую или новую строку. Цвета штампа и рельефа остаются отдельными (до 16)."],
  "Choose up to 16 exact base colors.": ["Ən çox 16 dəqiq baza rəngi seçin.", "Выберите до 16 точных основных цветов."],
  "Choose up to 16 seed pixels.": ["Ən çox 16 başlanğıc pikseli seçin.", "Выберите до 16 начальных пикселей."],
  "Visible material source": ["Görünən material mənbəyi", "Видимый источник материала"],
  "Seed pixels: {count}.": ["Başlanğıc piksellər: {count}.", "Начальных пикселей: {count}."],
  "Use topmost layer ownership": ["Ən üst görünən qatın piksellərini seç", "Выбирать пиксели верхнего видимого слоя"],
  "Include pixels owned by the topmost selected layer even when the same color is underneath. Covered, blended and protected pixels are excluded. This does not identify materials.": ["Alt qatda eyni rəng olsa belə, seçilmiş ən üst qata məxsus pikselləri daxil edir. Örtülmüş, qarışmış və qorunan piksellər daxil edilmir. Materialları avtomatik tanımır.", "Включает пиксели верхнего выбранного слоя, даже если цвет совпадает с нижним. Перекрытые, смешанные и защищённые пиксели исключаются. Материалы не распознаются."],
  "Choose saved material mask": ["Saxlanmış material maskasını seçin", "Выберите сохранённую маску материала"],
  "Canvas selection is active. Review or apply a stamp below.": ["Kətan seçimi aktivdir. Aşağıda möhürü önizləyin və tətbiq edin.", "Выделение холста активно. Проверьте или примените штамп ниже."],
  "No canvas selection is active. Preview, save and activate a material mask first.": ["Kətan seçimi aktiv deyil. Əvvəlcə material maskasını önizləyin, saxlayın və aktiv edin.", "Нет активного выделения. Сначала проверьте, сохраните и активируйте маску материала."],
  "Preview material mask": ["Material maskasını önizlə", "Предпросмотр маски материала"],
  "Choose 1–8 visible material layers.": ["1–8 görünən material qatı seçin.", "Выберите 1–8 видимых слоёв материала."],
  "Click at least one seed pixel, or turn off connected seeds.": ["Ən azı bir başlanğıc pikselinə klikləyin və ya əlaqəli başlanğıc rejimini söndürün.", "Нажмите хотя бы один начальный пиксель или отключите связный режим."],
  "Material mask overlay": ["Material maskasının üst görüntüsü", "Наложение маски материала"],
  "Selected: {selected}. Candidate: {candidate}. Protected: {protected}.": ["Seçilmiş: {selected}. Namizəd: {candidate}. Qorunan: {protected}.", "Выделено: {selected}. Кандидатов: {candidate}. Защищено: {protected}."],
  "Save reviewed mask": ["Yoxlanmış maskanı saxla", "Сохранить проверенную маску"],
  "Enter a material mask name.": ["Material maskasının adını daxil edin.", "Введите имя маски материала."],
  "Material mask saved. Activate it to use as the editable canvas selection.": ["Material maskası saxlanıldı. Kətanın redaktə olunan seçimi kimi istifadə etmək üçün aktiv edin.", "Маска сохранена. Активируйте её для использования как редактируемое выделение холста."],
  "Activate mask selection": ["Maska seçimini aktiv et", "Активировать выделение маски"],
  "Material mask is active as the editable canvas selection.": ["Material maskası kətanın redaktə olunan seçimi kimi aktivdir.", "Маска материала активна как редактируемое выделение холста."],
  "Remove saved mask": ["Saxlanmış maskanı sil", "Удалить сохранённую маску"],
  "Saved material mask removed.": ["Saxlanmış material maskası silindi.", "Сохранённая маска материала удалена."],
  "Clear seed pixels": ["Başlanğıc pikselləri təmizlə", "Очистить начальные пиксели"],
  "Intersect with selection": ["Seçimlə kəsişdir", "Пересечь с выделением"],
  "Fixed orientation": ["Sabit istiqamət", "Фиксированная ориентация"],
  "Horizontal mirror variation": ["Üfüqi güzgü variasiyası", "Горизонтальная зеркальная вариация"],
  "Both-axis mirror variation": ["İki ox üzrə güzgü variasiyası", "Зеркальная вариация по обеим осям"],
  "Native stamp source": ["Piksel-dəqiq möhür mənbəyi", "Нативный источник штампа"],
  "Stamp source zoom": ["Möhür mənbəyinin miqyası", "Масштаб источника штампа"],
  "The stamp path has too many points.": ["Möhür cığırında həddindən çox nöqtə var.", "В пути штампа слишком много точек."],
  "Path points: {count}.": ["Cığır nöqtələri: {count}.", "Точек пути: {count}."],
  "Material brush target": ["Material fırçasının hədəfi", "Цель материальной кисти"],
  "Target preview zoom": ["Hədəf önizləməsinin miqyası", "Масштаб предпросмотра цели"],
  "Remove last path point": ["Son cığır nöqtəsini sil", "Удалить последнюю точку пути"],
  "Clear stamp path": ["Möhür cığırını təmizlə", "Очистить путь штампа"],
  "Preview material stamp": ["Material möhürünü önizlə", "Предпросмотр штампа материала"],
  "Activate a material selection first.": ["Əvvəlcə material seçimini aktiv edin.", "Сначала активируйте выделение материала."],
  "Click the target image to place stamp path points.": ["Möhür cığırının nöqtələrini yerləşdirmək üçün hədəf şəklinə klikləyin.", "Нажмите на целевое изображение для размещения точек пути штампа."],
  "Material stamp preview zoom": ["Material möhürü önizləməsinin miqyası", "Масштаб предпросмотра штампа материала"],
  "Material stamp preview ready. Review before applying one Undo.": ["Material möhürünün önizləməsi hazırdır. Bir Undo ilə tətbiq etməzdən əvvəl yoxlayın.", "Предпросмотр штампа готов. Проверьте перед применением с одной операцией отмены."],
  "Apply material stamp": ["Material möhürünü tətbiq et", "Применить штамп материала"],
  "1. Material mask": ["1. Material maskası", "1. Маска материала"],
  "2. Material stamp": ["2. Material möhürü", "2. Штамп материала"],
  "Define a material area": ["Material sahəsini təyin et", "Определение области материала"],
  "Click exact opaque source pixels to collect RGB colors and optional connected seeds. This is a deterministic mask, not object recognition.": ["Dəqiq RGB rəngləri və əlaqəli başlanğıc nöqtələrini seçmək üçün qeyri-şəffaf mənbə piksellərinə klikləyin. Bu, obyekt tanıma deyil, deterministik maskadır.", "Нажмите непрозрачные пиксели источника для выбора RGB-цветов и начальных точек связных областей. Это детерминированная маска, не распознавание объектов."],
  "Material layers": ["Material qatları", "Слои материала"],
  "Exact material colors": ["Dəqiq material rəngləri", "Точные цвета материала"],
  "Use connected seed pixels": ["Əlaqəli başlanğıc piksellərindən istifadə et", "Использовать связные начальные пиксели"],
  "Material mask name": ["Material maskasının adı", "Имя маски материала"],
  "Saved material masks": ["Saxlanmış material maskaları", "Сохранённые маски материала"],
  "Stamp native material details": ["Piksel-dəqiq material detalları möhürlə", "Штамповка нативных деталей материала"],
  "Choose an editable raster stamp from your asset library. Transparent pixels in the native crop leave the target untouched. Create stamps using the normal canvas tools.": ["Obyekt kitabxanasından redaktə olunan rastr möhürü seçin. Orijinal kəsimdə şəffaf piksellər hədəfə toxunmur. Möhürü adi kətan alətləri ilə yaratmaq olar.", "Выберите редактируемый растровый штамп из библиотеки. Прозрачные пиксели нативной области не меняют цель. Создавайте штампы обычными инструментами холста."],
  "Stamp source asset": ["Möhürün mənbə obyekti", "Исходный объект штампа"],
  "Stamp source layer": ["Möhürün mənbə qatı", "Исходный слой штампа"],
  "Crop X (px)": ["Kəsim X (px)", "Обрезка X (пк)"],
  "Crop Y (px)": ["Kəsim Y (px)", "Обрезка Y (пк)"],
  "Crop width (px)": ["Kəsimin eni (px)", "Ширина обрезки (пк)"],
  "Crop height (px)": ["Kəsimin hündürlüyü (px)", "Высота обрезки (пк)"],
  "Click target pixels to define a path. Native dabs repeat at the chosen spacing; the preview shows actual output.": ["Cığırı təyin etmək üçün hədəf piksellərinə klikləyin. Orijinal möhürlər seçilmiş intervalda təkrarlanır; önizləmə faktiki nəticəni göstərir.", "Нажмите пиксели цели для задания пути. Нативные отпечатки повторяются с выбранным интервалом; предпросмотр показывает реальный результат."],
  "Stamp spacing (px)": ["Möhür intervalı (px)", "Интервал штампа (пк)"],
  "Stamp rotation": ["Möhür döndürülməsi", "Поворот штампа"],
  "Stamp variation": ["Möhür variasiyası", "Вариация штампа"],
  "Contour margin (px)": ["Kontur məsafəsi (px)", "Отступ от контура (пк)"],
  "Material brush needs a visible static aligned raster layer.": ["Material fırçası görünən, statik və kətanla hizalanmış rastr qatı tələb edir.", "Материальной кисти нужен видимый статический выровненный растровый слой."],
  "Material seed must be an eligible visible, unprotected matching pixel": ["Maskanın başlanğıcı görünən, qorunmayan və uyğun rəngli piksel olmalıdır.", "Начальная точка должна быть видимым незащищённым пикселем подходящего цвета."],
  "Material mask name is already in use": ["Material maskasının adı artıq istifadə olunur.", "Имя маски материала уже занято."],
  "An asset can have at most eight named material masks": ["Bir obyektdə ən çox səkkiz adlandırılmış material maskası ola bilər.", "В объекте может быть не более восьми именованных масок материала."],
  "Material brush source, selection or recipe changed; preview again": ["Möhür mənbəyi, seçim və ya resept dəyişib; yenidən önizləyin.", "Источник, выделение или рецепт кисти изменились; обновите предпросмотр."],
  "Texture source rectangle has no opaque texture pixels": ["Möhür mənbəyinin kəsimində qeyri-şəffaf tekstura pikselləri yoxdur.", "В исходной области штампа нет непрозрачных пикселей текстуры."],
  "Texture source must use fully opaque or transparent native pixels": ["Möhür mənbəyi tam qeyri-şəffaf və ya tam şəffaf orijinal piksellər istifadə etməlidir.", "Источник штампа должен содержать только полностью непрозрачные или прозрачные нативные пиксели."],

  "Native path output zoom": ["Piksel-dəqiq cığır nəticəsinin miqyası", "Масштаб результата нативного пути"],
  "Applying paints the existing raster layer in one Undo. Guide vertices and handles are not saved as editable vector paths.": ["Tətbiq etmə mövcud rastr qatını bir Undo ilə rəngləyir. Bələdçi təpələri və idarə nöqtələri redaktə olunan vektor cığırları kimi saxlanmır.", "Применение рисует на существующем растровом слое с одной операцией отмены. Направляющие вершины и ручки не сохраняются как редактируемые векторные пути."],

  "Native path has more than 128 source segments": ["Piksel-dəqiq cığır 128-dən çox ilkin seqmentə malikdir.", "Нативный путь содержит более 128 исходных сегментов."],
  "Closed contours require equal stroke widths.": ["Qapalı konturda xəttin başlanğıc və son enləri eyni olmalıdır.", "Замкнутые контуры требуют равной начальной и конечной ширины."],
  "Native path requires an aligned visible static normal-blend raster layer without transforms, masks or overrides (max 256px)": ["Piksel-dəqiq cığır üçün görünən, statik, normal tipli rastr qatı lazımdır: transformasiya, maska və kadr fərqi olmamalıdır (ən çox 256 px).", "Нативный путь требует видимый выровненный статический растровый слой без трансформаций, масок или переопределений, обычный режим смешивания (до 256 пк)."],
  "Native stroke extends outside canvas": ["Piksel-dəqiq xətt kətanın sərhədindən çıxır.", "Нативный мазок выходит за пределы холста."],
  "Native path changed; preview again": ["Cığır dəyişib; yenidən önizləyin.", "Путь изменился; обновите предпросмотр."],
  "Native path refuses partial-alpha selection pixels": ["Piksel-dəqiq cığır yarı-şəffaf seçim piksellərini qəbul etmir.", "Нативный путь не поддерживает частично прозрачные пиксели выделения."],
  "Native path intersects a saved protected region": ["Cığır qorunan sahə ilə kəsişir.", "Путь пересекает сохранённую защищённую область."],
  "No selected pixels would change": ["Seçilmiş piksellər dəyişməyəcək.", "Выбранные пиксели не изменятся."],
  "Shade mode always works at full opacity.": ["Ton rejimi həmişə 100% qeyri-şəffaf işləyir.", "Тоновый режим всегда использует полную непрозрачность."],

  "Native polygon and path": ["Piksel-dəqiq çoxbucaqlı və cığır", "Нативный многоугольник и путь"],
  "Native path preview": ["Piksel-dəqiq cığır önizləməsi", "Нативный предпросмотр пути"],
  "Project changed; reopen native path.": ["Layihə dəyişib; piksel-dəqiq cığırı yenidən açın.", "Проект изменился; снова откройте нативный путь."],
  "Contour {index}": ["Kontur {index}", "Контур {index}"],
  "Vertex {index} X": ["Təpə {index} X", "Вершина {index} X"],
  "Vertex {index} Y": ["Təpə {index} Y", "Вершина {index} Y"],
  "Remove vertex": ["Təpəni sil", "Удалить вершину"],
  "Vertices: {count}.": ["Təpələr: {count}.", "Вершин: {count}."],
  "At most 128 vertices per contour.": ["Hər konturda ən çox 128 təpə ola bilər.", "Не более 128 вершин на контур."],
  "Add contour": ["Kontur əlavə et", "Добавить контур"],
  "Remove contour": ["Konturu sil", "Удалить контур"],
  "Remove last vertex": ["Son təpəni sil", "Удалить последнюю вершину"],
  "Choose fill or stroke.": ["Doldurma və ya kontur xəttini seçin.", "Выберите заливку или обводку."],
  "Closed contours need at least 3 vertices; open paths need at least 2.": ["Qapalı kontur üçün ən azı 3, açıq cığır üçün isə 2 təpə lazımdır.", "Замкнутому контуру нужны хотя бы 3 вершины, открытому пути — 2."],
  "Open paths need a stroke.": ["Açıq cığır xətt tələb edir.", "Открытому пути нужна обводка."],
  "Preview native path": ["Piksel-dəqiq cığırı önizlə", "Предпросмотр нативного пути"],
  "Apply native path": ["Piksel-dəqiq cığırı tətbiq et", "Применить нативный путь"],
  "Changed pixels: {changed}. Painted pixels: {painted}.": ["Dəyişmiş piksellər: {changed}. Rənglənmiş piksellər: {painted}.", "Изменённых пикселей: {changed}. Закрашенных: {painted}."],
  "Add vertex": ["Təpə əlavə et", "Добавить вершину"],
  "Click exact pixels to add vertices, or enter X/Y. The guide is not the rendered image. Preview the native result before applying one editable stroke.": ["Təpə əlavə etmək üçün dəqiq pikselə klikləyin və ya X/Y daxil edin. Bələdçi faktiki rəsm deyil. Bir redaktə olunan vuruşu tətbiq etməzdən əvvəl nəticəni önizləyin.", "Нажмите точный пиксель или введите X/Y. Направляющая не является рендером. Проверьте нативный результат перед применением одного мазка."],
  "Selected contour": ["Seçilmiş kontur", "Выбранный контур"],
  "Closed contour": ["Qapalı kontur", "Замкнутый контур"],
  "Vertex X (px)": ["Təpə X (px)", "Вершина X (пк)"],
  "Vertex Y (px)": ["Təpə Y (px)", "Вершина Y (пк)"],
  "Multiple closed contours use even-odd fill, so an inner contour can make a hole. Open paths require a stroke.": ["Bir neçə qapalı konturda cüt-tək doldurma tətbiq edilir; daxili kontur boşluq yarada bilər. Açıq cığırlar xətt tələb edir.", "Несколько замкнутых контуров используют правило чётности; внутренний контур может сделать отверстие. Открытым путям нужна обводка."],
  "Fill contour": ["Konturu doldur", "Заливка контура"],
  "Fill color": ["Doldurma rəngi", "Цвет заливки"],
  "Stroke contour": ["Kontur xətti", "Обводка контура"],
  "Stroke color": ["Xətt rəngi", "Цвет обводки"],
  "Start width (px)": ["Başlanğıc eni (px)", "Начальная ширина (пк)"],
  "End width (px)": ["Son eni (px)", "Конечная ширина (пк)"],
  "Segment {index} geometry": ["Seqment {index} həndəsəsi", "Геометрия сегмента {index}"],
  "Straight line": ["Düz xətt", "Прямая линия"],
  "Quadratic curve": ["Kvadratik əyri", "Квадратичная кривая"],
  "Cubic curve": ["Kubik əyri", "Кубическая кривая"],
  "Segment type": ["Seqment növü", "Тип сегмента"],
  "Control point X (px)": ["İdarə nöqtəsi X (px)", "Контрольная точка X (пк)"],
  "Control point Y (px)": ["İdarə nöqtəsi Y (px)", "Контрольная точка Y (пк)"],
  "Control point 1 X (px)": ["İdarə nöqtəsi 1 X (px)", "Контрольная точка 1 X (пк)"],
  "Control point 1 Y (px)": ["İdarə nöqtəsi 1 Y (px)", "Контрольная точка 1 Y (пк)"],
  "Control point 2 X (px)": ["İdarə nöqtəsi 2 X (px)", "Контрольная точка 2 X (пк)"],
  "Control point 2 Y (px)": ["İdarə nöqtəsi 2 Y (px)", "Контрольная точка 2 Y (пк)"],
  "Normal ink": ["Normal mürəkkəb", "Обычная краска"],
  "Alpha-lock ink": ["Alfa kilidli fırça", "Краска с альфа-замком"],
  "Shade-ramp ink": ["Ton pilləli fırça", "Краска по шкале тонов"],
  "Ink path is a guide; the native result is drawn when released.": ["Fırça izi bələdçidir; piksel-dəqiq nəticə buraxdıqda çəkilir.", "След кисти — направляющая; нативный результат появится после отпускания."],
  "Choose an ordered ramp from darkest to lightest. Each stroke changes an existing ramp pixel exactly one step and preserves its alpha. Right-click reverses direction. Shade mode uses a hard solid full-opacity brush without changing your normal brush settings.": ["Tünddən açığa rəng sırası seçin. Hər vuruş rəngi bir pillə dəyişir və alfanı qoruyur. Sağ klik tərs istiqamətdə işləyir. Ton rejimi normal fırça parametrlərini dəyişmədən sərt, dolu və tam qeyri-şəffaf fırça istifadə edir.", "Выберите шкалу от тёмного к светлому. Каждый мазок меняет пиксель шкалы на одну ступень и сохраняет альфа-канал. Правая кнопка меняет направление. Режим использует жёсткую сплошную кисть полной непрозрачности, не меняя обычные настройки."],
  "Shade direction": ["Ton istiqaməti", "Направление тона"],
  "Lighten": ["Açıqlaşdır", "Осветлить"],
  "Darken": ["Tündləşdir", "Затемнить"],
  "Project material ramp": ["Layihə materialının tonları", "Шкала материала проекта"],
  "Choose material ramp": ["Material tonlarını seçin", "Выберите шкалу материала"],
  "Ramp colors (darkest to lightest)": ["Ton rəngləri (tünddən açığa)", "Цвета шкалы (от тёмного к светлому)"],
  "Use shade ramp": ["Ton sırasını istifadə et", "Использовать шкалу тонов"],
  "Choose 2–16 unique six-digit hex colors for the shade ramp.": ["Ton sırası üçün 2–16 unikal altırəqəmli HEX rəng seçin.", "Выберите 2–16 уникальных шестизначных HEX-цветов."],
  "Shade-ramp colors must belong to the locked project palette.": ["Ton rəngləri kilidli layihə palitrasına aid olmalıdır.", "Цвета шкалы должны принадлежать заблокированной палитре проекта."],

  "Building preview zoom": ["Bina önizləməsinin miqyası", "Масштаб предпросмотра здания"],
  "Native dimensions {width} × {height} px · {scale}× zoom.": ["Orijinal ölçü {width} × {height} px · {scale}× böyütmə.", "Нативный размер {width} × {height} пк · {scale}× масштаб."],
  "Building pixels, size or pivot changed; regenerate from the construction plan before using its original collision geometry": ["Binanın pikselləri, ölçüsü və ya dayaq nöqtəsi dəyişib; orijinal toqquşmanı istifadə etmək üçün planı yenidən yaradın.", "Пиксели, размер или опора здания изменились; перед использованием исходных коллизий создайте здание снова по плану."],
  "Building footprint exceeds 32 canonical rectangles": ["Bina toqquşması 32 kanonik düzbucaqlı limitini keçir.", "Область здания превышает лимит 32 канонических прямоугольников."],
  "Extended building footprints must exactly match the saved construction anchor and canonical rectangles": ["Genişləndirilmiş bina toqquşması saxlanmış dayaq nöqtəsi və kanonik düzbucaqlılarla dəqiq uyğun olmalıdır.", "Расширенные коллизии здания должны точно совпадать с сохранённой опорой и каноническими прямоугольниками."],

  "The saved building uses its reviewed native footprint; edited artwork requires manual collision.": ["Saxlanmış bina yoxlanmış orijinal toqquşma planını istifadə edir; redaktə edilmiş rəsm üçün toqquşmanı əl ilə təyin edin.", "Сохранённое здание использует проверенную нативную область; после редактирования рисунка коллизии задаются вручную."],
  "The building uses its native anchor. Enable collision to place the reviewed room footprint.": ["Bina piksel-dəqiq dayaq nöqtəsini istifadə edir. Yoxlanmış otaq planının toqquşmasını yerləşdirmək üçün toqquşmanı aktiv edin.", "Здание использует нативную опору. Включите коллизии для размещения проверенного плана комнат."],
  "Generated room footprints are kept together. Remove all prop collision before authoring manual shapes.": ["Yaradılmış otaq toqquşmaları birlikdə qorunur. Əllə yeni formalar təyin etmək üçün obyektin bütün toqquşmasını silin.", "Созданные области комнат сохраняются вместе. Перед ручным созданием форм удалите все коллизии объекта."],

  "Rooms: {rooms}. Footprint cells: {cells}. Editable layers: {layers}. Solid collision rectangles: {collision}.": ["Otaqlar: {rooms}. Plan xanaları: {cells}. Redaktə olunan qatlar: {layers}. Toqquşma düzbucaqlıları: {collision}.", "Комнат: {rooms}. Ячеек плана: {cells}. Редактируемых слоёв: {layers}. Прямоугольников коллизии: {collision}."],

  "Cell size (px)": ["Xana ölçüsü (px)", "Размер ячейки (пк)"],
  "Edit building plan": ["Bina planını redaktə et", "Редактировать план здания"],
  "The saved building plan opens as a new draft. Changes to the original artwork are not replaced or copied.": ["Saxlanmış bina planı yeni qaralama kimi açılır. Orijinal rəsmdəki düzəlişlər əvəz olunmur və köçürülmür.", "Сохранённый план открывается как новый черновик. Правки исходного рисунка не заменяются и не копируются."],
  "Building constructor v1 requires native 1px Three-quarter pixel art; change the project style or use a separate project": ["Bina konstruktoru v1 dəqiq 1 px üçdəbir bucaqlı piksel üslubu tələb edir; layihə üslubunu dəyişin və ya ayrıca layihə açın.", "Конструктор v1 требует нативный пиксель-арт 1px в перспективе три четверти; измените стиль проекта или откройте отдельный проект."],
  "Building constructor v1 requires Upper left light and Lower right shadow": ["Bina konstruktoru v1 sol-yuxarı işıq və sağ-aşağı kölgə tələb edir.", "Конструктор v1 требует свет сверху слева и тень снизу справа."],
  "Building must fit a 256px native canvas": ["Bina 256 px piksel-dəqiq kətana sığmalıdır.", "Здание должно помещаться в нативный холст 256 пк."],
  "Building construction changed; preview again": ["Bina konstruksiyası dəyişib; yenidən önizləyin.", "Конструкция изменилась; обновите предпросмотр."],

  "Use project palette": ["Layihənin palitrasını istifadə et", "Использовать палитру проекта"],
  "Duplicate building room ID": ["Bina otağının ID-si təkrarlanır.", "Повторяющийся ID комнаты."],
  "Building room extends outside the footprint canvas": ["Otaq bina planının sərhədlərindən kənara çıxır.", "Комната выходит за границы плана здания."],
  "Building rooms overlap; use adjoining rectangles with unambiguous roof ownership": ["Otaqlar üst-üstə düşür; hər damı ayrıca olan yanaşı düzbucaqlılar istifadə edin.", "Комнаты перекрываются; используйте смежные прямоугольники с однозначной принадлежностью крыш."],
  "Building footprint must be one four-connected union; corner-only contact is not enough": ["Otaqlar tərəfləri boyunca bir bütöv plan yaratmalıdır; yalnız küncdən toxunma kifayət deyil.", "План должен иметь единое четырёхсвязное объединение; касания углами недостаточно."],
  "Building footprint contains an enclosed hole; courtyards are not supported by this pilot": ["Bina planında qapalı boşluq var; daxili həyətlər bu mərhələdə dəstəklənmir.", "План содержит замкнутое отверстие; внутренние дворы пока не поддерживаются."],

  "Building Constructor": ["Bina konstruktoru", "Конструктор зданий"],
  "Custom building": ["Fərdi bina", "Пользовательское здание"],
  "Footprint grid": ["Bünövrə şəbəkəsi", "Сетка плана"],
  "Room": ["Otaq", "Комната"],
  "Porch": ["Eyvan", "Крыльцо"],
  "Terrace": ["Terras", "Терраса"],
  "Chimney": ["Baca", "Дымоход"],
  "Automatic chimney": ["Avtomatik baca", "Автоматический дымоход"],
  "No chimney": ["Bacasız", "Без дымохода"],
  "No exposed gable fits the requested ornament.": ["Heç bir görünən damüstü fasad seçilmiş bəzəyə uyğun gəlmir.", "Ни один видимый фронтон не подходит выбранному украшению."],
  "Gable detail": ["Damüstü fasad bəzəyi", "Деталь фронтона"],
  "No gable ornament": ["Damüstü fasad bəzəyi yoxdur", "Без украшения фронтона"],
  "Louver vent": ["Taxta havalandırma pəncərəsi", "Вентиляционная решётка"],
  "Circular gable window": ["Dairəvi damüstü pəncərə", "Круглое окно фронтона"],
  "Character clearance": ["Personaj üçün giriş boşluğu", "Просвет для персонажа"],
  "No character clearance check": ["Personaj boşluğu yoxlanılmasın", "Не проверять просвет"],
  "Require native character clearance": ["Personaj üçün nativ boşluq tələb et", "Требовать нативный просвет"],
  "Character width (px)": ["Personaj eni (px)", "Ширина персонажа (px)"],
  "Character height (px)": ["Personaj hündürlüyü (px)", "Высота персонажа (px)"],
  "Clearance margin (px)": ["Boşluq payı (px)", "Запас просвета (px)"],
  "Entrance clearance does not fit the selected native wall; increase cell size or wall height": ["Giriş boşluğu seçilən divara sığmır; xana ölçüsünü və ya divar hündürlüyünü artırın", "Просвет не помещается в стену; увеличьте размер ячейки или высоту стены"],
  "Requested entrance clearance is occluded by the rendered architecture": ["Tələb edilən giriş boşluğu tikilinin görünüşündə örtülüb", "Просвет перекрыт архитектурой"],
  "Native entrance interior: {width} × {height} px; projected: {screenW} × {screenH} px; {visible}/{required} pixels visible. Closed-door preview only.": ["Nativ giriş daxili: {width} × {height} px; proyeksiya: {screenW} × {screenH} px; {visible}/{required} piksel görünür. Yalnız bağlı qapı görünüşü.", "Нативный просвет: {width} × {height} px; проекция: {screenW} × {screenH} px; видно {visible}/{required} пикселей. Только вид закрытой двери."],
  "Entrance wall": ["Giriş divarı", "Стена входа"],
  "Automatic entrance": ["Avtomatik giriş", "Автоматический вход"],
  "South wall entrance": ["Cənub divarında giriş", "Вход на южной стене"],
  "East wall entrance": ["Şərq divarında giriş", "Вход на восточной стене"],
  "Entrance cell X": ["Giriş xanası X", "Ячейка входа X"],
  "Entrance cell Y": ["Giriş xanası Y", "Ячейка входа Y"],
  "Entrance must be on a visible exterior room wall": ["Giriş qapısı görünən xarici otaq divarında olmalıdır.", "Вход должен быть на видимой наружной стене комнаты."],
  "Specified entrance cannot fit this room wall": ["Seçilmiş giriş otağın divarına sığmır.", "Выбранный вход не помещается на стене."],
  "Gambrel roof X": ["Qırıq maili dam X", "Ломаная крыша X"],
  "Gambrel roof Y": ["Qırıq maili dam Y", "Ломаная крыша Y"],
  "Barrel roof X": ["Tağvari dam X", "Сводчатая крыша X"],
  "Barrel roof Y": ["Tağvari dam Y", "Сводчатая крыша Y"],
  "Clay roof tiles": ["Gil kirəmit", "Глиняная черепица"],
  "Slate roof": ["Şifer dam", "Сланцевая кровля"],
  "Thatched roof": ["Saman dam", "Соломенная кровля"],
  "Wood shakes": ["Taxta dam lövhələri", "Деревянная дранка"],
  "Classic roof covering": ["Klassik dam örtüyü", "Классическая кровля"],
  "Classic windows": ["Klassik pəncərələr", "Классические окна"],
  "Pointed arch windows": ["İti tağlı pəncərələr", "Стрельчатые окна"],
  "Oval windows": ["Oval pəncərələr", "Овальные окна"],
  "Shuttered windows": ["Kepenkli pəncərələr", "Окна со ставнями"],
  "Narrow slots": ["Dar yarıqlar", "Узкие проёмы"],
  "No windows": ["Pəncərəsiz", "Без окон"],
  "Classic door": ["Klassik qapı", "Классическая дверь"],
  "Double-leaf gate": ["İkili geniş qapı", "Двустворчатые ворота"],
  "Pointed arch door": ["İti tağlı qapı", "Стрельчатая дверь"],
  "Round arch door": ["Dairəvi tağlı qapı", "Арочная дверь"],
  "Classic trim": ["Klassik bəzək", "Классический декор"],
  "Stone cornice and piers": ["Daş karniz və pilastrlar", "Каменный карниз и пилястры"],
  "Timber braces": ["Taxta dayaqlar", "Деревянные раскосы"],
  "Inherit roof covering": ["Ümumi dam örtüyü", "Общая кровля"],
  "Inherit facade": ["Ümumi fasad", "Общий фасад"],
  "Room roof covering": ["Otağın dam örtüyü", "Кровля комнаты"],
  "Room facade material": ["Otağın fasad materialı", "Материал фасада комнаты"],
  "Roof covering": ["Dam örtüyü", "Кровля"],
  "Window style": ["Pəncərə forması", "Форма окна"],
  "Door style": ["Qapı forması", "Форма двери"],
  "Facade ornament": ["Fasad bəzəyi", "Декор фасада"],
  "Terrace has no roof covering": ["Terrasın dam örtüyü yoxdur.", "У террасы нет кровли."],
  "Facade material requires an enclosed room": ["Fasad materialı qapalı otaq tələb edir.", "Материал фасада требует закрытой комнаты."],
  "Gable X": ["İki maili dam X", "Двускатная крыша X"],
  "Gable Y": ["İki maili dam Y", "Двускатная крыша Y"],
  "Hip roof": ["Dörd maili dam", "Вальмовая крыша"],
  "Shed roof": ["Bir maili dam", "Односкатная крыша"],
  "Flat roof": ["Düz dam", "Плоская крыша"],
  "Timber facade": ["Taxta fasad", "Деревянный фасад"],
  "Plaster facade": ["Suvaqlı fasad", "Оштукатуренный фасад"],
  "Stone facade": ["Daş fasad", "Каменный фасад"],
  "Project changed; reopen Building Constructor.": ["Layihə dəyişib; Bina konstruktorunu yenidən açın.", "Проект изменился; снова откройте конструктор зданий."],
  "Footprint cell {x}, {y}.": ["Bünövrə xanası {x}, {y}.", "Ячейка плана {x}, {y}."],
  "Choose the opposite corner.": ["Qarşı küncü seçin.", "Выберите противоположный угол."],
  "Choose the first corner.": ["İlk küncü seçin.", "Выберите первый угол."],
  "Choose a room in the grid or add a new rectangle.": ["Şəbəkədə otağı seçin və ya yeni düzbucaqlı əlavə edin.", "Выберите комнату на сетке или добавьте новый прямоугольник."],
  "Rectangle overlaps an existing room. Choose another corner.": ["Düzbucaqlı mövcud otaqla üst-üstə düşür. Başqa künc seçin.", "Прямоугольник накладывается на комнату. Выберите другой угол."],
  "No empty cell remains in this footprint.": ["Bu planda boş xana qalmayıb.", "В этом плане не осталось пустых ячеек."],
  "Room {index}": ["Otaq {index}", "Комната {index}"],
  "Remove room": ["Otağı sil", "Удалить комнату"],
  "Select room": ["Otağı seç", "Выбрать комнату"],
  "Room ID": ["Otaq ID-si", "ID комнаты"],
  "Grid X": ["Şəbəkə X", "Сетка X"],
  "Grid Y": ["Şəbəkə Y", "Сетка Y"],
  "Room width (cells)": ["Otağın eni (xana)", "Ширина комнаты (ячейки)"],
  "Room depth (cells)": ["Otağın dərinliyi (xana)", "Глубина комнаты (ячейки)"],
  "Room kind": ["Otaq növü", "Тип комнаты"],
  "Roof form": ["Dam forması", "Форма крыши"],
  "Wall height (px)": ["Divar hündürlüyü (px)", "Высота стены (пк)"],
  "Add at least one room before preview.": ["Önizləmədən əvvəl ən azı bir otaq əlavə edin.", "Перед предпросмотром добавьте хотя бы одну комнату."],
  "Each room needs a unique ID.": ["Hər otağın unikal ID-si olmalıdır.", "У каждой комнаты должен быть уникальный ID."],
  "Invalid building recipe.": ["Bina resepti düzgün deyil.", "Неверный рецепт здания."],
  "This imported recipe preserves its named color palette.": ["Bu idxal edilmiş resept öz adlandırılmış rəng palitrasını qoruyur.", "Этот импортированный рецепт сохраняет именованную палитру."],
  "Native building preview": ["Piksel-dəqiq bina önizləməsi", "Нативный предпросмотр здания"],
  "Preview building": ["Binaya önizlə", "Предпросмотр здания"],
  "Create building draft": ["Bina qaralaması yarat", "Создать черновик здания"],
  "Building preview ready. Original project assets are unchanged.": ["Bina önizləməsi hazırdır. Layihənin orijinal obyektləri dəyişməyib.", "Предпросмотр готов. Исходные ресурсы проекта не изменены."],
  "Draw rectangle": ["Düzbucaqlı çək", "Нарисовать прямоугольник"],
  "Cancel rectangle": ["Çəkilişi ləğv et", "Отменить прямоугольник"],
  "Add single cell": ["Bir xana əlavə et", "Добавить одну ячейку"],
  "Footprint plan": ["Bina planı", "План здания"],
  "Footprint width (cells)": ["Planın eni (xana)", "Ширина плана (ячейки)"],
  "Footprint depth (cells)": ["Planın dərinliyi (xana)", "Глубина плана (ячейки)"],
  "New room kind": ["Yeni otağın növü", "Тип новой комнаты"],
  "New roof form": ["Yeni dam forması", "Форма новой крыши"],
  "New wall height (px)": ["Yeni divarın hündürlüyü (px)", "Высота новой стены (пк)"],
  "Room rectangles": ["Otaqların forması", "Прямоугольники комнат"],
  "Native rendering settings": ["Piksel-dəqiq rəsm parametrləri", "Настройки нативного рендера"],
  "Roof pitch (px)": ["Damın mailliyi (px)", "Подъём крыши (пк)"],
  "Facade material": ["Fasad materialı", "Материал фасада"],
  "The current project style guides the native renderer. The preview shows the actual output pixels, not a stretched mockup.": ["Cari layihə üslubu piksel-dəqiq rəsmi istiqamətləndirir. Önizləmə dartılmış maket deyil, faktiki çıxış piksellərini göstərir.", "Текущий стиль проекта направляет нативный рендер. Предпросмотр показывает реальные пиксели результата, а не растянутый макет."],
  "Design connected rooms and extensions on a footprint grid. Choose each roof and wall height; review the native pixel result before creating editable layers.": ["Bina planında birləşən otaqlar və əlavələr qurun. Hər damı və divar hündürlüyünü seçin; redaktə olunan qatları yaratmazdan əvvəl piksel-dəqiq nəticəyə baxın.", "Создавайте соединённые комнаты и пристройки на сетке плана. Выберите крыши и высоту стен; проверьте нативный результат перед созданием редактируемых слоёв."],
  "This recipe preserves the plan and appearance in the original project. Preview again after loading.": ["Bu resept planı və görünüşü ilkin layihədə qoruyur. Yüklədikdən sonra yenidən önizləyin.", "Этот рецепт сохраняет план и внешний вид исходного проекта. После загрузки проверьте предпросмотр."],

  "Span modules need registered custom component definitions": ["Sıra modulları əvvəlcədən qeydiyyatdan keçmiş modul tərifi tələb edir.", "Модулям ряда необходимы зарегистрированные определения компонентов."],
  "Named span attachment socket does not exist": ["Seçilmiş birləşmə nöqtəsi mövcud deyil.", "Выбранный разъём не существует."],
  "Module kind compatibility rejected by span attachment sockets": ["Birləşmə nöqtələri bu modul növlərinə qarşılıqlı uyğun gəlmir.", "Разъёмы не поддерживают взаимную совместимость типов модулей."],
  "An expanded span can have at most 24 parts": ["Genişləndirilmiş sırada ən çox 24 hissə ola bilər.", "Развёрнутый ряд может содержать не более 24 деталей."],
  "An expanded span can have at most 24 layers": ["Genişləndirilmiş sırada ən çox 24 qat ola bilər.", "Развёрнутый ряд может содержать не более 24 слоёв."],
  "Native span step must not be zero": ["Sıranın dəqiq addımı sıfır ola bilməz.", "Нативный шаг ряда не должен быть нулевым."],
  "Native span step must equal the repeat module socket delta": ["Sıranın addımı təkrarlanan modulun giriş və çıxış nöqtələri arasındakı fərqə bərabər olmalıdır.", "Шаг должен равняться разности координат входного и выходного разъёмов модуля."],
  "Pin the current project version before expanding modules": ["Modulları genişləndirməzdən əvvəl cari layihə versiyasını sabitləyin.", "Перед развёртыванием зафиксируйте текущую версию проекта."],
  "Expanded repeat origin differs from the native step": ["Hesablanmış təkrar mövqeyi dəqiq addımdan fərqlənir.", "Вычисленное положение повтора отличается от нативного шага."],
  "Modular span changed; preview it again": ["Modul sırası dəyişib; yenidən önizləyin.", "Модульный ряд изменился; обновите предпросмотр."],

  "One-off overlay": ["Birdəfəlik üst hissə", "Одиночная накладка"],
  "Add overlay": ["Üst hissə əlavə et", "Добавить накладку"],
  "Remove overlay": ["Üst hissəni sil", "Удалить накладку"],
  "Optional one-off overlays are placed above the repeating rows without changing their native pixels.": ["İstəyə bağlı birdəfəlik üst hissələr orijinal piksellərini dəyişmədən təkrarlanan sıralardan yuxarı yerləşdirilir.", "Необязательные одиночные накладки помещаются над повторяемыми рядами без изменения исходных пикселей."],

  "Repeat modular span": ["Modul sırasını təkrarla", "Повторить модульный ряд"],
  "Repeated span": ["Təkrarlanan sıra", "Повторяемый ряд"],
  "Project changed; reopen Repeat modular span.": ["Layihə dəyişib; Modul sırasını təkrarla alətini yenidən açın.", "Проект изменился; снова откройте модульный ряд."],
  "No cap": ["Sonluq yoxdur", "Без окончания"],
  "Start cap (optional)": ["Başlanğıc sonluğu (istəyə bağlı)", "Начальная деталь (необязательно)"],
  "End cap (optional)": ["Son hissə (istəyə bağlı)", "Конечная деталь (необязательно)"],
  "Repeating module": ["Təkrarlanan modul", "Повторяемый модуль"],
  "Input socket": ["Giriş nöqtəsi", "Входной разъём"],
  "Output socket": ["Çıxış nöqtəsi", "Выходной разъём"],
  "Choose input and output sockets.": ["Giriş və çıxış nöqtələrini seçin.", "Выберите входной и выходной разъёмы."],
  "Track {index}": ["Sıra {index}", "Ряд {index}"],
  "Track repeat count": ["Sıranın təkrar sayı", "Количество повторов ряда"],
  "Native repeat step: ({x}, {y}) px.": ["Təkrar addımı: ({x}, {y}) px.", "Нативный шаг повтора: ({x}, {y}) пк."],
  "Remove track": ["Sıranı sil", "Удалить ряд"],
  "Track origin X (px)": ["Sıranın başlanğıcı X (px)", "Начало ряда X (пк)"],
  "Track origin Y (px)": ["Sıranın başlanğıcı Y (px)", "Начало ряда Y (пк)"],
  "Set individual repeat count": ["Fərdi təkrar sayı təyin et", "Задать отдельное число повторов"],
  "Input and output sockets must define a nonzero step.": ["Giriş və çıxış nöqtələri sıfırdan fərqli addım yaratmalıdır.", "Входной и выходной разъёмы должны задавать ненулевой шаг."],
  "The expanded span allows at most 24 editable layers.": ["Genişləndirilmiş sıra ən çox 24 redaktə olunan qata icazə verir.", "Развёрнутый ряд допускает не более 24 редактируемых слоёв."],
  "Preview repeated span": ["Təkrarlanan sıraya önizlə", "Предпросмотр повторяемого ряда"],
  "Create span draft": ["Sıra qaralaması yarat", "Создать черновик ряда"],
  "Add track": ["Sıra əlavə et", "Добавить ряд"],
  "Repeat count": ["Təkrar sayı", "Число повторов"],
  "Tracks are independent rows from back to front. Native sockets determine each repeat step; use optional caps to finish the ends.": ["Sıralar arxadan önə müstəqil yerləşir. Dəqiq birləşmə nöqtələri təkrar addımını müəyyən edir; istəyə uyğun başlanğıc və son hissələri seçin.", "Ряды независимы, от заднего к переднему. Нативные разъёмы задают шаг; можно добавить начальную и конечную детали."],
  "Change the length by repeating registered modules without stretching pixels. Set the output canvas to fit the desired length, then preview.": ["Qeydiyyatlı modulları pikselləri dartmadan təkrarlamaqla uzunluğu dəyişin. Çıxış kətanını uyğun ölçüyə gətirib önizləməyə baxın.", "Меняйте длину повторением зарегистрированных модулей без растяжения пикселей. Задайте размер холста и проверьте предпросмотр."],

  "Use up to 12 parts and 24 layers. Review pivot and collision before use in a scene.": ["12 hissə və 24 qata qədər istifadə edin. Səhnədə istifadə etməzdən əvvəl dayaq nöqtəsini və toqquşmanı yoxlayın.", "Используйте до 12 деталей и 24 слоёв. Перед использованием в сцене проверьте опору и коллизии."],
  "Source preview zoom": ["Mənbə önizləməsinin miqyası", "Масштаб предпросмотра источника"],
  "Component sockets": ["Modul birləşmə nöqtələri", "Разъёмы компонентов"],
  "Choose socket or part": ["Nöqtə və ya hissə seçin", "Выберите разъём или деталь"],
  "Registered kind: {kind}.": ["Qeydiyyatlı növ: {kind}.", "Зарегистрированный тип: {kind}."],
  "Register component sockets before attaching this source.": ["Bu mənbəni birləşdirməzdən əvvəl birləşmə nöqtələrini təyin edin.", "Перед присоединением задайте разъёмы этого источника."],
  "Parent part": ["Üst hissə", "Родительская деталь"],
  "Parent socket": ["Üst hissənin nöqtəsi", "Разъём родительской детали"],
  "Child socket": ["Birləşən hissənin nöqtəsi", "Разъём присоединяемой детали"],
  "Attach to an earlier part": ["Əvvəlki hissəyə birləşdir", "Присоединить к предыдущей детали"],
  "Attachment contact too small for part {index}: {pixels}/{minimum} pixels.": ["Hissə {index} üçün birləşmə təması kifayət deyil: {pixels}/{minimum} piksel.", "Недостаточный контакт детали {index}: {pixels}/{minimum} пикселей."],
  "Verify attachment pixel contact": ["Birləşmə nöqtəsində piksel təmasını yoxla", "Проверять пиксельный контакт разъёма"],
  "Socket contact radius (px)": ["Birləşmə təmas radiusu (px)", "Радиус контакта (пк)"],
  "Minimum touching pixels": ["Minimum təmas pikselləri", "Минимум соприкасающихся пикселей"],
  "Choose at least one named attachment before verifying pixel contact": ["Piksel təmasını yoxlamazdan əvvəl ən azı bir adlı birləşmə seçin", "Выберите хотя бы один именованный разъём для проверки"],
  "Part {index}: {pixels} touching pixels at the socket.": ["Hissə {index}: birləşmə nöqtəsində {pixels} təmas pikseli.", "Деталь {index}: {pixels} контактных пикселей."],
  "Choose compatible sockets on both parts.": ["Hər iki hissədə uyğun birləşmə nöqtələri seçin.", "Выберите совместимые разъёмы обеих деталей."],
  "Part {index}: resolved origin ({x}, {y}).": ["Hissə {index}: hesablanan başlanğıc ({x}, {y}).", "Деталь {index}: вычисленное начало ({x}, {y})."],
  "Native source preview": ["Piksel-dəqiq mənbə önizləməsi", "Предпросмотр нативного источника"],
  "Project changed; reopen Component sockets.": ["Layihə dəyişib; Modul birləşmə nöqtələrini yenidən açın.", "Проект изменился; снова откройте разъёмы компонентов."],
  "Socket {index}": ["Nöqtə {index}", "Разъём {index}"],
  "Selected socket": ["Seçilmiş nöqtə", "Выбранный разъём"],
  "Select socket": ["Nöqtəni seç", "Выбрать разъём"],
  "Remove socket": ["Nöqtəni sil", "Удалить разъём"],
  "Socket X (px)": ["Nöqtə X (px)", "Разъём X (пк)"],
  "Socket Y (px)": ["Nöqtə Y (px)", "Разъём Y (пк)"],
  "Socket name": ["Nöqtənin adı", "Название разъёма"],
  "Accepts component kinds (comma separated)": ["Uyğun hissə növləri (vergüllə ayırın)", "Допустимые типы деталей (через запятую)"],
  "Add socket": ["Nöqtə əlavə et", "Добавить разъём"],
  "Save component sockets": ["Birləşmə nöqtələrini saxla", "Сохранить разъёмы компонента"],
  "Enter unique socket names and 1–8 accepted kinds per socket.": ["Unikal nöqtə adları və hər nöqtə üçün 1–8 uyğun növ daxil edin.", "Введите уникальные имена и 1–8 допустимых типов для каждого разъёма."],
  "Clear component definition": ["Modul tərifini təmizlə", "Очистить определение компонента"],
  "Component kind": ["Modulun növü", "Тип компонента"],
  "Select a socket, then click its exact native pixel on the source or enter X/Y. Both parts must accept each other’s kinds.": ["Nöqtəni seçin, mənbədə onun dəqiq pikselinə klikləyin və ya X/Y daxil edin. Hər iki hissə bir-birinin növünə uyğun olmalıdır.", "Выберите разъём, нажмите на его точный пиксель или введите X/Y. Детали должны допускать типы друг друга."],
  "Define reusable connection points without changing source pixels.": ["Mənbənin piksellərini dəyişmədən təkrar istifadə edilə bilən birləşmə nöqtələri təyin edin.", "Задайте повторно используемые точки соединения без изменения пикселей источника."],
  "Modular construction": ["Modul konstruksiyası", "Модульная конструкция"],
  "Modular asset": ["Modul obyekti", "Модульный объект"],
  "Assembly": ["Birləşmə", "Сборка"],
  "Canvas width (px)": ["Kətanın eni (px)", "Ширина холста (пк)"],
  "Canvas height (px)": ["Kətanın hündürlüyü (px)", "Высота холста (пк)"],
  "Custom output pivot": ["Çıxış üçün xüsusi dayaq nöqtəsi", "Собственная опорная точка результата"],
  "Set collision rectangle": ["Toqquşma düzbucağı təyin et", "Задать прямоугольник коллизии"],
  "Collision X (px)": ["Toqquşma X (px)", "Коллизия X (пк)"],
  "Collision Y (px)": ["Toqquşma Y (px)", "Коллизия Y (пк)"],
  "Pivot X (px)": ["Dayaq nöqtəsi X (px)", "Опорная точка X (пк)"],
  "Pivot Y (px)": ["Dayaq nöqtəsi Y (px)", "Опорная точка Y (пк)"],
  "Reusable recipe (JSON)": ["Təkrar istifadə olunan resept (JSON)", "Повторно используемый рецепт (JSON)"],
  "This recipe references the original project and its source layers. Preview again after loading.": ["Resept ilkin layihəyə və onun mənbə qatlarına istinad edir. Yüklədikdən sonra yenidən önizləməyə baxın.", "Рецепт ссылается на исходный проект и его слои. После загрузки проверьте предпросмотр."],
  "Part {index}": ["Hissə {index}", "Деталь {index}"],
  "Source canvas: {width} × {height} px.": ["Mənbə kətanı: {width} × {height} px.", "Исходный холст: {width} × {height} пк."],
  "Optional part name": ["Hissənin adı (istəyə bağlı)", "Название детали (необязательно)"],
  "Use source pivot": ["Mənbənin dayaq nöqtəsini istifadə et", "Использовать опорную точку источника"],
  "Move part up": ["Hissəni yuxarı keçir", "Переместить деталь вверх"],
  "Move part down": ["Hissəni aşağı keçir", "Переместить деталь вниз"],
  "Source anchor X (px)": ["Mənbə dayaq X (px)", "Опора источника X (пк)"],
  "Source anchor Y (px)": ["Mənbə dayaq Y (px)", "Опора источника Y (пк)"],
  "Target X (px)": ["Hədəf X (px)", "Цель X (пк)"],
  "Target Y (px)": ["Hədəf Y (px)", "Цель Y (пк)"],
  "Choose 1–8 layers per part, up to 24 layers in total.": ["Hər hissədə 1–8 qat, ümumilikdə isə ən çox 24 qat seçin.", "Выберите 1–8 слоёв на деталь, всего до 24 слоёв."],
  "Collision must fit inside the output canvas.": ["Toqquşma sahəsi çıxış kətanına sığmalıdır.", "Коллизия должна помещаться в холст результата."],
  "Recipe loaded. Preview before creating a draft.": ["Resept yükləndi. Qaralama yaratmazdan əvvəl önizləməyə baxın.", "Рецепт загружен. Перед созданием черновика проверьте предпросмотр."],
  "Invalid recipe or source layers are missing in this project.": ["Resept düzgün deyil və ya mənbə qatları bu layihədə yoxdur.", "Неверный рецепт или в проекте отсутствуют исходные слои."],
  "This recipe belongs to a different project.": ["Bu resept başqa layihəyə aiddir.", "Этот рецепт относится к другому проекту."],
  "Project changed; reopen Modular construction.": ["Layihə dəyişib; Modul konstruksiyasını yenidən açın.", "Проект изменился; снова откройте модульную конструкцию."],
  "Preview modular asset": ["Modul obyektə önizlə", "Предпросмотр модульного объекта"],
  "Native composite preview": ["Piksel-dəqiq birləşmənin önizləməsi", "Предпросмотр нативной сборки"],
  "Native composite: {width} × {height} px (1×).": ["Piksel-dəqiq birləşmə: {width} × {height} px (1×).", "Нативная сборка: {width} × {height} пк (1×)."],
  "Parts: {partCount}. Layers: {layerCount}. Visible pixels: {visiblePixels}.": ["Hissələr: {partCount}. Qatlar: {layerCount}. Görünən piksellər: {visiblePixels}.", "Деталей: {partCount}. Слоёв: {layerCount}. Видимых пикселей: {visiblePixels}."],
  "Create modular draft": ["Modul qaralama yarat", "Создать модульный черновик"],
  "Add part": ["Hissə əlavə et", "Добавить деталь"],
  "Download reviewed recipe": ["Yoxlanmış resepti endir", "Скачать проверенный рецепт"],
  "Open recipe JSON": ["Resept JSON-unu aç", "Открыть JSON рецепта"],
  "Load recipe": ["Resepti yüklə", "Загрузить рецепт"],
  "Parts are listed from back to front. Target X/Y position the selected source anchor at exact native pixels.": ["Hissələr arxadan önə sıralanır. Hədəf X/Y seçilmiş mənbə dayağını orijinal piksel koordinatında yerləşdirir.", "Детали перечислены от задних к передним. Цель X/Y размещает выбранную опору источника точно в нативных пикселях."],
  "Combine reusable parts into one editable asset without scaling or altering the sources.": ["Mənbələri miqyaslamadan və dəyişmədən təkrar istifadə edilən hissələri bir redaktə olunan obyektə birləşdirin.", "Собирайте повторно используемые детали в один редактируемый объект без масштабирования и изменений источников."],
  "Contact accent (optional)": ["Təmas vurğusu (istəyə bağlı)", "Акцент стыка (необязательно)"],
  "Existing accent color": ["Mövcud vurğu rəngi", "Существующий цвет акцента"],
  "A restrained one-pixel edge accent uses a color already present in the selected material.": ["Bir piksellik seyrək kənar vurğusu seçilmiş materialda olan rəngdən istifadə edir.", "Сдержанный однопиксельный акцент использует цвет выбранного материала."],
  "Enter a valid six-digit hex accent color.": ["Düzgün altırəqəmli HEX vurğu rəngi daxil edin.", "Введите корректный шестизначный HEX-цвет акцента."],
  "Natural material boundary": ["Təbii material sərhədi", "Естественная граница материала"],
  "Shape the material edge inside each tile without moving shared borders. Compare the preview before saving. This is still a 32 px tile grid, not a freeform path.": ["Ortaq tayl kənarlarını pozmadan material sərhədinin daxili formasını dəyişin. Saxlamazdan əvvəl önizləməyə baxın. Bu hələ 32 px tayl şəbəkəsidir, sərbəst cığır deyil.", "Измените границу материала внутри тайла, не сдвигая общие края. Сравните предпросмотр перед сохранением. Это сетка тайлов 32 px, а не свободная траектория."],
  "Boundary strength": ["Sərhədin gücü", "Выраженность границы"],
  "Original boundary": ["Orijinal sərhəd", "Исходная граница"],
  "Subtle": ["Yüngül", "Лёгкая"],
  "Natural": ["Təbii", "Естественная"],
  "Strong": ["Güclü", "Выраженная"],
  "Boundary seed": ["Sərhəd toxumu", "Seed границы"],
  "Guide the material details (optional)": ["Material detallarını yönləndir (istəyə bağlı)", "Направляющие детали материала (необязательно)"],
  "Enter up to eight existing hex colors per material, separated by commas. The boundary follows clusters of those colors; no new colors are created.": ["Hər material üçün vergüllə ayrılmış səkkizə qədər mövcud HEX rəngi daxil edin. Sərhəd bu rənglərin qruplarına uyğunlaşır; yeni rəng yaradılmır.", "Введите до восьми существующих HEX-цветов на материал через запятую. Граница учитывает группы этих цветов; новые цвета не создаются."],
  "Foreground guide colors": ["Ön zəmin üçün yönləndirici rənglər", "Цвета-направляющие переднего плана"],
  "Background guide colors": ["Arxa zəmin üçün yönləndirici rənglər", "Цвета-направляющие фона"],
  "Natural material boundary · Strength {strength} · Seed {seed}": ["Təbii material sərhədi · Güc {strength} · Toxum {seed}", "Естественная граница материала · Сила {strength} · Seed {seed}"],
  "Enter a whole boundary seed between 0 and 2147483647.": ["0–2147483647 arasında tam ədəd daxil edin.", "Введите целый seed от 0 до 2147483647."],
  "Enter at most eight distinct six-digit hex guide colors separated by commas.": ["Vergüllə ayrılmış ən çox səkkiz fərqli altırəqəmli HEX rəngi daxil edin.", "Введите не более восьми различных шестизначных HEX-цветов через запятую."],
  "Alternate tiles: {foreground} foreground, {background} background, {transitions} transition · Reduced neighbor repeats": ["Alternativ tayllar: {foreground} ön zəmin, {background} arxa zəmin, {transitions} keçid · Qonşu təkrarları azaldılıb", "Варианты тайлов: {foreground} передний план, {background} фон, {transitions} переходы · Повторы соседей уменьшены"],
  "Reduce repeated textures": ["Tekstura təkrarını azalt", "Снизить повторяемость текстур"],
  "Add up to three distinct 32 × 32 PNGs per material. Every alternate must match its primary tile on all four outer edges. Only the interior artwork should differ.": ["Hər material üçün üçə qədər fərqli 32 × 32 PNG əlavə edin. Hər variantın dörd xarici kənarı əsas taylla tam uyğun olmalıdır. Yalnız daxili təsvir fərqlənməlidir.", "Добавьте до трёх разных PNG 32 × 32 на материал. Все четыре внешних края должны совпадать с основным тайлом. Отличается только внутренний рисунок."],
  "Foreground alternate PNGs": ["Ön zəminin alternativ PNG-ləri", "Альтернативные PNG переднего плана"],
  "Background alternate PNGs": ["Arxa zəminin alternativ PNG-ləri", "Альтернативные PNG фона"],
  "The atlas has seven alternate slots. Your own textures take priority over automatic alternatives. The preview distributes matching tiles to reduce adjacent repeats.": ["Atlasda yeddi alternativ yuva var. Öz teksturalarınız avtomatik variantlardan üstün tutulur. Önizləmə qonşu tayllarda təkrarları azaltmaq üçün uyğun variantları paylayır.", "В атласе семь слотов вариантов. Ваши текстуры приоритетнее автоматических. Предпросмотр распределяет подходящие тайлы, уменьшая соседние повторения."],
  "Checking alternate PNGs…": ["Alternativ PNG-lər yoxlanılır…", "Проверяются альтернативные PNG…"],
  "Choose at most three alternate PNGs per material.": ["Hər material üçün ən çox üç alternativ PNG seçin.", "Выберите не более трёх альтернативных PNG на материал."],
  "{count} alternate PNGs ready": ["{count} alternativ PNG hazırdır", "{count} альтернативных PNG готовы"],
  "Asset pivot: {x}, {y} (normalized).": ["Obyektin pivot nöqtəsi: {x}, {y} (normallaşdırılmış).","Pivot объекта: {x}, {y} (нормализованный)."],
  "Use asset pivot as native anchor": ["Obyektin pivot nöqtəsini daxili dayaq kimi seç","Использовать pivot объекта как исходную опору"],
  "Changing the native anchor does not move local collision offsets automatically.": ["Daxili dayaq dəyişdikdə yerli toqquşmanın sürüşməsi avtomatik dəyişmir.","Изменение исходной опоры не смещает локальные коллизии автоматически."],
  "Delete selected brush preset": ["Seçilmiş fırça ayarını sil","Удалить выбранный пресет кисти"],
  "Brush preset removed. Source assets and scenes are unchanged.": ["Fırça ayarı silindi. Mənbə obyektlər və səhnələr dəyişmədi.","Пресет кисти удалён. Исходные объекты и сцены не изменены."],
  "Asset collision center is fractional. Review the nearest integer offsets before saving.": ["Obyektin toqquşma mərkəzi kəsrlidir. Saxlamazdan əvvəl ən yaxın tam piksel sürüşmələrini yoxlayın.", "Центр коллизии дробный. Проверьте ближайшие целочисленные смещения перед сохранением."],
  "Asset collision exceeds native brush limits. Choose the local collision manually.": ["Obyektin toqquşması fırçanın daxili hədlərini aşır. Yerli toqquşmanı əl ilə seçin.", "Коллизия объекта превышает ограничения кисти. Выберите локальную коллизию вручную."],
  "New unsaved brush family.": ["Yeni saxlanmamış fırça ailəsi.", "Новое несохранённое семейство кисти."],
  "Start new family": ["Yeni ailə başlat", "Создать новое семейство"],
  "Review palette and style consistency.": ["Palitra və üslub uyğunluğunu yoxlayın.", "Проверьте согласованность палитры и стиля."],
  "Pixel scale: {pixel}. World scale: {world}. Perspective: {perspective}.": ["Piksel miqyası: {pixel}. Dünya miqyası: {world}. Perspektiv: {perspective}.", "Масштаб пикселя: {pixel}. Масштаб мира: {world}. Перспектива: {perspective}."],
  "Choose library assets without placing them. Review native anchor, collision, scale and style before saving. Assets are never resized. Terrain classes 0/1 depend on each map.": ["Obyektləri yerləşdirmədən kitabxanadan seçin. Saxlamazdan əvvəl daxili dayaq, toqquşma, miqyas və üslubu yoxlayın. Obyektlərin ölçüsü dəyişdirilmir. 0/1 zəmin sinifləri hər xəritədən asılıdır.", "Выберите объекты из библиотеки без размещения. Перед сохранением проверьте опору, коллизии, масштаб и стиль. Размер объектов не меняется. Классы terrain 0/1 зависят от карты."],
  "missing": ["mövcud deyil", "отсутствует"],
  "stale": ["köhnəlib", "устарел"],
  "ready": ["hazır", "готов"],
  "Preset needs review: {status}.": ["Ayarlar yoxlanmalıdır: {status}.", "Пресет требует проверки: {status}."],
  "Brush preset ready.": ["Fırça ayarları hazırdır.", "Пресет кисти готов."],
  "Remove family member": ["Ailə üzvünü sil", "Удалить элемент семейства"],
  "Local collision footprints": ["Yerli toqquşma sahələri", "Локальные области коллизии"],
  "Centered collision": ["Mərkəzləşdirilmiş toqquşma", "Центрированная коллизия"],
  "Member collision": ["Üzvün toqquşması", "Коллизия элемента"],
  "Native anchor Y (px)": ["Daxili dayaq Y (px)", "Исходная опора Y (px)"],
  "Native anchor X (px)": ["Daxili dayaq X (px)", "Исходная опора X (px)"],
  "Asset collision (canvas): {x}, {y}, {width} × {height}": ["Obyektin toqquşması (kətan): {x}, {y}, {width} × {height}", "Коллизия объекта (холст): {x}, {y}, {width} × {height}"],
  "Asset anchor: {x}, {y} (normalized).": ["Obyektin dayaq nöqtəsi: {x}, {y} (normallaşdırılmış).", "Опора объекта: {x}, {y} (нормализованная)."],
  "Missing asset": ["Obyekt yoxdur", "Отсутствует объект"],
  "Preset settings changed. Save again to reuse these edits.": ["Ayarlar dəyişib. Bu düzəlişləri təkrar istifadə etmək üçün yenidən saxlayın.", "Настройки изменились. Сохраните снова для повторного использования."],
  "Update selected preset": ["Seçilmiş ayarı yenilə", "Обновить выбранный пресет"],
  "Save new brush preset": ["Yeni fırça ayarını saxla", "Сохранить новый пресет кисти"],
  "Preset name": ["Ayar adı", "Название пресета"],
  "Load brush preset": ["Fırça ayarlarını yüklə", "Загрузить пресет кисти"],
  "Choose preset": ["Hazır ayar seçin", "Выберите пресет"],
  "Saved brush preset": ["Saxlanmış fırça ayarları", "Сохранённый пресет кисти"],
  "Add family member": ["Ailə üzvü əlavə et", "Добавить элемент семейства"],
  "Choose library assets without placing them. Review the native pixel anchor and local collision for every member before saving.": ["Obyektləri xəritəyə yerləşdirmədən kitabxanadan seçin. Saxlamazdan əvvəl hər üzvün daxili piksel dayaq nöqtəsini və yerli toqquşmasını yoxlayın.", "Выберите объекты из библиотеки без размещения. Перед сохранением проверьте опору и локальную коллизию каждого элемента."],
  "Library family or preset": ["Kitabxana ailəsi və ya hazır seçim", "Семейство библиотеки или пресет"],
  "Placed exemplars": ["Yerləşdirilmiş nümunələr", "Размещённые образцы"],
  "Prop brush source": ["Obyekt fırçasının mənbəyi", "Источник кисти объектов"],
  "Scene prop limit reached.": ["Səhnə obyekt həddinə çatıb.", "Достигнут лимит объектов сцены."],
  "Candidate checks: {attempts}.": ["Namizəd yoxlamaları: {attempts}.", "Проверено вариантов: {attempts}."],
  "Spawn clearance": ["Başlanğıc sahəsinin qorunması", "Свободная область старта"],
  "Collision overlap": ["Toqquşma sahələrinin üst-üstə düşməsi", "Перекрытие коллизий"],
  "Map boundaries": ["Xəritə sərhədləri", "Границы карты"],
  "Minimum spacing": ["Minimum məsafə", "Минимальный интервал"],
  "Terrain restriction": ["Zəmin məhdudiyyəti", "Ограничение terrain"],
  "Outside stroke": ["İzdən kənar", "Вне мазка"],
  "Requested props: {requested}. Added: {added}. Unplaced: {unplaced}.": ["İstənilən obyekt: {requested}. Əlavə olundu: {added}. Yerləşdirilmədi: {unplaced}.", "Запрошено объектов: {requested}. Добавлено: {added}. Не размещено: {unplaced}."],
  "Place an eligible prop exemplar first.": ["Əvvəl uyğun nümunə obyekt yerləşdirin.", "Сначала разместите подходящий образец объекта."],
  "Stroke points: {count}.": ["İz nöqtələri: {count}.", "Точки мазка: {count}."],
  "Save reviewed brush": ["Yoxlanmış fırça nəticəsini saxla", "Сохранить проверенный результат кисти"],
  "Preview prop brush": ["Obyekt fırçasına bax", "Предпросмотр кисти объектов"],
  "Clear brush stroke": ["Fırça izini təmizlə", "Очистить мазок кисти"],
  "Stop drawing stroke": ["İz çəkməyi dayandır", "Прекратить рисование мазка"],
  "Start brush stroke": ["Fırça izini başlat", "Начать мазок кисти"],
  "Visible path excluded": ["Görünən cığır qorundu", "Видимая тропа исключена"],
  "Keep visible continuous path clear": ["Görünən əyri cığırı açıq saxla", "Не загромождать видимую извилистую тропу"],
  "Any grid class": ["İstənilən xana sinfi", "Любой класс клетки"],
  "Allowed terrain class": ["İcazəli zəmin sinfi", "Допустимый класс terrain"],
  "Requested props": ["İstənilən obyekt sayı", "Запрошено объектов"],
  "Minimum prop spacing (px)": ["Obyektlərarası minimum məsafə (px)", "Минимальный интервал объектов (px)"],
  "Brush radius (px)": ["Fırça radiusu (px)", "Радиус кисти (px)"],
  "Choose 1–8 placed exemplar assets. Start a brush stroke, then drag or tap the map. The preview adds props without moving existing ones.": ["Yerləşdirilmiş 1–8 nümunə obyekt seçin. Fırça izini başladın, sonra xəritədə sürüşdürün və ya toxunun. Önizləmə mövcud obyektləri tərpətmədən yenilərini əlavə edir.", "Выберите 1–8 размещённых образцов. Начните мазок и проведите или коснитесь карты. Предпросмотр добавляет объекты, не перемещая существующие."],
  "Prop brush": ["Obyekt fırçası", "Кисть объектов"],
  "Prop brush stroke": ["Obyekt fırçasının izi", "Мазок кисти объектов"],
  "Review pivot, native anchor and collision after assembly; they are not adjusted automatically.": ["Birləşdirmədən sonra dönmə nöqtəsini, daxili dayaq nöqtəsini və toqquşma ölçülərini yoxlayın; avtomatik dəyişmir.", "Проверьте pivot, исходную опору и коллизии после сборки; они не корректируются автоматически."],
  "Copy selected editable layers into a new draft without scaling. Both original assets stay unchanged.": ["Seçilmiş redaktə olunan qatları miqyaslamadan yeni qaralamaya köçürün. Hər iki orijinal obyekt dəyişməz qalır.", "Копируйте выбранные редактируемые слои в новый черновик без масштабирования. Оба оригинала остаются неизменными."],
  "Layer insertion index (bottom = 0)": ["Qat yerləşdirmə indeksi (alt = 0)", "Индекс вставки слоя (низ = 0)"],
  "Source asset": ["Mənbə obyekti", "Исходный объект"],
  "Visible source layers": ["Görünən mənbə qatları", "Видимые исходные слои"],
  "Copied layers: {copiedLayers}. Changed pixels: {changedPixels}. Total layers: {layerCount}.": ["Köçürülən qatlar: {copiedLayers}. Dəyişən piksellər: {changedPixels}. Ümumi qatlar: {layerCount}.", "Скопировано слоёв: {copiedLayers}. Изменено пикселей: {changedPixels}. Всего слоёв: {layerCount}."],
  "Choose 1–8 layers, up to 24 total layers.": ["1–8 qat seçin; ümumi say 24-dən çox olmamalıdır.", "Выберите 1–8 слоёв; всего не более 24."],
  "Project changed; reopen Component assembly.": ["Layihə dəyişib; Hissələrin birləşdirilməsini yenidən açın.", "Проект изменился; откройте сборку компонентов снова."],
  "Create assembled draft": ["Birləşdirilmiş qaralama yarat", "Создать собранный черновик"],
  "Preview assembly": ["Birləşməyə bax", "Предпросмотр сборки"],
  "Component assembly": ["Hissələrin birləşdirilməsi", "Сборка компонентов"],
  "Placement #{index}: {from} → {to}": ["Yerləşdirmə #{index}: {from} → {to}","Размещение #{index}: {from} → {to}"],
  "Repeated nearby pairs: {before} → {after}. Replaced props: {count}. Rejected candidate placements: {rejected}.": ["Yaxın təkrar cütlər: {before} → {after}. Əvəzlənən obyektlər: {count}. Uyğun olmayan variant yerləşmələri: {rejected}.", "Повторяющиеся соседние пары: {before} → {after}. Заменённые объекты: {count}. Отклонённые варианты размещения: {rejected}."],
  "Place at least two eligible variant assets with consistent anchors and collision.": ["Eyni obyekt üzrə uyğun dayaq və toqquşma məlumatı olan ən azı iki fərqli variasiya yerləşdirin.", "Разместите хотя бы два допустимых варианта с согласованными опорами и коллизиями."],
  "No collision": ["Toqquşma yoxdur", "Без коллизии"],
  "Local footprints: {count}": ["Yerli toqquşma sahələri: {count}", "Локальные области коллизий: {count}"],
  "Collision size: {width} × {height}": ["Toqquşma ölçüsü: {width} × {height}", "Размер коллизии: {width} × {height}"],
  "Native anchor: {x}, {y}": ["Daxili dayaq nöqtəsi: {x}, {y}", "Исходная опора: {x}, {y}"],
  "Save reviewed variety": ["Yoxlanmış variasiyanı saxla", "Сохранить проверенные варианты"],
  "Preview prop variety": ["Obyekt variasiyalarına bax", "Предпросмотр вариантов объектов"],
  "Neighbor distance (px)": ["Qonşuluq məsafəsi (px)", "Расстояние между соседями (px)"],
  "Place one example of each compatible prop first. Choose 2–8 assets using their placed anchors and collisions; no source assets are edited.": ["Əvvəl hər uyğun obyektdən bir nümunə yerləşdirin. Mövqedəki dayaq nöqtəsi və toqquşma məlumatı ilə 2–8 obyekt seçin; mənbə obyektləri dəyişmir.", "Сначала разместите по одному примеру каждого совместимого объекта. Выберите 2–8 объектов с их опорами и коллизиями; исходные активы не изменяются."],
  "Prop variety": ["Obyekt variasiyaları", "Варианты объектов"],
  "Volumetric light and shade (%)": ["Həcmli işıq-kölgə (%)","Объёмный свет и тень (%)"],
  "Choose distinct palette tones from dark to light.": ["Tünddən açığa doğru fərqli palitra tonları seçin.","Выберите разные тона палитры от тёмного к светлому."],
  "Add stone facets only inside the selected base colors. Review before applying; one Undo.": ["Yalnız seçilmiş əsas rənglərin daxilinə daş səthləri əlavə edin. Tətbiqdən əvvəl baxın. Bir dəfə Geri al əməliyyatı ilə bərpa olunur.", "Добавьте грани камня только внутри выбранных базовых цветов. Проверьте перед применением; одна отмена."],
  "Add lit foliage clusters only inside the selected base colors. Review before applying; one Undo.": ["Yalnız seçilmiş əsas rənglərin daxilinə işıqlı yarpaq topaları əlavə edin. Tətbiqdən əvvəl baxın. Bir dəfə Geri al əməliyyatı ilə bərpa olunur.", "Добавьте освещённые группы листвы только внутри выбранных базовых цветов. Проверьте перед применением; одна отмена."],
  "Fractures": ["Çatlar", "Трещины"],
  "Facet size (px)": ["Səth ölçüsü (px)", "Размер грани (px)"],
  "Light tone": ["Açıq ton", "Светлый тон"],
  "Main tone": ["Əsas ton", "Основной тон"],
  "Shadow tone": ["Kölgə tonu", "Тон тени"],
  "Darkest tone": ["Ən tünd ton", "Самый тёмный тон"],
  "Density (%)": ["Sıxlıq (%)", "Плотность (%)"],
  "Cluster size (px)": ["Topa ölçüsü (px)", "Размер группы (px)"],
  "Highlight color": ["İşıq rəngi", "Цвет блика"],
  "Midtone color": ["Orta ton rəngi", "Цвет полутона"],
  "Shadow color": ["Kölgə rəngi", "Цвет тени"],
  "Apply stone facets": ["Daş səthlərini tətbiq et", "Применить грани камня"],
  "Apply foliage clusters": ["Yarpaq topalarını tətbiq et", "Применить группы листвы"],
  "Stone facets": ["Daş səthləri", "Грани камня"],
  "Foliage clusters": ["Yarpaq topaları", "Группы листвы"],
  "Original appearance": ["İlkin görünüş","Исходный вид"],
  "Material courses": ["Material tikişləri","Швы материала"],
  "Horizontal courses": ["Üfüqi sıralar","Горизонтальные ряды"],
  "Vertical courses": ["Şaquli sıralar","Вертикальные ряды"],
  "No highlight": ["İşıq yoxdur","Без блика"],
  "Choose one or more exact base colors.": ["Bir və ya bir neçə dəqiq əsas rəng seçin.","Выберите один или несколько точных базовых цветов."],
  "Workflow QA did not approve this edit.": ["Yoxlama bu düzəlişi təsdiqləmədi.","Проверка не одобрила правку."],
  "Apply material courses": ["Material tikişlərini tətbiq et","Применить швы материала"],
  "Joint color": ["Tikiş rəngi","Цвет шва"],
  "Optional highlight color": ["İstəyə görə işıq rəngi","Дополнительный цвет блика"],
  "Course direction": ["Sıra istiqaməti","Направление рядов"],
  "Course spacing (px)": ["Sıra aralığı (px)","Шаг рядов (px)"],
  "Joint spacing (px)": ["Tikiş aralığı (px)","Шаг швов (px)"],
  "No opaque selected base colors.": ["Seçimdə qeyri-şəffaf əsas rəng yoxdur.","Нет непрозрачных выбранных цветов."],
  "Add short stone or wood joints only inside the selected base colors. Review before applying; one Undo.": ["Yalnız seçilmiş əsas rənglərə qısa daş və ya taxta tikişləri əlavə et. Tətbiqdən əvvəl baxın. Bir dəfə Geri al əməliyyatı ilə bərpa olunur.","Добавьте короткие швы камня или дерева только внутри выбранных цветов. Проверьте перед применением; одна отмена."],

  "Previous validated separation": ["Əvvəlki yoxlanılmış hissə bölgüsü", "Предыдущее проверенное разделение"],
  "Inspect previous validated separation": ["Əvvəlki yoxlanılmış bölgüyə bax", "Проверить предыдущее разделение"],
  "Revision changes: {addedPixels} assigned · {removedPixels} unassigned · {reassignedPixels} reassigned · {unchangedSelectedPixels} unchanged.": ["Düzəliş: {addedPixels} əlavə · {removedPixels} çıxarılıb · {reassignedPixels} yenidən təyin edilib · {unchangedSelectedPixels} dəyişməz.", "Изменения: {addedPixels} назначено · {removedPixels} снято · {reassignedPixels} переназначено · {unchangedSelectedPixels} без изменений."],
  "Compare the revised preview with the previous validated separation.": ["Düzəldilmiş önizləməni əvvəlki yoxlanılmış bölgü ilə müqayisə edin.", "Сравните исправленный предпросмотр с предыдущим проверенным разделением."],
  "Unverified material hint changes: {count}": ["Təsdiqlənməmiş material təklifi dəyişiklikləri: {count}", "Изменения неподтверждённых подсказок материала: {count}"],
  "{name}: +{addedPixels} / −{removedPixels} pixels": ["{name}: +{addedPixels} / −{removedPixels} piksel", "{name}: +{addedPixels} / −{removedPixels} пикселей"],
  "Restore previous reviewed draft": ["Əvvəlki yoxlanılmış qaralamanı bərpa et", "Восстановить предыдущий проверенный черновик"],
  "The prior reviewed separation changed; create a new packet.": ["Əvvəlki yoxlanılmış bölgü dəyişib; yeni paket yaradın.", "Предыдущее проверенное разделение изменилось; создайте новый пакет."],
  "Previous reviewed draft restored locally. Review and approve again before saving.": ["Əvvəlki yoxlanılmış qaralama yerli bərpa edildi. Saxlamadan əvvəl yenidən nəzərdən keçirin və təsdiqləyin.", "Предыдущий проверенный черновик восстановлен локально. Проверьте и подтвердите снова перед сохранением."],
  "Compare provider revision": ["Provayder düzəlişini müqayisə et", "Сравнить исправление провайдера"],
  "Pixel changes describe geometry, not improvement. Inspect the previous and revised previews before accepting.": ["Piksel dəyişiklikləri həndəsəni göstərir, keyfiyyət artımını yox. Qəbul etməzdən əvvəl hər iki önizləməyə baxın.", "Изменения пикселей описывают геометрию, а не улучшение. Проверьте оба предпросмотра перед принятием."],
  "Only after your explicit confirmation, the current sprite’s visible composite PNG and region/coordinate evidence are sent to the displayed service in one request. Token charges and service retention may apply. A successful suggestion replaces the local draft only; saving always requires separate approval.": ["Yalnız açıq təsdiqinizdən sonra cari sprite-ın görünən kompozit PNG-si və region/koordinat məlumatı bir sorğu ilə göstərilən xidmətə göndərilir. Token xərci və xidmətin məlumat saxlama qaydaları tətbiq oluna bilər. Uğurlu təklif yalnız yerli qaralamanı əvəz edir; saxlamaq üçün ayrıca təsdiq lazımdır.", "Только после явного подтверждения видимый композит PNG текущего спрайта и данные областей/координат отправляются указанной службе одним запросом. Возможны расходы токенов и хранение данных. Успешное предложение заменяет лишь локальный черновик; сохранение требует отдельного подтверждения."],
  "Optional provider revision sends the reviewed sprite image, previous proposal, coordinates and diagnostics to the same displayed service in one request. Charges and retention may apply. A successful revision replaces the draft only.": ["Seçimli provayder düzəlişi yoxlanılmış sprite şəklini, əvvəlki təklifi, koordinatları və diaqnostikanı bir sorğu ilə eyni göstərilən xidmətə göndərir. Xərc və məlumatın saxlanması tətbiq oluna bilər. Uğurlu düzəliş yalnız qaralamanı əvəz edir.", "Необязательное исправление провайдера отправляет проверенное изображение спрайта, предыдущее предложение, координаты и диагностику той же указанной службе одним запросом. Возможны расходы и хранение данных. Успешное исправление заменяет только черновик."],
  "Disabled configuration: {model} · {destination}": ["Söndürülmüş quruluş: {model} · {destination}", "Отключённая настройка: {model} · {destination}"],
  "Only after your explicit confirmation, the current sprite’s visible composite PNG and minimized review evidence are sent to the displayed service. Token charges and service retention may apply. A successful suggestion replaces the local draft only; saving always requires separate approval.": ["Yalnız açıq təsdiqinizdən sonra cari sprite-ın görünən kompozit PNG-si və zəruri yoxlama məlumatı göstərilən xidmətə göndərilir. Token xərci və xidmətin məlumat saxlama qaydaları tətbiq oluna bilər. Uğurlu təklif yalnız yerli qaralamanı əvəz edir; saxlamaq üçün ayrıca təsdiq lazımdır.", "Только после явного подтверждения видимый композит PNG текущего спрайта и минимальные данные проверки отправляются указанной службе. Возможны расходы токенов и хранение данных. Успешное предложение заменяет лишь локальный черновик; сохранение требует отдельного подтверждения."],
  "Protected pixels may still be visible in the sent image; protection prevents edits, not data sharing.": ["Qorunan piksellər göndərilən şəkildə görünə bilər; qoruma redaktəni əngəlləyir, məlumatın paylaşılmasını yox.", "Защищённые пиксели могут быть видны на отправленном изображении; защита предотвращает правку, а не передачу данных."],
  "Confirm the displayed vision service before sending.": ["Göndərməzdən əvvəl göstərilən görüntü xidmətini təsdiqləyin.", "Перед отправкой подтвердите указанную службу зрения."],
  "Unvalidated provider proposal JSON": ["Yoxlanılmamış provayder təklifi (JSON)", "Непроверенное предложение провайдера JSON"],
  "I consent to send this sprite packet to the displayed vision service.": ["Bu sprite paketini göstərilən görüntü xidmətinə göndərməyə razıyam.", "Я согласен отправить этот пакет спрайта указанной службе зрения."],
  "I consent to send this reviewed separation to the displayed vision service.": ["Yoxlanılmış hissə bölgüsünü göstərilən görüntü xidmətinə göndərməyə razıyam.", "Я согласен отправить проверенное разделение указанной службе зрения."],
  "Configured vision service: {provider} · Model: {model} · Destination: {destination}": ["Qurulmuş görüntü xidməti: {provider} · Model: {model} · Ünvan: {destination}", "Настроенная служба зрения: {provider} · Модель: {model} · Адрес: {destination}"],
  "No enabled vision service. Continue with the local manual packet.": ["Aktiv görüntü xidməti yoxdur. Yerli əl ilə yoxlama paketi ilə davam edin.", "Служба зрения не включена. Продолжите с локальным ручным пакетом."],
  "Vision service configuration unavailable. Continue with the local manual packet.": ["Görüntü xidməti quruluşu əlçatan deyil. Yerli yoxlama paketi ilə davam edin.", "Настройка службы зрения недоступна. Продолжите с локальным пакетом."],
  "Vision service response: {model} · {destination}": ["Görüntü xidmətinin cavabı: {model} · {destination}", "Ответ службы зрения: {model} · {destination}"],
  "Usage reported by service": ["Xidmətin bildirdiyi istifadə miqdarı", "Расход по данным сервиса"],
  "Provider proposal was not validated. Existing draft remains unchanged.": ["Provayder təklifi yoxlamadan keçmədi. Mövcud qaralama dəyişmədi.", "Предложение провайдера не прошло проверку. Черновик не изменён."],
  "Review the manual packet and try again.": ["Yerli paketi yoxlayın, sonra yenidən sınayın.", "Проверьте ручной пакет и повторите попытку."],
  "Send packet for vision suggestion": ["Paketi görüntü təklifi üçün göndər", "Отправить пакет для предложения зрения"],
  "Send reviewed separation for revision": ["Yoxlanılmış bölgünü düzəlişə göndər", "Отправить проверенное разделение на исправление"],
  "Optional configured vision service": ["Seçimli qurulmuş görüntü xidməti", "Необязательная настроенная служба зрения"],
  "Only after your explicit confirmation, the selected sprite PNG and minimized review evidence are sent to the displayed service. Token charges and service retention may apply. A successful suggestion replaces the local draft only; saving always requires separate approval.": ["Yalnız açıq təsdiqinizdən sonra seçilmiş sprite PNG-si və zəruri yoxlama məlumatı göstərilən xidmətə göndərilir. Token xərci və xidmətin məlumat saxlama qaydaları tətbiq oluna bilər. Uğurlu təklif yalnız yerli qaralamanı əvəz edir; saxlamaq üçün ayrıca təsdiq lazımdır.", "Только после явного подтверждения выбранный PNG и минимальные данные проверки отправляются указанной службе. Возможны расходы токенов и хранение по правилам службы. Успешное предложение заменяет лишь локальный черновик; сохранение требует отдельного подтверждения."],
  "Optional provider revision sends the reviewed sprite evidence to the same displayed service. Charges and retention may apply. A successful revision replaces the draft only.": ["Seçimli provayder düzəlişi yoxlanılmış sprite sübutunu eyni göstərilən xidmətə göndərir. Xərc və məlumatın saxlanması tətbiq oluna bilər. Uğurlu düzəliş yalnız qaralamanı əvəz edir.", "Необязательное исправление провайдера посылает проверенные данные спрайта той же указанной службе. Возможны расходы и хранение данных. Успешное исправление заменяет только черновик."],
  "If you choose to use a vision model, share only the downloaded PNG and JSON with that model yourself. Paste its JSON here. Manual review remains available without a provider.": ["İstəsəniz yalnız endirilmiş PNG və JSON-u görüntü modelinə özünüz verin. Cavabını bura yapışdırın. Əl ilə yoxlama provaydersiz də işləyir.", "При желании самостоятельно передайте модели только скачанные PNG и JSON. Вставьте её JSON сюда. Ручная проверка доступна без провайдера."],
  "Material suggestion method": ["Material təklifi üsulu", "Метод предложения материалов"],
  "Reviewed appearance v2": ["Yoxlanılmış görünüş v2", "Проверенный внешний вид v2"],
  "Reviewed source colors": ["Yoxlanmış mənbə rəngləri", "Проверенные исходные цвета"],
  "Reviewed source colors (one material per line)": ["Yoxlanmış mənbə rəngləri (hər sətirdə bir material)", "Проверенные исходные цвета (по одному материалу в строке)"],
  "Enter exact source colors you reviewed. Declare shared colors in every plausible material; shared and unknown colors remain unassigned.": ["Yoxladığınız dəqiq mənbə rənglərini yazın. Ortaq rəngləri bütün uyğun materiallarda qeyd edin; ortaq və naməlum rənglər ayrılmır.", "Введите проверенные точные цвета. Укажите общие цвета во всех подходящих материалах; общие и неизвестные цвета не назначаются."],
  "No semantic recognition: review the proposed layers before saving.": ["Semantik tanıma deyil: saxlamazdan əvvəl layları yoxlayın.", "Не семантическое распознавание: проверьте слои перед сохранением."],
  "Use these reviewed source colors.": ["Bu yoxlanmış mənbə rənglərindən istifadə et.", "Использовать эти проверенные исходные цвета."],
  "Use material names followed by exact HEX colors.": ["Material adından sonra dəqiq HEX rənglərini yazın.", "Укажите названия материалов, затем точные HEX цвета."],
  "Choose two to six distinct material rows.": ["İki-altı fərqli material sətri seçin.", "Выберите от двух до шести разных строк материалов."],
  "Opt in and refresh first.": ["Əvvəlcə seçimi təsdiqləyin və yeniləyin.", "Сначала подтвердите выбор и обновите."],
  "Experimental local prototypes": ["Eksperimental yerli prototiplər", "Экспериментальные локальные прототипы"],
  "Local prototypes are experimental and unproven on independent references. They can incorrectly label similar-looking materials; review every pixel.": ["Yerli prototiplər eksperimentaldır və müstəqil referanslarda təsdiqlənməyib. Oxşar görünüşlü materialları səhv etiketləyə bilər; hər pikseli yoxlayın.", "Локальные прототипы экспериментальны и не подтверждены на независимых примерах. Они могут ошибочно помечать похожие материалы; проверяйте каждый пиксель."],
  "{count} eligible local prototypes.": ["{count} uyğun yerli prototip.", "{count} подходящих локальных прототипов."],
  " · {count} local prototypes": [" · {count} yerli prototip", " · {count} локальных прототипов"],
  "Local prototype examples: {count}. Reconfirm earlier v2 samples if they lack local prototypes.": ["Yerli prototip nümunələri: {count}. Yerli prototipi olmayan əvvəlki v2 nümunələrini yenidən təsdiqləyin.", "Примеры локальных прототипов: {count}. Повторно подтвердите старые v2, если у них нет локальных прототипов."],
  "Materials needing independent examples": ["Müstəqil nümunə tələb edən materiallar", "Материалы, требующие независимых примеров"],
  "Teach more independent reviewed examples.": ["Daha çox müstəqil yoxlanılmış nümunə əlavə edin.", "Добавьте больше независимых проверенных примеров."],
  "Fewer than two supported material layers were suggested.": ["İkidən az dəstəklənən material qatı təklif edildi.", "Предложено менее двух поддерживаемых слоёв материалов."],
  "No unknown source pixels would remain; review manually.": ["Naməlum mənbə pikseli qalmayacaq; əl ilə yoxlayın.", "Не останется неизвестных исходных пикселей; проверьте вручную."],
  "The editable copy would exceed the layer limit.": ["Redaktə olunan nüsxə qat həddini keçəcək.", "Редактируемая копия превысит лимит слоёв."],
  "Suggest material layers": ["Material qatları təklif et", "Предложить слои материалов"],
  "Use reviewed independent material examples.": ["Yoxlanılmış müstəqil material nümunələrindən istifadə et.", "Использовать проверенные независимые примеры материалов."],
  "Full material contact sheet": ["Bütün materialların müqayisə lövhəsi", "Общий лист материалов"],
  "Source, unknown remainder and proposed material layers": ["Mənbə, naməlum qalıq və təklif olunan material qatları", "Исходник, неизвестный остаток и предложенные слои"],
  "Selected material layer preview": ["Seçilmiş material qatının önizləməsi", "Предпросмотр выбранного слоя материала"],
  "Inspect preview layer": ["Önizləmə qatına bax", "Проверить слой предпросмотра"],
  "Preview zoom": ["Önizləmə miqyası", "Масштаб предпросмотра"],
  "I reviewed these material suggestions and want one editable copy.": ["Material təkliflərini yoxladım və bir redaktə edilə bilən nüsxə istəyirəm.", "Я проверил предложения материалов и хочу одну редактируемую копию."],
  "{material} · {count} independent sources": ["{material} · {count} müstəqil mənbə", "{material} · {count} независимых источников"],
  "Eligible": ["Uyğundur", "Подходит"],
  "Needs more independent examples": ["Daha çox müstəqil nümunə lazımdır", "Нужно больше независимых примеров"],
  "Refresh example eligibility": ["Nümunələrin uyğunluğunu yenilə", "Обновить пригодность примеров"],
  "{count} eligible materials · {examples} eligible examples · {negative} counterexamples.": ["{count} uyğun material · {examples} uyğun nümunə · {negative} əks nümunə.", "{count} подходящих материалов · {examples} примеров · {negative} контрпримеров."],
  "At least two different materials need two independent reviewed examples each. Review examples from different source sprites, or use manual part selection.": ["Ən azı iki material üçün ayrı-ayrılıqda iki müstəqil yoxlanılmış nümunə lazımdır. Fərqli spritlərdə nümunələri yoxlayın və ya əl ilə hissə seçin.", "Для двух разных материалов нужны минимум по два независимых проверенных примера. Проверьте разные спрайты или выделите части вручную."],
  "Eligibility is not proof of material identity. Opt in and preview before saving.": ["Uyğunluq materialın kimliyini sübut etmir. Rejimi seçin və saxlamadan əvvəl önizləyin.", "Пригодность не доказывает материал. Включите режим и просмотрите результат перед сохранением."],
  "Preview suggested material layers": ["Təklif olunan material qatlarını önizlə", "Просмотреть предложенные слои материалов"],
  "{material} · {pixels} pixels · {examples} reviewed examples": ["{material} · {pixels} piksel · {examples} yoxlanılmış nümunə", "{material} · {pixels} пикселей · {examples} проверенных примеров"],
  "Exclude this material": ["Bu materialı seçimdən çıxar", "Исключить этот материал"],
  "Material choice changed. Preview again before saving.": ["Material seçimi dəyişdi. Saxlamadan əvvəl yenidən önizləyin.", "Выбор материала изменён. Повторите просмотр перед сохранением."],
  "Unknown or unassigned pixels: {count}. They remain unchanged in the copy.": ["Naməlum və ya təyin edilməmiş piksel: {count}. Nüsxədə dəyişməz qalır.", "Неизвестные или неназначенные пиксели: {count}. В копии они не меняются."],
  "Protected: {protected} · unsafe: {unsafe} · uncertain: {uncertain} · shared: {shared} · small: {small} · excluded: {excluded}": ["Qorunan: {protected} · təhlükəli: {unsafe} · qeyri-müəyyən: {uncertain} · ortaq: {shared} · kiçik: {small} · istisna: {excluded}", "Защищённые: {protected} · небезопасные: {unsafe} · неопределённые: {uncertain} · общие: {shared} · мелкие: {small} · исключённые: {excluded}"],
  "Review each suggested layer. These are appearance matches, not confirmed material identities.": ["Hər təklif olunan qatı yoxlayın. Bunlar görünüş uyğunluğudur, təsdiqlənmiş material kimliyi deyil.", "Проверьте каждый предложенный слой. Это совпадение внешнего вида, а не подтверждённый материал."],
  "No safe multi-material separation can be saved from this proposal.": ["Bu təklifdən təhlükəsiz çoxmateriallı bölgü saxlamaq olmur.", "Из этого предложения нельзя безопасно сохранить разделение на материалы."],
  "Choose more independent examples or use manual part selection.": ["Daha çox müstəqil nümunə seçin və ya əl ilə hissə seçiminə keçin.", "Выберите больше независимых примеров или выделите части вручную."],
  "Save reviewed material copy": ["Yoxlanılmış material nüsxəsini saxla", "Сохранить проверенную копию материалов"],
  "Review or add material examples": ["Material nümunələrinə bax və ya əlavə et", "Проверить или добавить примеры материалов"],
  "Review proposed layers": ["Təklif olunan qatlara bax", "Проверить предложенные слои"],
  "This local tool compares visible pixel appearance with examples you previously reviewed. It does not recognize materials or objects with semantic certainty. The original artwork never changes.": ["Bu lokal alət görünən pikselləri əvvəl yoxladığınız nümunələrlə müqayisə edir. Materialı və ya obyekti semantik dəqiqliklə tanımır. Orijinal şəkil heç vaxt dəyişmir.", "Локальный инструмент сравнивает видимые пиксели с ранее проверенными примерами. Он не гарантирует семантическое распознавание. Исходник никогда не меняется."],
  "Opt in to reviewed example matching first.": ["Əvvəl yoxlanılmış nümunə uyğunlaşdırmasını aktiv edin.", "Сначала включите сопоставление проверенных примеров."],
  "Choose two to six eligible materials.": ["İkidən altıya qədər uyğun material seçin.", "Выберите от двух до шести подходящих материалов."],
  "Refresh the material examples first.": ["Əvvəl material nümunələrini yeniləyin.", "Сначала обновите примеры материалов."],
  "Material example method": ["Material nümunəsi üsulu", "Способ примера материала"],
  "Appearance v2 (experimental)": ["Görünüş v2 (eksperimental)", "Внешний вид v2 (экспериментальный)"],
  "Legacy examples (wood, glass, metal)": ["Köhnə nümunələr (taxta, şüşə, metal)", "Прежние примеры (дерево, стекло, металл)"],
  "Legacy example": ["Köhnə nümunə", "Прежний пример"],
  "Appearance v2: {newCount}; legacy only: {oldCount}": ["Görünüş v2: {newCount}; yalnız köhnə: {oldCount}", "Внешний вид v2: {newCount}; только старые: {oldCount}"],
  "Teach v2 examples from separate source assets; old-only examples are not used by the new material suggestion.": ["V2 nümunələrini ayrı mənbə resurslarından öyrədin; yeni material təklifi yalnız köhnə nümunələrdən istifadə etmir.", "Обучайте v2 на отдельных исходниках; новый подбор не использует только старые примеры."],
  "Use clean, visible material pixels only. Confirm examples from at least two independent source assets per material.": ["Yalnız təmiz və görünən material piksellərini seçin. Hər material üçün ən azı iki müstəqil mənbə nümunəsini təsdiqləyin.", "Выбирайте только чистые видимые пиксели. Подтвердите минимум два независимых исходника на материал."],
  "The correction must contain packetFingerprint, reviewFingerprint and parts.": ["Düzəlişdə paket, baxış identifikatoru və hissələr olmalıdır.", "Исправление должно содержать идентификаторы пакета, проверки и части."],
  "This correction belongs to a different reviewed separation.": ["Bu düzəliş başqa yoxlanılmış hissə bölgüsünə aiddir.", "Это исправление относится к другой проверенной разбивке."],
  "Second-pass review evidence": ["İkinci yoxlama üçün sübut", "Данные для повторной проверки"],
  "Paste revised proposal JSON": ["Düzəldilmiş JSON təklifini yapışdır", "Вставить исправленное JSON-предложение"],
  "Second-pass instructions and metadata": ["İkinci yoxlama təlimatları və metadata", "Инструкции и метаданные повторной проверки"],
  "Prepare second-pass evidence": ["İkinci yoxlama paketini hazırla", "Подготовить повторную проверку"],
  "Second-pass evidence prepared locally. Nothing has been sent.": ["İkinci yoxlama paketi yerli hazırlandı. Heç nə göndərilməyib.", "Данные повторной проверки подготовлены локально. Ничего не отправлено."],
  "Download second-pass PNG": ["İkinci yoxlamanın PNG-sini endir", "Скачать PNG повторной проверки"],
  "Download second-pass JSON": ["İkinci yoxlamanın JSON-unu endir", "Скачать JSON повторной проверки"],
  "Load revised visual draft": ["Düzəldilmiş vizual qaralamanı yüklə", "Загрузить исправленный визуальный черновик"],
  "Revised draft loaded. Validate and preview again before saving.": ["Düzəlişli qaralama yükləndi. Saxlamadan əvvəl yenidən yoxlayın və önizləyin.", "Исправленный черновик загружен. Проверьте и просмотрите его перед сохранением."],
  "Optional second-pass correction": ["İstəyə görə ikinci düzəliş", "Необязательная повторная коррекция"],
  "Share these files with a vision model only if you choose. A revised proposal is a draft, not an automatic edit.": ["İstəsəniz faylları görüntü modelinə özünüz verin. Düzəldilmiş təklif yalnız qaralamadır, avtomatik redaktə deyil.", "При желании передайте файлы модели зрения самостоятельно. Исправленное предложение является черновиком, а не автоматической правкой."],
  "Packet image and model instructions": ["Paket şəkli və model təlimatları", "Изображение пакета и инструкции модели"],
  "Original model proposal JSON": ["Modelin ilkin JSON təklifi", "Исходное предложение модели JSON"],
  "Editing the original JSON resets visual corrections.": ["İlkin JSON-u dəyişmək vizual düzəlişləri sıfırlayır.", "Изменение исходного JSON сбрасывает визуальные коррекции."],
  "Parts overlap at {count} pixels. First: {a} / {b} ({x}, {y}).": ["Hissələr {count} pikseldə üst-üstə düşür. İlk: {a} / {b} ({x}, {y}).", "Части пересекаются в {count} пикселях. Первое: {a} / {b} ({x}, {y})."],
  "Full overlap diagnostics": ["Tam kəsişmə diaqnostikası", "Полная диагностика пересечения"],
  "Show pixel grid": ["Piksel torunu göstər", "Показать пиксельную сетку"],
  "The correction canvas is not visible.": ["Düzəliş sahəsi görünmür.", "Холст коррекции не виден."],
  "Choose a valid correction tool.": ["Etibarlı düzəliş aləti seçin.", "Выберите допустимый инструмент коррекции."],
  "Correction points must be inside the native canvas.": ["Düzəliş nöqtələri ilkin piksel sahəsində olmalıdır.", "Точки коррекции должны находиться в исходном холсте."],
  "Choose two rectangle corners.": ["Düzbucaqlının iki küncünü seçin.", "Выберите два угла прямоугольника."],
  "The rectangle needs a non-zero width and height.": ["Düzbucaqlının eni və hündürlüyü sıfırdan böyük olmalıdır.", "Ширина и высота прямоугольника должны быть больше нуля."],
  "Use 3–32 distinct polygon vertices.": ["Çoxbucaqlı üçün 3–32 fərqli təpə nöqtəsi seçin.", "Используйте 3–32 различные вершины многоугольника."],
  "The polygon needs a non-zero area.": ["Çoxbucaqlının sahəsi sıfır olmamalıdır.", "Площадь многоугольника должна быть ненулевой."],
  "Choose a proposed part first.": ["Əvvəl təklif olunan hissəni seçin.", "Сначала выберите предложенную часть."],
  "Repair invalid proposal geometry before adding a correction.": ["Düzəlişdən əvvəl yararsız təklif həndəsəsini düzəldin.", "Исправьте недопустимую геометрию перед добавлением коррекции."],
  "This part has reached 16 geometry operations. Undo or simplify the original proposal.": ["Bu hissədə 16 həndəsi əməliyyat həddinə çatılıb. Geri alın və ya ilkin təklifi sadələşdirin.", "Достигнут предел 16 геометрических операций. Отмените действие или упростите предложение."],
  "Part correction canvas": ["Hissə düzəlişi sahəsi", "Холст коррекции части"],
  "Rectangle correction": ["Düzbucaqlı düzəliş", "Прямоугольная коррекция"],
  "Polygon correction": ["Çoxbucaqlı düzəliş", "Многоугольная коррекция"],
  "{count}/16 geometry operations · {drafts} visual corrections": ["{count}/16 həndəsi əməliyyat · {drafts} vizual düzəliş", "{count}/16 операций · {drafts} визуальных коррекций"],
  "Green marks are the latest validated part.": ["Yaşıl işarələr son yoxlanılmış hissəni göstərir.", "Зелёные отметки показывают последнюю проверенную часть."],
  "No current validated highlight. Preview the corrected proposal.": ["Cari yoxlanılmış seçim yoxdur. Düzəlişə önizləmədə baxın.", "Нет текущего проверенного выделения. Просмотрите исправленное предложение."],
  "Add correction to draft": ["Düzəlişi qaralamaya əlavə et", "Добавить коррекцию в черновик"],
  "Undo last visual correction": ["Son vizual düzəlişi geri al", "Отменить последнюю визуальную коррекцию"],
  "Reset visual corrections": ["Vizual düzəlişləri sıfırla", "Сбросить визуальные коррекции"],
  "Clear unfinished correction": ["Bitməmiş düzəlişi təmizlə", "Очистить незавершённую коррекцию"],
  "Use distinct correction vertices.": ["Fərqli düzəliş nöqtələri istifadə edin.", "Используйте различные вершины коррекции."],
  "Correct part boundaries": ["Hissənin sərhədlərini düzəlt", "Исправить границы части"],
  "Choose a part. Drag a rectangle or click polygon vertices on the native grid, then add the correction to the draft. Use the keyboard coordinates for exact pixel edges. Preview again before saving.": ["Hissə seçin. Piksel torunda düzbucaqlı çəkin və ya çoxbucaqlının nöqtələrini seçib düzəlişi qaralamaya əlavə edin. Dəqiq kənarlar üçün koordinat xanalarından istifadə edin. Saxlamadan əvvəl yenidən önizləyin.", "Выберите часть. Нарисуйте прямоугольник или задайте вершины многоугольника на исходной сетке, затем добавьте коррекцию в черновик. Для точных границ используйте поля координат. Перед сохранением просмотрите результат снова."],
  "Part to correct": ["Düzəldiləcək hissə", "Исправляемая часть"],
  "Correction operation": ["Düzəliş əməliyyatı", "Операция коррекции"],
  "Correction shape": ["Düzəliş forması", "Форма коррекции"],
  "Correction zoom": ["Düzəliş miqyası", "Масштаб коррекции"],
  "Preview corrected proposal": ["Düzəldilmiş təklifi önizlə", "Просмотреть исправленное предложение"],
  "Suggest conservative one-pixel contour additions.": ["Kontur üçün ehtiyatlı bir piksellik əlavələr təklif et.", "Предложить осторожное расширение контура на один пиксель."],
  "Finish or clear the current correction before previewing.": ["Önizləmədən əvvəl cari düzəlişi tamamlayın və ya təmizləyin.", "Завершите или очистите текущую коррекцию перед просмотром."],
  "Contour pixels added: {count}": ["Əlavə edilən kontur pikselləri: {count}", "Добавлено пикселей контура: {count}"],
  "Automatic contour additions: {addedPixels} · abstained: {abstainedPixels} · contested: {contestedPixels} · unsafe: {unsafePixels} · excluded: {excludedPixels}.": ["Avtomatik kontur əlavələri: {addedPixels} · qeyri-müəyyən: {abstainedPixels} · mübahisəli: {contestedPixels} · təhlükəli: {unsafePixels} · istisna: {excludedPixels}.", "Автодобавления контура: {addedPixels} · неопределённые: {abstainedPixels} · спорные: {contestedPixels} · небезопасные: {unsafePixels} · исключённые: {excludedPixels}."],
  "Finish or clear the current correction before saving.": ["Saxlamadan əvvəl cari düzəlişi tamamlayın və ya təmizləyin.", "Завершите или очистите текущую коррекцию перед сохранением."],
  "Visual draft changed. Validate and preview again before saving.": ["Vizual qaralama dəyişdi. Saxlamadan əvvəl yenidən yoxlayın və önizləyin.", "Визуальный черновик изменён. Повторите проверку и просмотр перед сохранением."],
  "Place correction vertex": ["Düzəliş nöqtəsini yerləşdir", "Установить вершину коррекции"],
  "Exclude saved protected pixels locally (keep them unchanged).": ["Qorunan pikselləri yerli olaraq seçimdən çıxar (dəyişmədən saxla).", "Исключить защищённые пиксели локально (оставить без изменений)."],
  "Protected pixels omitted: {count}": ["Qorunaraq seçimdən çıxarılan piksel: {count}", "Исключено защищённых пикселей: {count}"],
  "Unmapped: {count}": ["Uyğunlaşdırılmayan: {count}", "Несопоставлено: {count}"],
  "Protected skipped: {count}": ["Qorunaraq buraxılan: {count}", "Защищённых пропущено: {count}"],
  "No valid project ramps for this palette. Open Project material ramps to review them.": ["Bu palitra üçün etibarlı material tonu yoxdur. Layihənin material tonları bölməsini yoxla.", "Нет подходящих материальных тонов для этой палитры. Проверьте палитры материалов проекта."],
  "Vision proposal review": ["Vizual model təklifinin yoxlanılması","Проверка предложения модели зрения"],
  "Region method": ["Regionların seçim üsulu","Метод выделения областей"],
  "Color family": ["Rəng ailəsi","Цветовое семейство"],
  "Connected regions": ["Birləşmiş sahələr","Связанные области"],
  "Automatic region method": ["Avtomatik region üsulu","Автоматический выбор областей"],
  "Vision packet source and regions": ["Vizual paket mənbəyi və sahələr","Исходник и области пакета зрения"],
  "Validated layer separation": ["Yoxlanılmış qat ayrılması","Проверенное разделение слоёв"],
  "Packet zoom": ["Paketin miqyası","Масштаб пакета"],
  "Review zoom": ["Yoxlama miqyası","Масштаб просмотра"],
  "Vision instructions and packet metadata": ["Vizual model təlimatları və paket metadatası","Инструкции для модели зрения и метаданные пакета"],
  "Paste model proposal JSON": ["Model təklifinin JSON-unu daxil edin","Вставьте JSON предложения модели"],
  "I reviewed the actual layer preview and want to save one editable copy.": ["Qatların real önizləməsini yoxladım və bir redaktə edilə bilən nüsxə saxlamaq istəyirəm.","Я проверил фактический предпросмотр слоёв и хочу сохранить одну редактируемую копию."],
  "Packet prepared locally. Nothing has been sent to an external service.": ["Paket lokal hazırlanıb. Xarici xidmətə heç nə göndərilməyib.","Пакет подготовлен локально. Ничего не отправлено внешним сервисам."],
  "Download packet JSON": ["Paketin JSON-unu endir","Скачать JSON пакета"],
  "Validate proposal and preview": ["Təklifi yoxla və önizlə","Проверить предложение и показать предпросмотр"],
  "{name} · {count} pixels · Model hint: {material}": ["{name} · {count} piksel · Modelin ehtimalı: {material}","{name} · {count} пикселей · Подсказка модели: {material}"],
  "Transparent pixels omitted: {count}": ["Buraxılan şəffaf piksellər: {count}","Пропущено прозрачных пикселей: {count}"],
  "Unassigned pixels: {count}. They stay in the original layer of the copy.": ["Təyin edilməmiş piksellər: {count}. Onlar nüsxənin ilkin qatında qalır.","Нераспределённые пиксели: {count}. Они остаются в исходном слое копии."],
  "Validated geometry, not semantic recognition. Compare the original, residual and proposed parts before approving.": ["Həndəsə yoxlanılıb, semantik tanıma yox. Təsdiqdən əvvəl orijinalı, qalıqları və təklif olunan hissələri müqayisə edin.","Проверена геометрия, а не семантическое распознавание. Перед подтверждением сравните оригинал, остаток и предложенные части."],
  "Save reviewed editable copy": ["Yoxlanılmış redaktə edilə bilən nüsxəni saxla","Сохранить проверенную редактируемую копию"],
  "1. Review or download the packet": ["1. Paketi yoxlayın və ya endirin","1. Просмотрите или скачайте пакет"],
  "2. Inspect and approve the separation": ["2. Ayrılmanı yoxlayın və təsdiqləyin","2. Проверьте и подтвердите разделение"],
  "If you choose to use a vision model, share only the downloaded PNG and JSON with that model yourself. Paste its JSON here. No provider is connected by this panel.": ["Vizual model istifadə edirsinizsə, endirilmiş PNG və JSON fayllarını özünüz həmin modellə paylaşın. Modelin JSON-unu bura daxil edin. Bu panel heç bir provayderə qoşulmur.","Если вы решили использовать модель зрения, самостоятельно передайте ей скачанные PNG и JSON. Вставьте сюда её JSON. Панель не подключает никаких провайдеров."],
  "Use manual captured selections instead": ["Əvəzində əl ilə götürülmüş seçimləri istifadə et","Использовать ручные сохранённые выделения"],
  "Make a local review packet from this layer. External model suggestions are optional and never trusted until the core validates them and you approve the actual pixels. No artwork changes during review.": ["Bu qatdan lokal yoxlama paketi yaradın. Xarici model təklifləri könüllüdür; sistem yoxlamadan və siz real pikselləri təsdiqləmədən onlara etibar edilmir. Yoxlama zamanı rəsm dəyişmir.","Создайте локальный пакет проверки из этого слоя. Предложения внешней модели необязательны; они не принимаются без проверки системой и подтверждения фактических пикселей пользователем. При проверке рисунок не изменяется."],
  "The proposal is too large. Use at most 100,000 characters of JSON.": ["Təklif həddən artıq böyükdür. Ən çox 100 000 simvolluq JSON istifadə edin.","Предложение слишком большое. Используйте до 100 000 символов JSON."],
  "Paste a valid JSON object, without Markdown or extra text.": ["Markdown və əlavə mətn olmadan düzgün JSON obyekti daxil edin.","Вставьте корректный объект JSON без Markdown и дополнительного текста."],
  "The proposal must contain only packetFingerprint and parts.": ["Təklifdə yalnız packetFingerprint və parts olmalıdır.","Предложение должно содержать только packetFingerprint и parts."],
  "This proposal belongs to a different packet. Create a new packet and review its JSON.": ["Bu təklif başqa paketə aiddir. Yeni paket yaradın və onun JSON-unu yoxlayın.","Предложение относится к другому пакету. Создайте новый пакет и проверьте его JSON."],
  "Propose between two and six parts.": ["İki-altı hissə təklif edin.","Предложите от двух до шести частей."],
  "Match several parts to project style": ["Bir neçə hissəni layihə üslubuna uyğunlaşdır","Согласовать несколько деталей со стилем проекта"],
  "Part {number}": ["Hissə {number}","Деталь {number}"],
  "Choose a layer": ["Qat seç","Выберите слой"],
  "Source tone count": ["Mənbə tonlarının sayı","Количество исходных тонов"],
  "Choose a color": ["Rəng seç","Выберите цвет"],
  "Preview project style on parts": ["Hissələrin layihə üslubuna önizləməsi","Предпросмотр стиля проекта на деталях"],
  "Choose a layer, project material and ordered source colors for every part.": ["Hər hissə üçün qat, layihə materialı və sıralanmış mənbə rənglərini seç.","Выберите слой, материал проекта и упорядоченные исходные цвета каждой детали."],
  "Choose each layer only once.": ["Hər qatı yalnız bir dəfə seç.","Выбирайте каждый слой только один раз."],
  "Material mask scope": ["Material maskası sahəsi","Область маски материала"],
  "Whole isolated layer": ["Bütöv təcrid olunmuş qat","Весь изолированный слой"],
  "Use disjoint named masks for several roles on one layer.": ["Bir qatdakı müxtəlif material rolları üçün kəsişməyən adlı maskalar seç.","Для разных материалов одного слоя выберите непересекающиеся именованные маски."],
  "Named material masks let you assign separate roles on one layer. Overlapping masks are rejected.": ["Adlı material maskaları eyni qatda ayrı material rolları seçməyə imkan verir. Kəsişən maskalar qəbul edilmir.","Именованные маски позволяют назначать разные материалы в одном слое. Пересечения масок запрещены."],
  "Named material masks overlap; choose disjoint roles": ["Adlı material maskaları kəsişir; kəsişməyən sahələr seç.","Именованные маски пересекаются; выберите непересекающиеся области."],
  "No such named material mask": ["Belə adlı material maskası yoxdur","Именованная маска не найдена"],
  "Named material mask does not match the canvas": ["Adlı material maskası kətana uyğun gəlmir","Именованная маска не соответствует холсту"],
  "Source colors must be ordered darkest to lightest": ["Mənbə rənglərini tünddən açığa sırala","Исходные цвета должны идти от тёмного к светлому"],
  "Review the complete preview. Source artwork is unchanged.": ["Bütün önizləməni yoxla. Mənbə rəsmi dəyişməyib.","Проверьте полный предпросмотр. Исходное изображение не изменено."],
  "Save style-matched editable copy": ["Üsluba uyğun redaktə olunan nüsxəni saxla","Сохранить редактируемую копию в стиле проекта"],
  "Choose existing isolated layers and explicitly map three or four visible colors from darkest to lightest. This adapts material tones, not camera angle, geometry or pixel density.": ["Ayrı qatları seç və üç və ya dörd görünən rəngi tünddən açığa uyğunlaşdır. Bu, material tonunu dəyişir; kamera bucağı, həndəsə və piksel sıxlığı yox.","Выберите отдельные слои и явно сопоставьте три или четыре видимых цвета от тёмного к светлому. Меняются тона материала, не ракурс, геометрия или плотность пикселей."],
  "First separate at least two editable parts.": ["Əvvəl ən azı iki redaktə olunan hissə ayır.","Сначала отделите не менее двух редактируемых деталей."],
  "Guided color selection": ["İstiqamətləndirilmiş rəng seçimi","Выбор цвета с подсказками"],
  "Source sprite for guided color selection": ["Rəng seçimi üçün mənbə spriti","Исходный спрайт для выбора цвета"],
  "Guided selection overlay": ["İstiqamətləndirilmiş seçim önizləməsi","Предпросмотр направленного выделения"],
  "Mark wanted color": ["İstənilən rəngi işarələ","Отметить нужный цвет"],
  "Mark unwanted color": ["İstənməyən rəngi işarələ","Отметить ненужный цвет"],
  "Remove last color mark": ["Son rəng işarəsini sil","Удалить последнюю отметку цвета"],
  "Clear color marks": ["Rəng işarələrini təmizlə","Очистить отметки цвета"],
  "Guided selection options": ["Rəng seçimi parametrləri","Параметры направленного выделения"],
  "Maximum pixels": ["Maksimum piksel sayı","Максимум пикселей"],
  "Color radius": ["Rəng radiusu","Радиус цвета"],
  "Color separation": ["Rənglərin fərqlənmə həddi","Различие цветов"],
  "Excluded colors (hex, comma separated)": ["Xaric edilən rənglər (hex, vergüllə ayırın)","Исключённые цвета (hex, через запятую)"],
  "Smaller color radius or larger color separation leaves more uncertain pixels out. This is not material recognition.": ["Kiçik rəng radiusu və ya böyük fərqlənmə həddi daha çox qeyri-müəyyən pikseli istisna edir. Bu, material tanıma deyil.","Меньший радиус цвета или большее различие исключает больше неопределённых пикселей. Это не распознавание материалов."],
  "Wanted: {wanted}/8 · Unwanted: {unwanted}/12": ["İstənilən: {wanted}/8 · İstənməyən: {unwanted}/12","Нужные: {wanted}/8 · Ненужные: {unwanted}/12"],
  "Marked coordinates: {wanted} / {unwanted}": ["İşarələnmiş koordinatlar: {wanted} / {unwanted}","Отмеченные координаты: {wanted} / {unwanted}"],
  "The marked pixels must be separate.": ["İşarələnən piksellər fərqli olmalıdır.","Отмеченные пиксели должны быть разными."],
  "The color mark limit has been reached. Remove a mark first.": ["Rəng işarəsi limitinə çatılıb. Əvvəlcə bir işarəni silin.","Достигнут предел отметок цвета. Сначала удалите одну отметку."],
  "Preview guided selection": ["Rəng seçiminə önbaxış","Предпросмотр направленного выделения"],
  "Check the guided selection options.": ["Rəng seçimi parametrlərini yoxlayın.","Проверьте параметры направленного выделения."],
  "Use up to 16 excluded colors in #rrggbb format.": ["#rrggbb formatında ən çox 16 rəng istisna edin.","Исключите до 16 цветов в формате #rrggbb."],
  "{count} pixels proposed · {uncertain} uncertain colors omitted · {excluded} excluded pixels.": ["{count} piksel təklif edilir · {uncertain} qeyri-müəyyən piksel buraxılıb · {excluded} piksel istisna edilib.","Предложено {count} пикселей · пропущено {uncertain} неопределённых · исключено {excluded} пикселей."],
  "Inspect the highlighted boundary before confirming.": ["Təsdiqdən əvvəl işarələnmiş sərhədi yoxlayın.","Проверьте выделенную границу перед подтверждением."],
  "Mark colors to keep and colors to leave out. Use the image or enter pixel coordinates.": ["Saxlanacaq və çıxarılacaq rəngləri işarələyin. Şəkildən seçin və ya piksel koordinatlarını daxil edin.","Отметьте нужные и ненужные цвета. Используйте изображение или введите координаты пикселей."],
  "This experimental tool follows connected visible colors and leaves uncertain pixels out. It does not identify objects or materials.": ["Bu eksperimental alət birləşmiş görünən rəngləri seçir və qeyri-müəyyən pikselləri kənarda saxlayır. Obyekt və materialları tanımır.","Экспериментальный инструмент выделяет связанные видимые цвета и исключает неопределённые пиксели. Он не распознаёт объекты и материалы."],
  "Mark separate visible, unprotected pixels. Wanted marks must be inside the working selection.": ["Fərqli, görünən və qorunmayan pikselləri işarələyin. İstənilən işarələr işçi seçiminin daxilində olmalıdır.","Отметьте разные видимые незащищённые пиксели. Нужные отметки должны быть внутри рабочего выделения."],
  "Wanted and unwanted colors are too similar. Choose more distinct marks or use the lasso.": ["İstənilən və istənməyən rənglər çox oxşardır. Fərqli işarələr seçin və ya lasso alətindən istifadə edin.","Нужные и ненужные цвета слишком похожи. Выберите более различимые отметки или используйте лассо."],
  "A marked color is uncertain. Try another pixel.": ["İşarələnmiş rəng qeyri-müəyyəndir. Başqa pikseli yoxlayın.","Отмеченный цвет неоднозначен. Попробуйте другой пиксель."],
  "The proposed region is too small. Mark another wanted tone.": ["Təklif olunan sahə çox kiçikdir. Başqa istənilən tonu işarələyin.","Предложенная область слишком мала. Отметьте другой нужный оттенок."],
  "The proposed region is too broad. Add unwanted marks or limit the canvas selection.": ["Təklif olunan sahə həddən artıq genişdir. İstənməyən işarələr əlavə edin və ya kətan seçimini məhdudlaşdırın.","Предложенная область слишком велика. Добавьте ненужные отметки или ограничьте выделение на холсте."],
  "The region has an unclear connection to a neighboring part. Add a more specific unwanted mark.": ["Sahənin qonşu hissə ilə əlaqəsi qeyri-müəyyəndir. Daha dəqiq istənməyən işarə əlavə edin.","Связь области с соседней частью неоднозначна. Добавьте более точную ненужную отметку."],
  "Too many boundary pixels are uncertain. Add better marks or use the lasso.": ["Həddən artıq çox sərhəd pikseli qeyri-müəyyəndir. Daha uyğun işarələr əlavə edin və ya lasso alətindən istifadə edin.","Слишком много неопределённых граничных пикселей. Добавьте более точные отметки или используйте лассо."],
  "Engine target": ["Mühərrik hədəfi", "Целевая среда"],
  "Ramp direction": ["Rampa istiqaməti", "Направление пандуса"],
  "South": ["Cənub", "Юг"], "East": ["Şərq", "Восток"], "West": ["Qərb", "Запад"],
  "Export animated Godot ZIP": ["Animasiyalı Godot ZIP ixracı", "Экспорт анимированного Godot ZIP"],
  "Tilled soil brush": ["Şumlanmış torpaq fırçası", "Кисть вспаханной почвы"],
  "Landscape": ["Təbii landşaft", "Ландшафт"],
  "Export engine ZIP": ["Mühərrik ZIP ixracı", "Экспорт ZIP движка"],
  "Export water motion ZIP": ["Su animasiyası ZIP ixracı", "Экспорт ZIP анимации воды"],
  "Godot and Phaser exports are graph-step demos; Tiled exports a raster map with route objects, not a native editable tileset.": ["Godot və Phaser ixracları qraf addımlı demolardır; Tiled marşrut obyektli raster xəritə ixrac edir, yerli redaktə olunan tileset deyil.", "Экспорт Godot и Phaser — демонстрации движения по графу; Tiled экспортирует растровую карту с объектами маршрутов, а не нативный редактируемый набор тайлов."],
  "Meadow decoration": ["Çəmən dekorasiyası", "Декор луга"],
  "Play water motion": ["Su animasiyasını oynat", "Воспроизвести анимацию воды"],
  "Stop motion": ["Animasiyanı dayandır", "Остановить анимацию"],
  "Animated terrain preview": ["Animasiyalı ərazi önizləməsi", "Предпросмотр анимации рельефа"],
  "Rendering water motion…": ["Su animasiyası hazırlanır…", "Рендеринг анимации воды…"],
  "Water motion preview playing.": ["Su animasiyası oynayır.", "Анимация воды воспроизводится."],
  "Water motion stopped.": ["Su animasiyası dayandırıldı.", "Анимация воды остановлена."],
  "Terrain World": ["Terrain dünyası", "Мир рельефа"],
  "Build a world with elevation, flowing water and trails. Edit logical cells on the left and inspect the projected world on the right. Elevated trails support organic relief on a single level. Ramp approaches require exact JSON controls.": ["Relyef, su və yollarla dünya qur. Solda xəritə hüceyrələrini dəyiş, sağda layihələndirilmiş dünyaya bax. Yüksək cığırlar yalnız üzvi relyefdə eyni səviyyədə işləyir. Rampaya yaxınlaşma üçün dəqiq JSON idarəetməsi tələb olunur.", "Создайте мир с рельефом, водой и тропами. Слева изменяйте логическую сетку, справа проверяйте проекцию. Поднятые тропы поддерживаются на одном уровне органического рельефа. Подход к пандусу требует точных параметров JSON."],
  "New example": ["Yeni nümunə", "Новый пример"],
  "Open selected world": ["Seçilmiş dünyanı aç", "Открыть выбранный мир"],
  "Undo draft": ["Qaralamanı geri al", "Отменить изменение"],
  "Redo draft": ["Təkrar et", "Повторить изменение"],
  "World name": ["Dünya adı", "Название мира"],
  "Save world copy": ["Dünya nüsxəsini saxla", "Сохранить копию мира"],
  "Export world ZIP": ["Dünya ZIP ixracı", "Экспорт ZIP мира"],
  "Logical map": ["Məntiqi xəritə", "Логическая карта"],
  "Erase height": ["Hündürlüyü sil", "Стереть высоту"],
  "Remove ramp": ["Rampanı sil", "Удалить пандус"],
  "Elevated trail points": ["Yüksək cığır nöqtələri", "Точки поднятой тропы"],
  "Elevated trail level": ["Cığırın hündürlük səviyyəsi", "Высота поднятой тропы"],
  "Select same-level cell centers on organic relief. Keep the full trail width away from cliff edges. For a ramp approach, edit the endpoint rampTop marker and coordinates in JSON.": ["Üzvi relyefdə eyni səviyyəli hüceyrə mərkəzlərini seç. Cığırın bütün enini uçurum kənarından uzaq saxla. Rampaya yaxınlaşmaq üçün JSON-da son nöqtənin rampTop işarəsini və koordinatlarını dəyiş.", "Выберите центры ячеек одного уровня на органическом рельефе. Держите всю ширину тропы вдали от края обрыва. Для подхода к пандусу измените метку rampTop и координаты конца в JSON."],
  "Trail points": ["Cığır nöqtələri", "Точки тропы"],
  "River points": ["Çay nöqtələri", "Точки реки"],
  "Lake outline": ["Göl konturu", "Контур озера"],
  "Bridge endpoints": ["Körpü ucları", "Концы моста"],
  "Connected fill": ["Bitişik doldur", "Связная заливка"],
  "Width in pixels": ["Piksellə en", "Ширина в пикселях"],
  "Cliff material": ["Qaya materialı", "Материал скалы"],
  "Cliff appearance": ["Qaya görünüşü", "Внешний вид скалы"],
  "Classic rock": ["Klassik qaya", "Классическая скала"],
  "Layered rock": ["Laylı qaya", "Слоистая скала"],
  "Sculpted rock": ["Təbii fasetli qaya", "Фактурная скала"],
  "Natural rock and grades": ["Təbii qaya və yamaclar", "Естественные скалы и склоны"],
  "Trail appearance": ["Cığır görünüşü", "Внешний вид тропы"],
  "Water motion profile": ["Su animasiyası profili", "Профиль движения воды"],
  "Mixed pond and stream flow": ["Göl və dar çay axını", "Смешанное движение пруда и ручья"],
  "Natural dirt": ["Təbii torpaq", "Естественная земля"],
  "Granite": ["Qranit", "Гранит"],
  "Sandstone": ["Qumdaşı", "Песчаник"],
  "Logical terrain grid": ["Məntiqi terrain toru", "Логическая сетка рельефа"],
  "Apply points": ["Nöqtələri tətbiq et", "Применить точки"],
  "Clear points": ["Nöqtələri təmizlə", "Очистить точки"],
  "Remove last feature": ["Son elementi sil", "Удалить последний элемент"],
  "Control points": ["İdarəetmə nöqtələri", "Контрольные точки"],
  "Projected world preview": ["Proyeksiyalı dünya önizləməsi", "Предпросмотр проекции мира"],
  "Show projection anchors": ["Proyeksiya nöqtələrini göstər", "Показать точки проекции"],
  "Show blocked cells": ["Bloklanmış hüceyrələri göstər", "Показать заблокированные ячейки"],
  "Projected terrain": ["Proyeksiyalı terrain", "Проекция рельефа"],
  "Recipe controls (JSON)": ["Resept idarəetməsi (JSON)", "Управление рецептом (JSON)"],
  "World recipe": ["Dünya resepti", "Рецепт мира"],
  "Apply recipe": ["Resepti tətbiq et", "Применить рецепт"],
  "Technical diagnostics": ["Texniki diaqnostika", "Техническая диагностика"],
  "Validated preview.": ["Önizləmə yoxlanıldı.", "Предпросмотр проверен."],
  "World copy saved.": ["Dünya nüsxəsi saxlanıldı.", "Копия мира сохранена."],
  "World ZIP downloaded.": ["Dünya ZIP faylı endirildi.", "ZIP мира загружен."],
  "Drag height strokes, or click cells to collect control points. Points use cell centers; bridges need two aligned endpoints. Apply points to see validation.": ["Hündürlük fırçasını sürüşdür və ya idarəetmə nöqtələrini seç. Nöqtələr hüceyrə mərkəzindədir; körpü iki uyğun istiqamətli uc tələb edir. Nöqtələri tətbiq etməklə yoxla.", "Проводите кистью высот или выбирайте контрольные точки. Точки в центре ячеек; мосту нужны два выровненных конца. Примените точки для проверки."],
  "Edit ground and elevated paths, river widths, lake outlines and bridge endpoints with exact world-pixel coordinates. Applying validates the complete recipe.": ["Yer və yüksək cığırlar, çay eni, göl konturu və körpü uclarını dəqiq dünya piksel koordinatları ilə dəyiş. Tətbiq bütün resepti yoxlayır.", "Редактируйте обычные и поднятые тропы, ширину рек, контуры озёр и концы мостов в точных мировых пикселях. Применение проверяет весь рецепт."],
  "Project lighting is not supported by Material Finish. Use Upper left, Upper right, or manual lighting.": ["Bu işıq istiqaməti Material işləməsində dəstəklənmir. Yuxarı sol, yuxarı sağ və ya əl ilə seçilən işıqdan istifadə et.", "Это направление света не поддерживается. Выберите верхний левый, верхний правый или ручной свет."],
  "From project profile": ["Layihə profilindən", "Из профиля проекта"],
  "Uses only the profile’s light direction ({direction}). Camera, material and strength do not change.": ["Yalnız profilin işıq istiqamətindən ({direction}) istifadə edir. Kamera, material və güc dəyişmir.", "Используется только направление света профиля ({direction}). Камера, материал и сила не меняются."],
  "Applied profile light: {direction}.": ["Tətbiq edilən profil işığı: {direction}.", "Свет профиля: {direction}."],
  "Applying a profile does not repaint existing assets. In Reference Studio, Material finish can use the profile’s top-left or top-right light; it does not change camera angle.": ["Profili tətbiq etmək mövcud rəsmləri dəyişmir. Reference Studio-da Material işləməsi profilin yuxarı sol və ya yuxarı sağ işığını götürə bilir; kamera bucağı dəyişmir.", "Применение профиля не перекрашивает готовые рисунки. В Reference Studio отделка материала может взять свет профиля сверху слева или справа, не меняя ракурс."],
  "Editable kit": ["Qatlı dəst", "Набор со слоями"],
  "Export editable kit ZIP": ["Qatlı dəsti ZIP kimi ixrac et", "Экспортировать ZIP набора со слоями"],
  "Import editable kit ZIP": ["Qatlı dəst ZIP faylını idxal et", "Импортировать ZIP набора со слоями"],
  "Editable kit ZIP": ["Qatlı dəst ZIP faylı", "ZIP набора со слоями"],
  "Choose 2–6 static assets": ["2–6 statik resurs seç", "Выберите 2–6 статических ресурсов"],
  "Kit name": ["Dəstin adı", "Имя набора"],
  "Download editable kit": ["Qatlı dəsti endir", "Скачать набор со слоями"],
  "Add at least two supported static assets.": ["Ən azı iki dəstəklənən statik resurs əlavə et.", "Добавьте минимум два поддерживаемых статических ресурса."],
  "{count} of 6 assets selected.": ["6 resursdan {count} seçilib.", "Выбрано ресурсов: {count} из 6."],
  "Preview editable kit": ["Qatlı dəstə önizlə", "Предпросмотр набора со слоями"],
  "Editable kit preview": ["Qatlı dəstin önizləməsi", "Предпросмотр набора со слоями"],
  "Import entire editable kit": ["Qatlı dəsti bütöv idxal et", "Импортировать весь набор со слоями"],
  "Editable kit imported.": ["Qatlı dəst idxal edildi.", "Набор со слоями импортирован."],
  "{count} editable assets ready. The kit imports in one step.": ["{count} qatlı resurs hazırdır. Dəst bir addımda idxal edilir.", "Готово ресурсов со слоями: {count}. Набор импортируется за один шаг."],
  "Keep the layers of several sprites in one ZIP. Scene layouts, animation and project history are not included.": ["Bir neçə sprite-ın qatlarını eyni ZIP-də saxla. Səhnə düzümü, animasiya və layihə tarixçəsi daxil deyil.", "Сохраните слои нескольких спрайтов в одном ZIP. Сцены, анимация и история проекта не включаются."],
  "Preview all members before import. Existing assets and the project palette stay unchanged. One Undo removes the entire kit.": ["İdxaldan əvvəl bütün resurslara bax. Mövcud resurslar və palitra dəyişmir. Bir Undo dəstin hamısını götürür.", "Проверьте все ресурсы перед импортом. Существующие ресурсы и палитра не меняются. Одна отмена убирает весь набор."],
  "Editable asset · keep layers (ZIP)": ["Redaktə olunan resurs · qatlarla (ZIP)", "Редактируемый ресурс · со слоями (ZIP)"],
  "Import editable asset ZIP": ["Qatlı ZIP resursunu idxal et", "Импортировать ZIP ресурса со слоями"],
  "Editable asset ZIP": ["Qatlı resurs ZIP faylı", "ZIP ресурса со слоями"],
  "Use Editable asset to move one layered sprite. Save an editable project to keep the full project or a rig.": ["Qatları olan bir sprite köçürmək üçün redaktə olunan resurs seç. Bütün layihəni və ya skeleti saxlamaq üçün redaktə olunan layihə kimi saxla.", "Используйте редактируемый ресурс для переноса одного спрайта со слоями. Для проекта или скелета сохраните редактируемый проект."],
  "Keeps one static sprite and its layers. Does not include the project, history, animation or rig.": ["Bir statik sprite və onun qatlarını saxlayır. Layihə, tarixçə, animasiya və skelet daxil edilmir.", "Сохраняет один статический спрайт и его слои. Проект, история, анимация и скелет не включаются."],
  "Preview a single layered asset before adding it to this project. Existing assets and the project palette stay unchanged.": ["Qatları olan bir resursu layihəyə əlavə etməzdən əvvəl ona bax. Mövcud resurslar və layihənin palitrası dəyişmir.", "Проверьте один многослойный ресурс перед добавлением. Существующие ресурсы и палитра проекта не меняются."],
  "Could not read editable asset ZIP": ["Qatlı resurs ZIP faylını oxumaq olmadı", "Не удалось прочитать ZIP ресурса со слоями"],
  "Editable asset ZIP exceeds 18 MB": ["Qatlı resurs ZIP faylı 18 MB-dan böyükdür", "ZIP ресурса со слоями превышает 18 МБ"],
  "Preview editable asset": ["Qatlı resursa önizlə", "Предпросмотр ресурса со слоями"],
  "Editable asset at original size": ["Qatlı resurs orijinal ölçüdə", "Ресурс со слоями в исходном размере"],
  "{w} × {h} px · {layers} editable layers · {protected} protected areas": ["{w} × {h} px · {layers} redaktə olunan qat · {protected} qorunan sahə", "{w} × {h} пкс · редактируемых слоёв: {layers} · защищённых областей: {protected}"],
  "Ready to import a new editable copy.": ["Yeni redaktə olunan nüsxəni idxal etməyə hazırdır.", "Можно импортировать новую редактируемую копию."],
  "Import as editable copy": ["Redaktə olunan nüsxə kimi idxal et", "Импортировать редактируемую копию"],
  "Editable asset imported.": ["Qatlı resurs idxal edildi.", "Редактируемый ресурс импортирован."],
  "Keep selected colors": ["Seçimdə rəngləri saxla", "Оставить цвета в выделении"],
  "Mark the colors to keep inside the current selection. This only changes the selection, not the sprite. Shared colors stay selected; trim them by hand if needed.": ["Cari seçimdə saxlanacaq rəngləri işarələ. Yalnız seçim dəyişir, rəsm yox. Ortaq rənglər seçimdə qalır; lazım olsa onları əl ilə çıxar.", "Отметьте цвета, которые нужно оставить. Меняется только выделение, а не рисунок. Общие цвета останутся выделенными; при необходимости уберите их вручную."],
  "Colors inside the selection": ["Seçimin içindəki rənglər", "Цвета внутри выделения"],
  "Preview filtered selection": ["Süzülmüş seçimə bax", "Предпросмотр отфильтрованного выделения"],
  "Keep colors in selection": ["Rəngləri seçimdə saxla", "Сохранить цвета в выделении"],
  "Filtered selection mask": ["Süzülmüş seçim maskası", "Маска отфильтрованного выделения"],
  "{count} colors marked to keep.": ["Saxlamaq üçün {count} rəng işarələnib.", "Отмечено цветов: {count}."],
  "{matched} pixels kept in the selection; {removed} excluded.": ["Seçimdə {matched} piksel qalıb, {removed} piksel çıxarılıb.", "Осталось пикселей: {matched}; исключено: {removed}."],
  "Keep {color} ({count} pixels)": ["{color} saxla ({count} piksel)", "Оставить {color} ({count} пикселей)"],
  "The canvas changed. Reopen this panel to refresh the colors.": ["Kətan dəyişib. Rəngləri yeniləmək üçün paneli yenidən aç.", "Холст изменился. Откройте панель ещё раз, чтобы обновить цвета."],
  "Showing the most frequent colors. Use a smaller selection to see the others.": ["Ən çox işlənən rənglər görünür. Qalan rənglər üçün daha kiçik sahə seç.", "Показаны самые частые цвета. Уменьшите выделение, чтобы увидеть остальные."],
  "Show changed pixels": ["Dəyişən pikselləri göstər", "Показать изменившиеся пиксели"],
  "Loading change map…": ["Dəyişiklik xəritəsi yüklənir…", "Загрузка карты изменений…"],
  "The change map is unavailable. Use the before and after previews.": ["Dəyişiklik xəritəsi açılmadı. Əvvəl və sonrakı görünüşü müqayisə et.", "Карта изменений недоступна. Сравните предпросмотры до и после."],
  "{added} added, {removed} removed, {modified} changed": ["{added} əlavə, {removed} silinən, {modified} dəyişən", "{added} добавлено, {removed} удалено, {modified} изменено"],
  "Pixel change map: {counts}": ["Piksel dəyişiklik xəritəsi: {counts}", "Карта изменений пикселей: {counts}"],
  "Added": ["Əlavə", "Добавлено"],
  "Removed": ["Silinən", "Удалено"],
  "Changed": ["Dəyişən", "Изменено"],
  "Add to selection": ["Seçimə əlavə et", "Добавить к выделению"],
  "Subtract from selection": ["Seçimdən çıxar", "Вычесть из выделения"],
  "Add rectangle to selection": ["Seçimə düzbucaqlı sahə əlavə et", "Добавить прямоугольник к выделению"],
  "Remove rectangle from selection": ["Seçimdən düzbucaqlı sahəni çıxar", "Вычесть прямоугольник из выделения"],
  "Trim selection on canvas": ["Kətanda seçimi daralt", "Уточнить выделение на холсте"],
  "A selection is ready. Add a missed area or remove pixels that belong to a different part.": ["Seçim hazırdır. Buraxılan sahəni əlavə et və ya başqa hissəyə aid pikselləri seçimdən çıxar.", "Выделение готово. Добавьте пропущенный участок или уберите пиксели, относящиеся к другой детали."],
  "Drag over the area to include it in the selection.": ["Seçimə əlavə etmək istədiyin sahəni çək.", "Протяните рамку над участком, чтобы добавить его к выделению."],
  "Drag across the unwanted area to remove it from the selection, not the image.": ["Artıq sahənin üstündən çək. Piksellər rəsmdən yox, yalnız seçimdən çıxır.", "Протяните рамку по лишнему участку. Пиксели исчезнут только из выделения, не из изображения."],
  "Separate and reshape": ["Ayır və formasını dəyiş", "Отделить и изменить форму"],
  "Expand the selection equally on both sides. Saving puts the edited part on a new layer in a copy; the original stays unchanged.": ["Seçimi hər iki tərəfdən bərabər genişləndir. Redaktə olunan hissə nüsxədə yeni qata düşür; orijinal dəyişmir.", "Расширьте выделение одинаково с обеих сторон. Изменённая часть сохранится на новом слое копии; оригинал не изменится."],
  "Click the selected part to place the seam, or enter its coordinate. The other seam mirrors it.": ["Xətti qoymaq üçün seçilmiş hissəyə kliklə və ya koordinatı yaz. İkinci xətt onun güzgü qarşılığıdır.", "Щёлкните по выделенной части или введите координату линии. Вторая линия будет зеркальной."],
  "The reshape would overlap artwork outside the selected component": ["Dəyişdirilən hissə seçimdən kənardakı rəsmin üstünə düşərdi.", "Изменённая часть наложилась бы на рисунок за пределами выделения."],
  "Preview the extraction and centered resize before saving": ["Saxlamazdan əvvəl ayırmaya və genişlənməyə bax.", "Перед сохранением проверьте отделение и расширение."],
  "The component, name or resize changed; preview again": ["Hissə, qat adı və ya ölçü dəyişib; yenidən önizlə.", "Часть, имя слоя или размер изменились; обновите предпросмотр."],
  "Selected part before reshape": ["Seçilən hissə dəyişiklikdən əvvəl", "Выбранная часть до изменения формы"],
  "{protected} protected pixels remain unchanged.": ["Qorunan {protected} piksel dəyişməyib.", "{protected} защищённых пикселей не изменились."],
  "Separate component": ["Hissəni ayrıca qata ayır", "Отделить деталь на слой"],
  "Proposed separate layers": ["Ayrılacaq qatların önizləməsi", "Предпросмотр отдельных слоёв"],
  "Remaining source pixels: {count}": ["Qalan mənbə pikselləri: {count}", "Оставшиеся пиксели источника: {count}"],
  "{count} pixels": ["{count} piksel", "{count} пикселей"],
  "Part {number} name": ["Hissə {number} adı", "Имя детали {number}"],
  "Area {number}": ["Sahə {number}", "Область {number}"],
  "Remove area {number}": ["Sahə {number} sil", "Удалить область {number}"],
  "Add reviewed area": ["Yoxlanılmış sahəni əlavə et", "Добавить проверенную область"],
  "Review an area above before adding it.": ["Əlavə etməzdən əvvəl yuxarıda sahəyə bax.", "Сначала проверьте область выше."],
  "This area already belongs to a part.": ["Bu sahə artıq bir hissəyə aiddir.", "Эта область уже относится к детали."],
  "Remove part": ["Hissəni sil", "Удалить деталь"],
  "Add another part": ["Başqa hissə əlavə et", "Добавить ещё одну деталь"],
  "Preview separated parts": ["Ayrılan hissələrə bax", "Предпросмотр отделённых деталей"],
  "Find areas first.": ["Əvvəl sahələri tap.", "Сначала найдите области."],
  "Name each part and add at least one reviewed area.": ["Hər hissəyə ad ver və ən azı bir yoxlanmış sahə əlavə et.", "Назовите каждую деталь и добавьте хотя бы одну проверенную область."],
  "{count} parts ready. Unassigned pixels remain in the original layer of the copy.": ["{count} hissə hazırdır. Təyin edilməyən piksellər nüsxənin əvvəlki qatında qalır.", "Готово деталей: {count}. Нераспределённые пиксели остаются в исходном слое копии."],
  "Save multipart editable copy": ["Çoxqatlı redaktə olunan nüsxəni saxla", "Сохранить редактируемую многослойную копию"],
  "Separate captured selections": ["Saxlanmış seçimləri ayrı qatlara böl", "Разделить сохранённые выделения"],
  "Captured selection mask": ["Saxlanmış seçim maskası", "Маска сохранённого выделения"],
  "Replace with current selection": ["Cari seçimlə əvəz et", "Заменить текущим выделением"],
  "Replace captured part: {name}": ["Saxlanmış hissəni əvəz et: {name}", "Заменить сохранённую деталь: {name}"],
  "{name}: {count} captured pixels replaced. No artwork changed.": ["{name}: {count} pikseli olan seçim əvəz olundu. Rəsm dəyişməyib.", "{name}: сохранено новое выделение из {count} пикселей. Рисунок не изменён."],
  "Capture current canvas selection": ["Cari kətan seçimini saxla", "Сохранить текущее выделение холста"],
  "Part names must be unique": ["Hissə adları fərqli olmalıdır", "Имена деталей должны быть уникальными"],
  "The source artwork changed. Clear captured parts and start again.": ["Mənbə rəsmi dəyişib. Saxlanmış hissələri təmizlə və yenidən başla.", "Исходный рисунок изменился. Очистите сохранённые детали и начните снова."],
  "{count} pixels captured. No artwork changed.": ["{count} piksel saxlanıldı. Rəsm dəyişməyib.", "Сохранено {count} пикселей. Рисунок не изменён."],
  "Clear captured parts": ["Saxlanmış hissələri təmizlə", "Очистить сохранённые детали"],
  "Select next part on canvas": ["Kətanda növbəti hissəni seç", "Выбрать следующую деталь на холсте"],
  "Select a part on the canvas, capture its mask and give it a name. Repeat for 2–6 parts, then preview and save one copy. Captures stay in this browser session; changing source artwork requires a new draft.": ["Kətanda hissəni seç, maskasını saxla və ad ver. 2–6 hissə üçün təkrarla, önizlə və bir nüsxə saxla. Seçimlər bu brauzer sessiyasında qalır; rəsmi dəyişəndə yeni qaralama lazımdır.", "Выберите деталь на холсте, сохраните маску и имя. Повторите для 2–6 деталей, проверьте и сохраните одну копию. Маски живут в сеансе браузера; изменение рисунка требует нового черновика."],
  "Separate several reviewed parts": ["Bir neçə yoxlanmış hissəni ayır", "Отделить несколько проверенных деталей"],
  "Choose an area above, then add it to a named part. Review each part and save once. Unassigned pixels stay in the remaining layer.": ["Yuxarıda sahəni seç, sonra adlı hissəyə əlavə et. Hissələrə bax və bir dəfə saxla. Təyin edilməyən piksellər qalan qatda saxlanır.", "Выберите область выше и добавьте в именованную деталь. Проверьте все детали и сохраните один раз. Нераспределённые пиксели останутся в остаточном слое."],
  "Preview separation": ["Ayırmaya əvvəlcədən bax", "Предпросмотр отделения"],
  "Original at 1×": ["Orijinal · 1×", "Оригинал · 1×"],
  "Selected part only": ["Yalnız seçilmiş hissə", "Только выбранная деталь"],
  "Remaining image": ["Şəklin qalan hissəsi", "Оставшаяся часть изображения"],
  "{selected} pixels to separate; {protected} protected pixels remain in place.": ["{selected} piksel ayrılacaq; {protected} qorunan piksel yerində qalır.", "Будет отделено {selected} пикселей; {protected} защищённых останутся на месте."],
  "Save separated editable copy": ["Ayrılmış redaktə olunan surəti saxla", "Сохранить редактируемую копию со слоем"],
  "Move the selected visible pixels to a named layer in a copy. The combined image and the original are unchanged. Check the separated part before saving.": ["Seçdiyin görünən pikselləri surətdə adlı qata köçür. Birləşmiş görüntü və orijinal dəyişmir. Saxlamazdan əvvəl ayrılan hissəyə bax.", "Перенесите видимые выделенные пиксели в именованный слой копии. Сведённое изображение и оригинал не изменятся. Проверьте деталь перед сохранением."],
  "Lighter: {lighter}; darker: {darker}; protected: {protected}.": ["Açılan: {lighter}; tündləşən: {darker}; qorunan: {protected}.", "Светлее: {lighter}; темнее: {darker}; защищено: {protected}."],
  "Saved areas are skipped by Detail contrast, Material tones and Material finish. This is not a global drawing lock.": ["Detalın kontrastı, Material tonları və Material işləməsi saxlanmış sahələrə toxunmur. Bu, bütün rəsm alətlərini kilidləmir.", "Контраст детали, тона и отделка материала пропускают сохранённые области. Это не общая блокировка рисования."],
  "Reshape needs a fully opaque normal-blend layer": ["Forma dəyişikliyi üçün tam opaq, normal qarışıqlı qat seç.", "Для изменения формы нужен непрозрачный слой с обычным смешиванием."],
  "Select a component on the canvas first": ["Əvvəl kətanda dəyişdirəcəyin hissəni seç.", "Сначала выделите компонент на холсте."],
  "The reshape would move a protected pixel": ["Bu dəyişiklik qorunan pikseli yerindən oynadardı.", "Это изменение сместило бы защищённый пиксель."],
  "The reshape would move pixels overlapping another layer": ["Köçürüləcək piksellər başqa qatla üst-üstə düşür.", "Перемещаемые пиксели пересекаются с другим слоем."],
  "The reshaped component would leave the canvas": ["Dəyişdirilən hissə kətandan kənara çıxardı.", "Изменённый компонент вышел бы за пределы холста."],
  "The reshape seam overlaps another layer": ["Təkrarlanacaq xətt başqa qatla üst-üstə düşür.", "Линия повтора пересекается с другим слоем."],
  "No component pixels are selected on this layer": ["Bu qatda hissəyə aid seçilmiş piksel yoxdur.", "На этом слое нет выделенных пикселей компонента."],
  "Place the seam on an occupied column or row before the trailing edge of the selected component": ["Xətti seçilən hissənin hərəkət edəcək kənarından əvvəl, görünən piksellər olan sətir və ya sütunda yerləşdir.", "Поместите линию в непустую строку или столбец перед подвижным краем выделения."],
  "The reshape would enter a protected area": ["Bu dəyişiklik qorunan sahəyə keçərdi.", "Это изменение затронуло бы защищённую область."],
  "The reshape would overlap another layer": ["Dəyişdirilən hissə başqa qatla üst-üstə düşərdi.", "Изменённый компонент наложился бы на другой слой."],
  "The reshape would overlap pixels outside the selected component": ["Dəyişdirilən hissə seçimdən kənardakı piksellərlə üst-üstə düşərdi.", "Изменённый компонент наложился бы на пиксели вне выделения."],
  "The component would not visibly change": ["Hissənin görünüşü dəyişməzdi.", "Внешний вид компонента не изменился бы."],
  "Preview the component reshape before saving": ["Saxlamazdan əvvəl forma dəyişikliyinə bax.", "Перед сохранением посмотрите предпросмотр новой формы."],
  "The component or selection changed; preview again": ["Hissə və ya seçim dəyişib; yenidən önizlə.", "Компонент или выделение изменились; откройте предпросмотр снова."],
  "Reshape component": ["Hissənin formasını dəyiş", "Изменить форму компонента"],
  "Select the component on the canvas first.": ["Əvvəl kətanda dəyişdirəcəyin hissəni seç.", "Сначала выделите компонент на холсте."],
  "Reshape axis": ["Dəyişiklik istiqaməti", "Ось изменения формы"],
  "Width · add columns": ["En · sütun əlavə et", "Ширина · добавить столбцы"],
  "Height · add rows": ["Hündürlük · sətir əlavə et", "Высота · добавить строки"],
  "Expansion anchor": ["Genişləndirmədə sabit hissə", "Неподвижная часть при расширении"],
  "Keep the leading edge fixed": ["Başlanğıc kənarı sabit saxla", "Сохранить начальный край"],
  "Keep the center fixed": ["Mərkəzi sabit saxla", "Сохранить центр"],
  "Pixels to insert per side": ["Hər tərəfə əlavə ediləcək piksel sayı", "Число пикселей для добавления с каждой стороны"],
  "The middle stays fixed. Choose the first seam; the other seam mirrors it. The amount applies to each side.": ["Orta hissə yerində qalır. İlk xətti seç, ikinci xətt onun güzgü qarşılığıdır. Piksel sayı hər tərəf üçün ayrıca tətbiq olunur.", "Середина остаётся на месте. Выберите первую линию, вторая будет зеркальной. Число пикселей применяется к каждой стороне."],
  "The single center seam stays fixed; repeat it on both sides.": ["Tək mərkəz xətti yerində qalır; hər iki tərəfdə təkrarlanır.", "Один центральный шов остаётся на месте; он повторяется с обеих сторон."],
  "Single center seam: {first}.": ["Tək mərkəz xətti: {first}.", "Один центральный шов: {first}."],
  "Mirrored seams: {first} and {second}.": ["Güzgü xətləri: {first} və {second}.", "Зеркальные линии: {first} и {second}."],
  "Choose where to repeat a row or column inside the selected component. Coordinates start at 0. Click the image or enter a coordinate.": ["Seçilmiş hissədə təkrarlanacaq sətri və ya sütunu seç. Koordinatlar 0-dan başlayır. Şəklə kliklə və ya koordinatı yaz.", "Выберите строку или столбец для повтора внутри выделенного компонента. Координаты начинаются с 0. Щёлкните по изображению или введите координату."],
  "Place the first seam on the leading half so both mirrored seams cross the selected component": ["İlk xətti seçimin başlanğıc yarısına yerləşdir ki, hər iki güzgü xətti seçilmiş hissədən keçsin.", "Поместите первую линию в начальную половину, чтобы обе зеркальные линии проходили через выбранный компонент."],
  "The centered reshape seams cannot span an empty band": ["Mərkəzə görə düzəliş xətləri bütöv boş zolağı əhatə edə bilməz.", "Линии расширения от центра не могут охватывать полностью пустую полосу."],
  "Seam coordinate": ["Təkrarlanacaq xəttin koordinatı", "Координата повторяемой линии"],
  "Pixels to insert": ["Əlavə ediləcək piksel sayı", "Число добавляемых пикселей"],
  "Source image with the current selection and seam": ["Cari seçim və təkrarlanacaq xətt göstərilən mənbə şəkli", "Исходное изображение с выделением и линией повтора"],
  "The left side is fixed. Pixels to the right move out.": ["Sol tərəf sabit qalır. Xəttin sağındakı piksellər sağa keçir.", "Левая сторона остаётся на месте. Пиксели правее линии смещаются вправо."],
  "The top side is fixed. Pixels below move down.": ["Üst tərəf sabit qalır. Xəttin altındakı piksellər aşağı keçir.", "Верхняя сторона остаётся на месте. Пиксели ниже линии смещаются вниз."],
  "Preview reshape": ["Forma dəyişikliyinə bax", "Предпросмотр новой формы"],
  "Before reshape": ["Forma dəyişməzdən əvvəl", "До изменения формы"],
  "After reshape": ["Forma dəyişdikdən sonra", "После изменения формы"],
  "Component: {w1}×{h1} → {w2}×{h2} px. Added: {added}; moved: {moved}.": ["Hissə: {w1}×{h1} → {w2}×{h2} px. Əlavə: {added}; köçürülən: {moved}.", "Компонент: {w1}×{h1} → {w2}×{h2} пкс. Добавлено: {added}; перемещено: {moved}."],
  "The seam guide is unavailable. You can enter the coordinate manually.": ["Xətt göstəricisi açılmadı. Koordinatı əl ilə yaza bilərsən.", "Направляющая недоступна. Координату можно ввести вручную."],
  "Repeat one row or column inside the selected component. The seam starts at 0. Choose it in the image or enter its coordinate.": ["Seçilmiş hissənin daxilində bir sətir və ya sütunu təkrarla. Koordinat 0-dan başlayır. Xətti şəkildə seç və ya koordinatı yaz.", "Повторите одну строку или столбец внутри выделения. Отсчёт начинается с 0. Выберите линию на изображении или введите координату."],
  "The preview blocks collisions and protected areas. Saving creates a copy; the source remains unchanged.": ["Önizləmə toqquşmaya və qorunan sahəyə müdaxiləyə icazə vermir. Saxlama yeni nüsxə yaradır; mənbə dəyişmir.", "Предпросмотр блокирует пересечения и изменения защищённых областей. Сохраняется копия; исходник не меняется."],
  "Reference Studio": ["Referans studiyası", "Студия референсов"],
  "Current sprite: {name}": ["Cari sprait: {name}", "Текущий спрайт: {name}"],
  "No sprite open.": ["Heç bir sprait açıq deyil.", "Нет открытого спрайта."],
  "Prepare a reference": ["Referansı hazırla", "Подготовить референс"],
  "Preview a PNG or JPEG and save an editable sprite.": ["PNG və ya JPEG-ə önizləmədə bax və redaktə olunan sprait kimi saxla.", "Просмотрите PNG или JPEG и сохраните редактируемый спрайт."],
  "Choose pixels on the canvas": ["Kətandakı pikselləri seç", "Выбрать пиксели на холсте"],
  "A selection is ready. You can select a different area.": ["Seçim hazırdır. Başqa sahə də seçə bilərsən.", "Выделение готово. Можно выбрать другую область."],
  "Return to the canvas and drag over the area. Reopen Reference Studio when you are ready.": ["Kətana qayıt və sahəni sürükləyərək seç. Hazır olanda Referans studiyasını yenidən aç.", "Вернитесь на холст и выделите область. Затем снова откройте студию референсов."],
  "Select on canvas": ["Kətanda seç", "Выбрать на холсте"],
  "Keep parts unchanged": ["Hissələri dəyişmədən saxla", "Сохранить части без изменений"],
  "Saved protection stays with the sprite.": ["Saxlanmış qoruma spraitlə birlikdə qalır.", "Сохранённая защита остаётся со спрайтом."],
  "Select the part to protect and save it by name. Then select the part you want to edit.": ["Qorunacaq hissəni seç və adla saxla. Sonra düzəldəcəyin hissəni seç.", "Выделите защищаемую часть и сохраните её с названием. Затем выделите область для правки."],
  "Review the edit at 1×": ["Düzəlişə 1× ölçüdə bax", "Проверить правку в масштабе 1×"],
  "Preview the result first and save an editable copy if you like it.": ["Əvvəl nəticəyə bax; bəyənsən, redaktə olunan nüsxə saxla.", "Сначала просмотрите результат. Если он подходит, сохраните редактируемую копию."],
  "Download editable project": ["Redaktə olunan layihəni endir", "Скачать редактируемый проект"],
  "Save or export": ["Saxla və ya ixrac et", "Сохранить или экспортировать"],
  "Keep the editable project or export the current sprite as PNG.": ["Redaktə olunan layihəni saxla və ya cari spraiti PNG kimi ixrac et.", "Сохраните редактируемый проект или экспортируйте текущий спрайт в PNG."],
  "Choose an unlocked static raster layer to use material tools.": ["Material alətləri üçün kilidsiz statik rastr qatı seç.", "Для инструментов материалов выберите незаблокированный статичный растровый слой."],
  "Drag over the area to select it. Reopen Reference Studio afterward.": ["Sahəni sürükləyərək seç. Sonra Referans studiyasını yenidən aç.", "Выделите область перетаскиванием и снова откройте студию референсов."],
  "Colors in selection": ["Seçimdəki rənglər", "Цвета выделения"],
  "Choose a source tone": ["Cari tonu seç", "Выберите исходный тон"],
  "Use color {color}, {pixels} available pixels": ["{color} rəngini seç, {pixels} uyğun piksel", "Выбрать цвет {color}, доступно {pixels} пикселей"],
  "{color}: {pixels} available; {protected} protected.": ["{color}: {pixels} uyğun, {protected} qorunan piksel.", "{color}: доступно {pixels}; защищено {protected}."],
  "No selectable colors in this area.": ["Bu sahədə seçilə bilən rəng yoxdur.", "В этой области нет доступных цветов."],
  "{shown} colors shown; {omitted} more. You can still enter a color manually.": ["{shown} rəng göstərilir; daha {omitted} rəng var. Rəngi əllə də yaza bilərsən.", "Показано цветов: {shown}; ещё {omitted}. Цвет можно ввести вручную."],
  "{shown} available colors. Pick one for the active tone.": ["{shown} uyğun rəng var. Aktiv ton üçün birini seç.", "Доступно цветов: {shown}. Выберите цвет для активного тона."],
  "Refresh source colors": ["Cari rəngləri yenilə", "Обновить исходные цвета"],
  "Material tones": ["Material tonları", "Тона материала"],
  "New tones from": ["Yeni tonların mənbəyi", "Источник новых тонов"],
  "Manual recipe": ["Əl ilə qurulan resept", "Ручной рецепт"],
  "Project material": ["Layihə materialı", "Материал проекта"],
  "Profile material": ["Profildəki material", "Материал профиля"],
  "Choose a project material": ["Layihə materialını seç", "Выберите материал проекта"],
  "Pick the three current tones yourself. From the project ramp, this tool uses tones 1, 3 and 4.": ["Üç cari tonu özün seç. Alət layihə profilindən 1-ci, 3-cü və 4-cü tonları götürür.", "Укажите три исходных тона. Из палитры материала проекта берутся тона 1, 3 и 4."],
  "Project material ramps": ["Layihənin material tonları", "Палитры материалов проекта"],
  "No project ramps are saved. Open Palette options → Project material ramps to create one.": ["Profildə hələ material tonları yoxdur. Əlavə etmək üçün Palitra seçimləri → Layihənin material tonları bölməsini aç.", "В профиле пока нет палитр материала. Откройте «Параметры палитры → Палитры материалов проекта», чтобы добавить её."],
  "Material tones can use a saved ramp. Pixel effects can use a 1–4 px project contour. Both are opt-in.": ["Material tonları saxlanmış rəng pillələrini, Piksel effektləri isə 1–4 px layihə konturunu götürə bilir. Hər ikisini ayrıca seçirsən.", "Тона материала могут брать сохранённую палитру, а пиксельные эффекты — контур проекта 1–4 px. Оба режима включаются вручную."],
  "Save four colors from darkest to lightest. This changes the profile, not existing artwork.": ["Ən tünddən ən açığa dörd rəng saxla. Yalnız profil dəyişir, mövcud rəsmlər yox.", "Сохраните четыре цвета от тёмного к светлому. Изменится профиль, а не готовые рисунки."],
  "With a locked palette, include every tone you use: tones 1, 3 and 4 in three-tone mode, or all four in four-tone mode.": ["Palitra kilidlidirsə, istifadə etdiyin bütün tonlar palitrada olmalıdır: üç ton rejimində 1-ci, 3-cü və 4-cü tonlar, dörd ton rejimində isə dördü də.", "В заблокированной палитре должны быть все используемые тона: 1, 3 и 4 в трёхтоновом режиме или все четыре в четырёхтоновом."],
  "Darkest": ["Ən tünd", "Самый тёмный"],
  "Lower midtone": ["Tünd orta ton", "Тёмный полутон"],
  "Upper midtone": ["Açıq orta ton", "Светлый полутон"],
  "Lightest": ["Ən açıq", "Самый светлый"],
  "Save material to profile": ["Materialı profildə saxla", "Сохранить материал в профиль"],
  "Remove profile override": ["Dəyişikliyi profildən sil", "Удалить настройку из профиля"],
  "Load defaults": ["Standart tonları gətir", "Загрузить стандартные тона"],
  "Saved in this profile.": ["Bu profildə saxlanılıb.", "Сохранено в этом профиле."],
  "Default colors. Save to use them as a profile override.": ["Standart rənglərdir. Bu profildə istifadə etmək üçün saxla.", "Стандартные цвета. Сохраните, чтобы использовать их в этом профиле."],
  "Defaults loaded, not saved yet.": ["Standart rənglər gətirildi, hələ saxlanmayıb.", "Стандартные тона загружены, но не сохранены."],
  "Loading project materials…": ["Layihə materialları yüklənir…", "Загрузка материалов проекта…"],
  "Each tone must be lighter than the previous one.": ["Hər ton əvvəlkindən açıq olmalıdır.", "Каждый тон должен быть светлее предыдущего."],
  "Tone recipe name": ["Ton reseptinin adı", "Название рецепта тонов"],
  "Wood tones": ["Taxta tonları", "Тона дерева"],
  "Tone": ["Ton", "Тон"],
  "Some color boundaries disappear.": ["Bəzi rəng sərhədləri itir.", "Некоторые цветовые границы исчезают."],
  "{count} neighboring pixel edges become the same color. Review the before and after images before saving.": ["{count} qonşu piksel sərhədində rənglər eyniləşir. Saxlamazdan əvvəl ilkin və son şəkli müqayisə et.", "На {count} границах между соседними пикселями цвета совпадут. Перед сохранением сравните изображения до и после."],
  "Example edge: ({a}) to ({b}).": ["Nümunə sərhəd: ({a}) → ({b}).", "Пример границы: ({a}) → ({b})."],
  "Low midtone": ["Tünd orta ton", "Нижний средний тон"],
  "Current low midtone color": ["Cari tünd orta ton", "Текущий нижний средний тон"],
  "Map all four project tones": ["Layihənin dörd tonunu da uyğunlaşdır", "Сопоставить все четыре тона проекта"],
  "Pick four distinct current colors from darkest to lightest. Each maps to its matching project tone. Recipe download is available in three-tone mode only.": ["Ən tünddən ən açığa doğru dörd fərqli cari rəng seç. Hər biri layihədə uyğun tona çevrilir. Resepti yalnız üç ton rejimində endirmək olur.", "Выберите четыре разных текущих цвета от тёмного к светлому. Каждый сопоставляется с соответствующим тоном проекта. Рецепт можно скачать только в режиме трёх тонов."],
  "Pixels changed by project tone (1–4): {counts}. Protected pixels skipped: {protected}.": ["Layihə tonuna görə dəyişən piksellər (1–4): {counts}. Qorunan piksellər dəyişmədi: {protected}.", "Изменено пикселей по тонам проекта (1–4): {counts}. Защищённые пиксели пропущены: {protected}."],
  "Midtone": ["Orta ton", "Средний тон"],
  "Highlight": ["İşıqlı ton", "Светлый тон"],
  "Current shadow color": ["Cari kölgə rəngi", "Текущий цвет тени"],
  "Current midtone color": ["Cari orta ton", "Текущий средний тон"],
  "Current highlight color": ["Cari işıqlı ton", "Текущий светлый тон"],
  "New shadow color": ["Yeni kölgə rəngi", "Новый цвет тени"],
  "New midtone color": ["Yeni orta ton", "Новый средний тон"],
  "New highlight color": ["Yeni işıqlı ton", "Новый светлый тон"],
  "Load tone recipe JSON": ["Ton reseptini yüklə (JSON)", "Загрузить рецепт тонов (JSON)"],
  "Compare material tones": ["Material tonlarını müqayisə et", "Сравнить тона материала"],
  "Material before": ["Material: əvvəl", "Материал до"],
  "Material after": ["Material: sonra", "Материал после"],
  "Changed by tone: {shadow} / {mid} / {light}. Protected pixels skipped: {protected}.": ["Kölgə / orta / işıq dəyişiklikləri: {shadow} / {mid} / {light}. Toxunulmayan qorunan piksellər: {protected}.", "Изменено в тени / среднем / светлом тоне: {shadow} / {mid} / {light}. Защищённых пропущено: {protected}."],
  "Save tones as editable copy": ["Tonları redaktə olunan surət kimi saxla", "Сохранить тона в редактируемую копию"],
  "Download tone recipe JSON": ["Ton reseptini endir (JSON)", "Скачать рецепт тонов (JSON)"],
  "Invalid tone recipe JSON": ["Ton reseptinin JSON faylı düzgün deyil.", "Неверный JSON-файл рецепта тонов."],
  "Recipe colors are not in the locked palette.": ["Reseptin rəngləri kilidli palitrada yoxdur.", "Цветов рецепта нет в закреплённой палитре."],
  "Recipe loaded. Set the three current colors for this asset.": ["Resept yükləndi. Bu obyektin üç cari rəngini seç.", "Рецепт загружен. Укажите три текущих цвета этого ассета."],
  "Map shadow, midtone and highlight together in the selected area. Saved protections are skipped. The recipe carries colors, not the canvas selection.": ["Seçimdə kölgə, orta və işıqlı tonu birlikdə dəyiş. Qorunan sahələr toxunulmaz qalır. Resept yalnız rəngləri saxlayır, kətandakı seçimi yox.", "Замените тень, средний и светлый тон вместе. Защищённые области пропускаются. Рецепт хранит цвета, а не выделение."],
  "Protected areas": ["Qorunan sahələr", "Защищённые области"],
  "Protected area name": ["Qorunan sahənin adı", "Название защищённой области"],
  "For example: Roof": ["Məsələn: Dam", "Например: крыша"],
  "Save selection as protected": ["Seçimi qorunan sahə kimi saxla", "Сохранить выделение как защищённую область"],
  "Remove selected protection": ["Seçilən qorumanı sil", "Снять выбранную защиту"],
  "Protected area preview": ["Qorunan sahəyə baxış", "Предпросмотр защищённой области"],
  "All protected areas": ["Bütün qorunan sahələr", "Все защищённые области"],
  "Saved protected areas": ["Saxlanmış qorunan sahələr", "Сохранённые защищённые области"],
  "The current sprite changed. Reopen Protected areas.": ["Cari sprit dəyişdi. Qorunan sahələri yenidən aç.", "Текущий спрайт изменился. Откройте защищённые области заново."],
  "Saved areas: {count}": ["Saxlanmış sahələr: {count}", "Сохранённые области: {count}"],
  "No protected areas saved yet.": ["Hələ qorunan sahə saxlanmayıb.", "Защищённых областей пока нет."],
  "Protected area saved.": ["Qorunan sahə saxlandı.", "Защищённая область сохранена."],
  "Select another area on canvas": ["Kətanda başqa sahəni seç", "Выбрать другую область на холсте"],
  "Saved protection stays in place. You can select another area and continue editing.": ["Saxlanmış qoruma yerində qalır. Başqa sahəni seçib redaktəni davam etdirə bilərsən.", "Сохранённая защита остаётся. Можно выбрать другую область и продолжить правку."],
  "Protection removed. Artwork unchanged.": ["Qoruma silindi. Rəsm dəyişmədi.", "Защита снята. Изображение не изменилось."],
  "Draw a canvas selection first to save a new area.": ["Yeni sahə saxlamaq üçün əvvəlcə onu kətanda seç.", "Чтобы сохранить новую область, сначала выделите её на холсте."],
  "Save an area once. Detail contrast skips it on later edits. Other tools are not locked.": ["Sahəni bir dəfə saxla. Detalın kontrastı sonrakı düzəlişlərdə bu sahəyə toxunmur. Digər alətlər kilidlənmir.", "Сохраните область один раз. Инструмент контраста будет пропускать её при следующих правках. Другие инструменты не блокируются."],
  "Protected pixels skipped: {count}.": ["Qorunduğu üçün toxunulmayan piksel: {count}.", "Пропущено защищённых пикселей: {count}."],
  "Expand reviewed selection": ["Yoxlanmış seçimi genişləndir", "Расширить проверенное выделение"],
  "Use checked colors to add touching visible pixels. Teal is selected; gold is new. No artwork changes.": ["Yoxlanmış rənglərdə bitişik görünən pikselləri əlavə et. Firuzəyi əvvəlki seçimdir, qızılı yeni piksellərdir. Rəsm dəyişmir.", "Добавьте соседние видимые пиксели проверенных цветов. Бирюзовый — текущее выделение, золотой — новые пиксели. Изображение не меняется."],
  "Selection expansion preview": ["Seçimin genişlənməsinə baxış", "Предпросмотр расширения выделения"],
  "Reviewed colors": ["Yoxlanmış rənglər", "Проверенные цвета"],
  "Maximum pixels to add": ["Əlavə ediləcək piksel həddi", "Максимум добавляемых пикселей"],
  "Preview expansion": ["Genişlənməyə bax", "Посмотреть расширение"],
  "Apply selection expansion": ["Genişlənməni tətbiq et", "Применить расширение"],
  "Enter 1–16 reviewed colors as six-digit hex codes.": ["Altırəqəmli hex kodu ilə 1–16 yoxlanmış rəng daxil et.", "Введите 1–16 проверенных цветов шестизначными HEX-кодами."],
  "Over the limit. Nothing will be selected.": ["Hədd keçilib. Seçimə heç nə əlavə edilməyəcək.", "Превышен лимит. К выделению ничего не добавится."],
  "{before} selected; {added} to add.": ["{before} seçilib; {added} əlavə olunacaq.", "Выделено: {before}; добавится: {added}."],
  "Expansion needs a fully opaque normal-blend layer": ["Genişlənmə üçün tam opaq, normal qarışıqlı qat seç.", "Для расширения нужен непрозрачный слой с обычным смешиванием."],
  "Select a starting area first": ["Əvvəlcə başlanğıc sahəni seç.", "Сначала выделите начальную область."],
  "Preview the selection expansion before applying": ["Tətbiqdən əvvəl genişlənməyə bax.", "Посмотрите расширение перед применением."],
  "The selection expansion changed; preview again": ["Genişlənmə dəyişib; yenidən bax.", "Расширение изменилось; проверьте его снова."],
  "Too many pixels to add; refine the selection or reviewed colors": ["Əlavə ediləcək piksel çoxdur; seçimi və ya rəngləri daralt.", "Слишком много пикселей; уточните выделение или список цветов."],
  "No matching pixels to add": ["Əlavə etmək üçün uyğun piksel yoxdur.", "Нет подходящих пикселей для добавления."],
  "Detail contrast": ["Detalın kontrastı", "Контраст детали"],
  "Select a small detail area first": ["Əvvəlcə kiçik detalı seç.", "Сначала выделите небольшую деталь."],
  "Check one swatch inside the selection at actual size. The contrast count is a guide, not a quality score. Save only if the detail reads better.": ["Seçilmiş rəngi 1× ölçüdə yoxla. Kontrast sayı yalnız göstəricidir. Detal daha aydın görünürsə, saxla.", "Проверьте цвет в масштабе 1×. Число границ — ориентир, а не оценка качества. Сохраните, если деталь стала читаемее."],
  "Low contrast threshold": ["Zəif kontrast həddi", "Порог слабого контраста"],
  "Compare detail": ["Detalın əvvəl və sonrasına bax", "Сравнить деталь"],
  "Before detail edit": ["Əvvəl", "До правки"],
  "After detail edit": ["Sonra", "После правки"],
  "Enlarged view": ["Böyüdülmüş görünüş", "Увеличенный вид"],
  "Low-contrast edges: {before} → {after}. Weaker edges: {worse}.": ["Zəif kontrastlı kənarlar: {before} → {after}. Zəifləyən kənarlar: {worse}.", "Слабоконтрастные границы: {before} → {after}. Ослабленные: {worse}."],
  "No opaque detail boundary to measure.": ["Ölçülə bilən opaq detal sərhədi yoxdur.", "Нет непрозрачной границы детали для измерения."],
  "No visible pixels of that color in the selected detail": ["Seçilən detalda bu rəngdə görünən piksel yoxdur.", "В выделенной детали нет видимых пикселей этого цвета."],
  "{material} (from generator)": ["{material} (generatordan)", "Материал: {material} (из генератора)"],
  "Suggestions to check": ["Yoxlanmalı təkliflər", "Предложения для проверки"],
  "Optional vision review": ["Görüntü modeli ilə yoxlama (istəyə bağlı)", "Проверка моделью зрения (необязательно)"],
  "Numbered vision packet": ["Nömrələnmiş görüntü paketi", "Нумерованный пакет для модели"],
  "Model suggestions overlay": ["Modelin təklif etdiyi bölgələr", "Области, предложенные моделью"],
  "Instructions to give a vision model": ["Görüntü modelinə veriləcək təlimat", "Инструкция для модели зрения"],
  "Paste model response (JSON)": ["Model cavabını yerləşdir (JSON)", "Вставьте ответ модели (JSON)"],
  "Download packet PNG": ["Paketi PNG kimi endir", "Скачать пакет в PNG"],
  "Create vision packet": ["Görüntü paketi yarat", "Создать пакет для модели"],
  "Identify the visible material in each highlighted region of the attached image. Tile 00 is the original. Use unknown for mixed or unclear areas.": ["Şəkildə vurğulanmış hər sahənin görünən materialını müəyyənləşdir. 00 orijinaldır. Qarışıq və ya aydın olmayan sahələr üçün unknown yaz.", "Определите видимый материал в каждой выделенной области изображения. Плитка 00 — оригинал. Для смешанных и неясных областей используйте unknown."],
  "Use only the numbered regions and allowed materials. Return only a JSON object in this format:": ["Yalnız nömrələnmiş sahələri və icazəli materialları istifadə et. Yalnız bu formatda JSON obyekti qaytar:", "Используйте только нумерованные области и допустимые материалы. Верните только объект JSON в этом формате:"],
  "Allowed materials: {names}": ["İcazəli materiallar: {names}", "Допустимые материалы: {names}"],
  "Region numbers: {numbers}": ["Sahə nömrələri: {numbers}", "Номера областей: {numbers}"],
  "Review model suggestions": ["Modelin təkliflərinə bax", "Проверить предложения модели"],
  "Paste a valid JSON response from the model": ["Modelin düzgün JSON cavabını yerləşdir.", "Вставьте корректный ответ модели в формате JSON."],
  "This response is for a different vision packet": ["Bu cavab başqa görüntü paketi üçündür.", "Этот ответ относится к другому пакету."],
  "{assigned} suggestions; {unknown} unknown. No artwork changed.": ["{assigned} təklif; {unknown} naməlum. Rəsm dəyişmədi.", "Предложений: {assigned}; неизвестных: {unknown}. Изображение не изменено."],
  "Create a numbered image for a vision model you choose. SpriteForge does not send anything. Paste its reply to preview suggestions, not to edit artwork.": ["Seçdiyin görüntü modeli üçün nömrələnmiş şəkil yarat. SpriteForge heç nə göndərmir. Cavabı yerləşdirmək rəsmə toxunmadan təkliflərə baxmağa imkan verir.", "Создайте нумерованное изображение для выбранной модели. SpriteForge ничего не отправляет. Вставьте ответ, чтобы посмотреть предложения без изменения изображения."],
  "Labels must use distinct numbers from this packet": ["Etiketlər bu paketdəki təkrarlanmayan nömrələri istifadə etməlidir.", "Используйте уникальные номера областей из этого пакета."],
  "The analysis packet changed; regenerate it": ["Görüntü paketi dəyişib, yenidən yarat.", "Пакет изменился; создайте его заново."],
  "Foliage": ["Yarpaq", "Листва"],
  "Roof tile": ["Dam kirəmiti", "Черепица"],
  "Paper": ["Kağız", "Бумага"],
  "Liquid": ["Maye", "Жидкость"],
  "Choose a valid PNG or JPEG reference": ["Düzgün PNG və ya JPEG seç.", "Выберите корректный PNG или JPEG."],
  "WebP is not supported by the local decoder yet; convert the reference to PNG first": ["Lokal dekoder hələ WebP dəstəkləmir. Əvvəl şəkli PNG-yə çevir.", "Локальный декодер пока не поддерживает WebP. Сначала переведите изображение в PNG."],
  "JPEG has no alpha channel; choose Remove solid edge color or use a transparent PNG": ["JPEG-də şəffaflıq yoxdur. Vahid kənar rəngini silməyi seç və ya şəffaf PNG istifadə et.", "У JPEG нет прозрачности. Удалите однотонный фон с краёв или используйте PNG с прозрачностью."],
  "Reference image dimensions must not exceed 2048 pixels per side": ["Referans şəklin hər tərəfi ən çox 2048 piksel ola bilər.", "Сторона изображения не должна превышать 2048 пикселей."],

  "Material examples": ["Material nümunələri", "Примеры материалов"],
  "Reviewed material": ["Yoxlanmış material", "Проверенный материал"],
  "Other / not a supported material": ["Başqa material / siyahıda yoxdur", "Другой материал / не из списка"],
  "Choose material": ["Material seç", "Выберите материал"],
  "{material} example, {count} px": ["{material} nümunəsi, {count} px", "Пример «{material}», {count} пикс."],
  "Forget example": ["Nümunəni sil", "Удалить пример"],
  "Confirmed examples in project: {count}": ["Layihədə təsdiqli nümunə: {count}", "Подтверждённых примеров в проекте: {count}"],
  "Save reviewed example": ["Yoxlanmış nümunəni saxla", "Сохранить проверенный пример"],
  "Save an example only if you have checked what material is inside the selected area. This does not change artwork.": ["Seçilmiş sahənin materialını yoxlamısansa nümunəni saxla. Rəsm dəyişmir.", "Сохраняйте пример после проверки материала в выделенной области. Рисунок не меняется."],
  "Select a material area to add an example. You can review or forget saved examples here.": ["Nümunə əlavə etmək üçün sahəni seç. Saxlanmış nümunəyə baxa və ya onu silə bilərsən.", "Для добавления примера выделите область. Здесь можно посмотреть и удалить сохранённые примеры."],
  "Compare with reviewed examples": ["Təsdiqli nümunələrlə müqayisə et", "Сравнить с проверенными примерами"],
  "{material} (resembles reviewed examples)": ["{material} (yoxlanmış nümunələrə oxşayır)", "{material} (похож на проверенные примеры)"],
  "Compared with: {names}": ["Müqayisə olunan nümunələr: {names}", "Сравнение с: {names}"],
  "Eligible examples: {count}": ["Uyğun nümunə: {count}", "Подходящих примеров: {count}"],
  "Select at least eight visible pixels for a material example": ["Material nümunəsi üçün görünən ən az səkkiz piksel seç.", "Для примера материала выделите хотя бы восемь видимых пикселей."],
  "Add to preview": ["Önizləməyə əlavə et", "Добавить к предпросмотру"],
  "Remove from preview": ["Önizləmədən çıxar", "Убрать из предпросмотра"],
  "Undo last draft": ["Son qaralama düzəlişini geri al", "Отменить последнюю черновую правку"],
  "Clear draft corrections": ["Qaralama düzəlişlərini sil", "Очистить черновые правки"],
  "Place correction vertices with keyboard": ["Düzəliş nöqtələrini klaviatura ilə qoy", "Поставить точки правки с клавиатуры"],
  "Correction X · px": ["Düzəliş X · px", "Правка X · пкс"],
  "Correction Y · px": ["Düzəliş Y · px", "Правка Y · пкс"],
  "Add correction vertex": ["Düzəliş nöqtəsi əlavə et", "Добавить точку правки"],
  "Remove last correction vertex": ["Son düzəliş nöqtəsini sil", "Удалить последнюю точку правки"],
  "Preview this correction": ["Bu düzəlişi önizlə", "Просмотреть эту правку"],
  "{count} of 8 draft corrections": ["8 qaralama düzəlişindən {count}-i", "Черновых правок: {count} из 8"],
  "Drag around the area on the highlighted image. The draft closes when you release.": ["İşarələnmiş şəkildə sahənin ətrafını cız. Buraxanda kontur bağlanır.", "Обведите область на подсвеченном изображении. Контур замкнётся после отпускания."],
  "Refine the preview without saving. Only confirming updates the canvas selection.": ["Saxlamadan önizləməni dəqiqləşdir. Kətandakı seçim yalnız təsdiqdən sonra yenilənir.", "Уточняйте предпросмотр без сохранения. Выделение на холсте меняется только после подтверждения."],
  "Trace an area with at least three non-collinear points.": ["Eyni düz xəttdə olmayan ən azı üç nöqtə ilə sahəni işarələ.", "Обведите область хотя бы тремя точками, не лежащими на одной прямой."],
  "Simplify this correction to at most 64 points.": ["Düzəlişi sadələşdir: ən çox 64 nöqtə ola bilər.", "Упростите правку: допустимо не более 64 точек."],
  "The draft removes every selected pixel. Undo the last draft or add pixels before confirming.": ["Qaralama bütün seçilmiş pikselləri çıxarır. Təsdiqdən əvvəl son düzəlişi geri al və ya piksel əlavə et.", "Черновик удаляет все выбранные пиксели. Перед подтверждением отмените последнюю правку или добавьте пиксели."],
  "This correction could not be applied. Undo the latest draft and trace a simpler area.": ["Düzəliş tətbiq olunmadı. Son qaralamanı geri al və daha sadə kontur çək.", "Правку не удалось применить. Отмените последний черновик и обведите область проще."],
  "Draft: {addedPixels} added · {removedPixels} removed · {blockedPixels} blocked.": ["Qaralama: {addedPixels} əlavə edilib · {removedPixels} çıxarılıb · {blockedPixels} bloklanıb.", "Черновик: добавлено {addedPixels} · удалено {removedPixels} · заблокировано {blockedPixels}."],
  "Finish or clear the unfinished correction before confirming.": ["Təsdiqdən əvvəl yarımçıq düzəlişi bitir və ya sil.", "Перед подтверждением завершите или очистите незаконченные правки."],
  "Guidance mode": ["İstiqamətləndirmə rejimi", "Режим подсказки"],
  "Add exact colors in canvas selection": ["Kətan seçiminə dəqiq rənglər əlavə et", "Добавить точные цвета в выделении"],
  "Adds matching pixels only inside your manual selection. Protection still applies. Review before confirming.": ["Uyğun piksellər yalnız əl ilə seçdiyin sahədən əlavə olunur. Qoruma qüvvədə qalır. Təsdiqdən əvvəl önizlə.", "Подходящие пиксели добавляются только внутри ручного выделения. Защита сохраняется. Проверьте перед подтверждением."],
  "{count} of 8 colors selected. Preview before confirming.": ["8 rəngdən {count} rəng seçilib. Təsdiqdən əvvəl önizlə.", "Выбрано {count} из 8 цветов. Проверьте перед подтверждением."],
  "Only the 24 most common selectable colors are shown.": ["Seçilə bilən ən çox işlənən 24 rəng göstərilir.", "Показаны только 24 наиболее частых доступных цвета."],
  "Add another wanted mark": ["Başqa istənən nöqtə əlavə et", "Добавить нужную точку"],
  "Place one mark on each separate part, then preview. The tool follows pixels you mark; it does not recognize objects.": ["Hər ayrı hissəyə bir nöqtə qoy, sonra önizlə. Alət işarələdiyin pikselləri izləyir; obyektləri tanımır.", "Поставьте метку на каждой отдельной части, затем откройте предпросмотр. Инструмент следует по отмеченным пикселям, а не распознаёт объекты."],
  "Use at most five extra wanted marks.": ["Ən çox beş əlavə nöqtə qoya bilərsən.", "Можно добавить не более пяти меток."],
  "Extra wanted marks: {points}": ["Əlavə istənən nöqtələr: {points}", "Дополнительные нужные точки: {points}"],
  "Place the first wanted mark before adding another.": ["Əlavə etməzdən əvvəl ilk istənən nöqtəni qoy.", "Сначала поставьте первую нужную метку."],
  "Remove last wanted mark": ["Son əlavə nöqtəni sil", "Удалить последнюю дополнительную метку"],
  "Clear extra wanted marks": ["Əlavə nöqtələri sil", "Удалить все дополнительные метки"],
  "Two wanted marks found the same part. Remove a mark or choose a separate part.": ["İki nöqtə eyni hissəni tapdı. Birini sil və ya ayrı hissəni seç.", "Две метки нашли одну часть. Удалите метку или выберите отдельную часть."],
  "A traced boundary cannot be combined with several wanted marks. Use one wanted mark with the boundary, or remove the boundary.": ["Çəkilmiş sərhədlə bir neçə istənən nöqtəni birləşdirmək olmur. Sərhədlə bir nöqtə istifadə et, yaxud sərhədi sil.", "Нельзя объединить нарисованную границу с несколькими нужными метками. Оставьте одну метку с границей или удалите границу."],
  "Blocked pixels were left unchanged. Check the current selection, protected regions and guidance marks.": ["Bloklanmış piksellər dəyişmədi. Cari seçimi, qorunan sahələri və işarələri yoxla.", "Заблокированные пиксели не изменились. Проверьте текущее выделение, защищённые области и метки."],
  "Refine the highlighted selection with the 1 px brush.": ["İşarəli seçimi 1 piksellik fırça ilə dəqiqləşdir.", "Уточните подсвеченное выделение кистью в 1 пиксель."],
  "Use the 1 px brush, not polygon corrections, with multiple wanted marks.": ["Bir neçə nöqtə ilə kontur əvəzinə 1 piksellik fırçadan istifadə et.", "При нескольких метках используйте кисть в 1 пиксель, не контур."],
  "Paint correction pixels with keyboard": ["Düzəliş piksellərini klaviatura ilə çək", "Рисовать пиксели правки клавиатурой"],
  "Paint one correction pixel": ["Bir düzəliş pikseli çək", "Нарисовать один пиксель правки"],
  "Paint a 1 px stroke on the highlighted image. Only confirming updates the selection.": ["İşarəli şəkildə 1 piksellik iz çək. Seçim yalnız təsdiqdən sonra dəyişir.", "Проведите линию в 1 пиксель на подсвеченном изображении. Выделение меняется только после подтверждения."],
  "Use at most 64 points per brush stroke.": ["Bir fırça izi üçün ən çox 64 nöqtə istifadə et.", "Не более 64 точек на мазок."],
  "Wanted mark {number} ({x}, {y}).": ["İstənən nöqtə {number} ({x}, {y}).", "Нужная метка {number} ({x}, {y})."],
  "Mark wanted pixel": ["Saxlanacaq pikseli işarələ", "Отметить нужный пиксель"],
  "Mark unwanted neighbor": ["Kənarda qalacaq qonşunu işarələ", "Отметить ненужного соседа"],
  "Trace boundary": ["Sərhəd xətti çək", "Обвести границу"],
  "Pick a pixel you want to keep.": ["Saxlamaq istədiyin pikseli seç.", "Выберите пиксель, который нужно сохранить."],
  "Pick a pixel in the neighboring part you want to leave out.": ["Kənarda saxlamaq istədiyin qonşu hissədə piksel seç.", "Выберите пиксель соседней детали, которую нужно исключить."],
  "Click along the dividing line to add points. Extend it to the edge of the colored area or trace a closed loop. Then preview.": ["Ayırıcı xətt boyunca nöqtələr qoy. Xətti rəngli sahənin kənarına çatdır və ya qapalı kontur çək. Sonra önizlə.", "Ставьте точки вдоль разделительной линии. Доведите её до края цветной области или замкните контур. Затем откройте предпросмотр."],
  "Wanted: {target} · Unwanted: {exclude} · Boundary points: {count}": ["Saxlanacaq: {target} · Kənarda qalacaq: {exclude} · Sərhəd nöqtələri: {count}", "Нужный: {target} · Ненужный: {exclude} · Точек границы: {count}"],
  "Place guidance point": ["İşarə qoy", "Поставить точку подсказки"],
  "Remove last boundary point": ["Son sərhəd nöqtəsini sil", "Удалить последнюю точку границы"],
  "Clear unwanted mark and boundary": ["Qonşu işarəsini və sərhədi sil", "Очистить метку соседа и границу"],
  "The marked pixels and boundary points must be separate.": ["İşarələnmiş piksellər və sərhəd nöqtələri üst-üstə düşməməlidir.", "Отмеченные пиксели и точки границы не должны совпадать."],
  "Use at most 32 boundary points.": ["Ən çox 32 sərhəd nöqtəsi qoy.", "Используйте не более 32 точек границы."],
  "Mark the unwanted neighbor and add at least two boundary points to preview a line.": ["Xəttə önizləmədə baxmaq üçün qonşunu işarələ və ən azı iki sərhəd nöqtəsi qoy.", "Для предпросмотра линии отметьте ненужного соседа и добавьте минимум две точки границы."],
  "The part is still connected to the excluded pixel. Extend the boundary or use the lasso.": ["Hissə kənarda qalacaq piksellə hələ bitişikdir. Sərhədi uzat və ya sərbəst kontur seçimini yoxla.", "Деталь всё ещё соединена с исключённым пикселем. Продлите границу или воспользуйтесь лассо."],
  "The boundary is not usable. Keep it away from both marked pixels, then try again.": ["Sərhəd tətbiq edilə bilmir. Xətti hər iki işarədən kənarda çək və yenidən yoxla.", "Эту границу нельзя применить. Отведите линию от обеих меток и повторите."],
  "Mark a different visible pixel on the neighboring part.": ["Qonşu hissədə başqa görünən pikseli işarələ.", "Отметьте другой видимый пиксель соседней детали."],
  "Suggest a sprite part": ["Sprayt hissəsini təklif et", "Предложить деталь спрайта"],
  "Pick a pixel on the part, or enter its coordinates. Suggestions follow visible pixel boundaries, not object names.": ["Hissədə bir piksel seç və ya koordinatlarını yaz. Təklif obyekt adına yox, görünən piksel sərhədlərinə əsaslanır.", "Выберите пиксель детали или введите его координаты. Предложение основано на видимых границах пикселей, а не на названиях объектов."],
  "Current layer": ["Cari qat", "Текущий слой"],
  "Source sprite; click a pixel to set the seed": ["Mənbə spraytı: başlanğıc pikselinə kliklə", "Исходный спрайт: нажмите на начальный пиксель"],
  "Highlighted pixels": ["İşarələnmiş piksellər", "Подсвеченные пиксели"],
  "Suggested part overlay": ["Təklif edilən hissənin sərhədi", "Контур предложенной детали"],
  "Seed X · px": ["Başlanğıc X · px", "Начальный X · пкс"],
  "Seed Y · px": ["Başlanğıc Y · px", "Начальный Y · пкс"],
  "Preview suggested part": ["Təklif edilən hissəyə bax", "Просмотреть предложенную деталь"],
  "Switch to lasso": ["Sərbəst kontur seçiminə keç", "Перейти к лассо"],
  "Use and refine selection": ["Seçimi tətbiq et və dəqiqləşdir", "Применить и уточнить выделение"],
  "Confirming replaces the canvas selection only. Artwork and protection stay unchanged.": ["Təsdiq yalnız kətandakı seçimi əvəz edir. Rəsm və qorunan sahələr dəyişmir.", "Подтверждение заменяет только выделение на холсте. Рисунок и защита не меняются."],
  "Touching parts of similar colors can be grouped. Check the boundary or switch to lasso.": ["Oxşar rəngli, bitişik hissələr bir seçimə düşə bilər. Sərhədi yoxla və ya sərbəst kontura keç.", "Соприкасающиеся детали похожего цвета могут попасть в одно выделение. Проверьте границу или выберите лассо."],
  "Follow connected shape inside selection": ["Seçim daxilində bağlı formanı izlə", "Следовать связной форме внутри выделения"],
  "Uses visible connected pixels, never color similarity or material recognition. Review the shape boundary.": ["Rəng oxşarlığına və material tanınmasına deyil, görünən bağlı piksellərə əsaslanır. Formanın sərhədini yoxlayın.", "Используются видимые связные пиксели, а не сходство цветов или распознавание материала. Проверьте границу формы."],
  "Silhouette connectivity requires an explicit current canvas region": ["Forma üzrə bağlılıq üçün kətanda dəqiq sahə seçilməlidir", "Для связности силуэта требуется явно выделенная область холста"],
  "Silhouette connectivity uses one shape seed, not color examples or additional color marks": ["Forma üzrə bağlılıq bir başlanğıc nöqtəsi tələb edir; rəng nümunəsi və əlavə rəng işarələri istifadə edilmir", "Связность силуэта использует одну исходную точку без примеров цветов или дополнительных цветовых меток"],
  "Limit to current canvas selection": ["Yalnız kətandakı hazır seçimin içində axtar", "Искать только внутри текущего выделения"],
  "Pick a pixel inside your current canvas selection.": ["Kətandakı hazır seçimin içində bir piksel göstər.", "Выберите пиксель внутри текущего выделения."],
  "{count} pixels suggested. Inspect the highlighted boundary before confirming.": ["{count} piksel təklif edildi. Təsdiqdən əvvəl işarələnmiş sərhədə bax.", "Предложено пикселей: {count}. Проверьте подсвеченную границу перед подтверждением."],
  "Pick a visible pixel on this layer.": ["Bu qatın görünən pikselini seç.", "Выберите видимый пиксель на этом слое."],
  "This area is too small to suggest a part. Try the lasso.": ["Sahə hissə təklifi üçün çox kiçikdir. Sərbəst kontur seçimini yoxla.", "Область слишком мала. Попробуйте лассо."],
  "This part touches a protected area. Try the lasso without including that area.": ["Hissə qorunan yerə toxunur. Konturu həmin sahədən kənarda çək.", "Деталь касается защищённой области. Обведите её лассо, не захватывая эту область."],
  "The area is too broad to suggest a part. Try the lasso.": ["Sahə hissə təklifi üçün çox genişdir. Sərbəst kontur seçimini yoxla.", "Область слишком велика. Попробуйте лассо."],
  "Nearby pixels make the boundary unclear. Try the lasso.": ["Yaxın piksellər sərhədi qeyri-müəyyən edir. Sərbəst kontur seçimini yoxla.", "Соседние пиксели размывают границу. Попробуйте лассо."],
  "Pick a pixel inside the canvas.": ["Kətanın daxilində piksel seç.", "Выберите пиксель внутри холста."],
  "No reliable part found. Try the lasso or choose another layer.": ["Etibarlı hissə tapılmadı. Sərbəst kontur seçimini və ya başqa qatı yoxla.", "Надёжная деталь не найдена. Попробуйте лассо или выберите другой слой."],
  "No fully transparent pixels in this selection": ["Bu seçimdə tam şəffaf piksel yoxdur", "В этом выделении нет полностью прозрачных пикселей"],
  "Trim transparent from selection": ["Şəffaf pikselləri seçimdən çıxar", "Убрать прозрачные пиксели из выделения"],
  "Only the selection changed. Undo restores it.": ["Yalnız seçim dəyişdi. Geri al düyməsi onu bərpa edir.", "Изменилось только выделение. Отмена его восстановит."],
  "Add with lasso": ["Konturla seçimə əlavə et", "Добавить лассо"],
  "Subtract with lasso": ["Konturla seçimdən çıxar", "Вычесть лассо"],
  "Trace an area to add to the selection. Escape cancels.": ["Seçimə əlavə etmək üçün sahənin konturunu çək. Escape ləğv edir.", "Обведите область, чтобы добавить её к выделению. Escape отменяет."],
  "Trace an area to subtract from the selection. No pixels are erased. Escape cancels.": ["Seçimdən çıxarmaq üçün sahənin konturunu çək. Piksellər silinmir. Escape ləğv edir.", "Обведите область, чтобы вычесть её из выделения. Пиксели не стираются. Escape отменяет."],
  "Freehand lasso": ["Sərbəst kontur seçimi", "Свободное лассо"],
  "Trace around the part, then release to close the selection. Escape cancels.": ["Hissənin ətrafını cız və seçimi bağlamaq üçün burax. Escape ləğv edir.", "Обведите деталь и отпустите, чтобы замкнуть выделение. Escape отменяет."],
  "Trace around an area instead of drawing a line.": ["Xətt çəkmək əvəzinə sahənin ətrafını cız.", "Обведите область вместо проведения линии."],
  "Simplify this lasso": ["Seçimin konturunu sadələşdir.", "Упростите контур лассо."],
  "Selection brush: add pixels": ["Seçim fırçası: piksel əlavə et", "Кисть выделения: добавить пиксели"],
  "Selection brush: remove pixels": ["Seçim fırçası: pikseli çıxar", "Кисть выделения: убрать пиксели"],
  "Suggest material areas": ["Material sahələrini təklif et", "Предложить области материалов"],
  "Grouping": ["Qruplaşdırma", "Группировка"],
  "Connected shapes": ["Bitişik formalar", "Связанные формы"],
  "Color families": ["Rəng ailələri", "Семейства цветов"],
  "Selection update": ["Seçimi yenilə", "Обновить выделение"],
  "Replace current selection": ["Cari seçimi əvəz et", "Заменить текущее выделение"],
  "Add to current selection": ["Cari seçimə əlavə et", "Добавить к выделению"],
  "Proposed area": ["Təklif olunan sahə", "Предлагаемая область"],
  "Choose an area": ["Sahəni seç", "Выберите область"],
  "Proposed areas overlay": ["Təklif olunan sahələrin görünüşü", "Предпросмотр областей"],
  "Chosen area overlay": ["Seçilmiş sahənin görünüşü", "Предпросмотр выбранной области"],
  "{material} (from layer name)": ["{material} (qatın adına görə)", "{material} (по названию слоя)"],
  "This area crosses protection. Refine the boundary before choosing a material.": ["Bu sahə qoruma sərhədini keçir. Material seçməzdən əvvəl sərhədi dəqiqləşdir.", "Область пересекает границу защиты. Уточните выделение перед выбором материала."],
  "Unknown material": ["Material naməlumdur", "Неизвестный материал"],
  "Find areas": ["Sahələri tap", "Найти области"],
  "Use as canvas selection": ["Sahəni kətanda seç", "Выделить на холсте"],
  "Area {number}: {material} ({count} px)": ["Sahə {number}: {material} ({count} px)", "Область {number}: {material} ({count} пикс.)"],
  "{count} proposed areas; {omitted} pixels not included.": ["{count} sahə təklif olundu; {omitted} piksel daxil deyil.", "Предложено областей: {count}; пикселей вне областей: {omitted}."],
  "Review the proposed pixels before selecting them. Names can come from layer labels or match reviewed examples. Check every suggestion. No artwork changes.": ["Təklif olunan piksellərə bax. Ad qatdan və ya təsdiqli nümunələrlə oxşarlıqdan gələ bilər. Hər təklifi yoxla. Rəsm dəyişmir.", "Проверьте предложенные пиксели. Название может браться из слоя или проверенных примеров. Рисунок не меняется."],
  "Material finish": ["Materiala işıq ver", "Освещение материала"],
  "Select the material area on the canvas first": ["Əvvəlcə materialın sahəsini seç.", "Сначала выделите область материала."],
  "The selected area is treated as one material. Pick its type; the tool does not recognize objects. The original stays unchanged.": ["Seçilən sahənin materialını sən təyin edirsən. Alət obyektlərə görə ayırmır. Orijinal dəyişmir.", "Выберите материал выделения. Инструмент не распознаёт объекты. Оригинал не меняется."],
  "Before finish": ["Əvvəl", "До обработки"],
  "Pixels changed: {count}": ["Dəyişən piksel: {count}", "Изменено пикселей: {count}"],
  "After finish": ["Sonra", "После обработки"],
  "Preview finish": ["Nəticəyə bax", "Предпросмотр"],
  "Strength (%)": ["Təsir gücü (%)", "Сила (%)"],
  "Save as editable copy": ["Redaktə olunan surət kimi saxla", "Сохранить редактируемую копию"],
  "This finish does not visibly change the selection": ["Seçimdə görünən dəyişiklik yoxdur.", "В выделении нет видимых изменений."],
  "No visible pixels on this layer in the selection": ["Bu qatda seçilmiş sahədə görünən piksel yoxdur.", "В выделенной области этого слоя нет видимых пикселей."],
  "Limit to the canvas selection": ["Yalnız seçilmiş sahəni dəyiş", "Только выделенная область"],
  "Selection-only recolor is available for static raster sprites. This edit affects the whole layer.": ["Sahə üzrə rəng dəyişimi yalnız statik rastr sprite-larında işləyir. Bu əməliyyat bütün qata tətbiq olunur.", "Перекраска выделения доступна для статичных растровых спрайтов. Эта операция изменяет весь слой."],
  "No pixels of that color in the canvas selection": ["Seçilmiş sahədə bu rəngdə piksel yoxdur.", "В выделенной области нет пикселей этого цвета."],
  "Current color": ["Cari rəng", "Текущий цвет"],
  "New color": ["Yeni rəng", "Новый цвет"],
  "Layer layout": ["Qatların quruluşu", "Структура слоёв"],
  "One raster layer": ["Bir rastr qatı", "Один растровый слой"],
  "Separate by palette color": ["Palitra rənglərinə görə ayır", "Разделить по цветам палитры"],
  "{count} editable color layers": ["{count} redaktə olunan rəng qatı", "{count} редактируемых цветовых слоёв"],
  "This sprite uses more than 24 colors; use a single layer or a smaller project palette": ["Bu sprite-da 24-dən çox rəng var. Bir qat seç və ya palitranı kiçilt.", "В спрайте больше 24 цветов. Используйте один слой или меньшую палитру."],
  "Replace a color in this layer": ["Bu qatda rəngi dəyiş", "Заменить цвет в этом слое"],
  "Only matching pixels on the selected layer change; all other layers stay the same.": ["Yalnız seçilmiş qatdakı uyğun piksellər dəyişir. Digər qatlar olduğu kimi qalır.", "Меняются только пиксели выбранного слоя. Другие слои остаются без изменений."],
  "Choose a different replacement color.": ["Əvəz etmək üçün fərqli rəng seç.", "Выберите другой цвет для замены."],

  "Start with a transparent PNG, or remove a single solid edge color from a PNG or JPEG. The tool does not redraw the subject.": ["Şəffaf PNG seç və ya şəklin kənarına bağlı tək rəngli fonu sil. Alət obyekti yenidən çəkmir.", "Выберите прозрачный PNG или удалите однородный цвет, связанный с краем. Инструмент не перерисовывает объект."],
  "Reference PNG or JPEG file": ["Referans PNG və ya JPEG faylı", "Файл референса PNG или JPEG"],
  "Keep existing transparency": ["Mövcud şəffaflığı saxla", "Сохранить текущую прозрачность"],
  "Remove solid edge color": ["Tək rəngli fonu sil", "Удалить однородный фон с краёв"],
  "Edge tolerance": ["Fon rənginin fərq həddi", "Допуск фонового цвета"],
  "Only the edge-connected color is removed. Check the preview if the subject shares that color.": ["Yalnız kənara bağlı rəng silinir. Obyektdə də həmin rəng varsa, önizləməni yoxla.", "Удаляется только цвет, связанный с краем. Проверьте предпросмотр, если он есть на объекте."],
  "Removed {count} background pixels · {color}": ["{count} fon pikseli silindi · {color}", "Удалено пикселей фона: {count} · {color}"],
  "The image edges are not a single solid color; use a transparent PNG or clean the background manually": ["Şəklin kənarı tək rəngli deyil. Şəffaf PNG istifadə et və ya fonu əl ilə təmizlə.", "Края изображения неоднородны. Используйте прозрачный PNG или удалите фон вручную."],
  "Removing the edge color leaves no subject; lower the edge tolerance or use a transparent PNG": ["Fon silinəndə obyekt qalmır. Rəng fərqi həddini azalt və ya şəffaf PNG istifadə et.", "После удаления фона объект не остаётся. Уменьшите допуск или используйте прозрачный PNG."],
  "Use a PNG with a transparent background or choose Remove solid edge color": ["Şəffaf fonlu PNG seç və ya «Tək rəngli fonu sil» seçimini istifadə et.", "Выберите PNG с прозрачным фоном или удалите однородный фон с краёв."],

  "Copy skeletal motion": ["Skelet hərəkətini köçür", "Копировать движение скелета"],
  "Transfer only bone and IK keys. The destination keeps its artwork, frame timing and events.": ["Yalnız sümük və IK açarları köçürülür. Hədəf personajın qrafikası, kadr vaxtları və hadisələri dəyişmir.", "Переносятся только ключи костей и IK. Графика, время кадров и события цели не меняются."],
  "Motion sampling": ["Hərəkət nümunələmə üsulu", "Способ выборки движения"],
  "Matching frame count": ["Eyni kadr sayı", "Одинаковое число кадров"],
  "Match playback time (held poses)": ["Oynatma vaxtına uyğun saxlanılan pozalar", "По времени воспроизведения (удержание поз)"],
  "Choose matching clips with at least two frames and a unique destination playback order": ["Azı iki fərqli kadrı və təkrarsız hədəf sırası olan kliplər seç.", "Выберите клипы с двумя разными кадрами и уникальным порядком цели."],
  "Frame-index transfer requires equal frame counts and unique playback frames; select normalized-time to sample source timing": ["Kadr üzrə köçürmə eyni sayda təkrarsız kadr tələb edir; fərqli vaxt üçün oynatma vaxtı üsulunu seç.", "Для покадрового переноса нужны одинаковое число уникальных кадров; выберите перенос по времени."],
  "Motion source": ["Hərəkət mənbəyi", "Источник движения"],
  "Destination clip: {tag}": ["Hədəf klip: {tag}", "Целевой клип: {tag}"],
  "Apply motion": ["Hərəkəti tətbiq et", "Применить движение"],
  "Top: current motion. Bottom: proposed motion.": ["Yuxarıda cari hərəkət, aşağıda təklif edilən hərəkət.", "Сверху текущее движение, снизу предлагаемое."],
  "Current and proposed skeletal motion": ["Cari və təklif edilən skelet hərəkəti", "Текущее и предлагаемое движение скелета"],
  "Some sampled frames touch the canvas edge. Check them before export.": ["Bəzi nümunə kadrlar kətanın kənarına toxunur. İxracdan əvvəl yoxla.", "Некоторые кадры касаются края холста. Проверьте их перед экспортом."],
  "The source motion contains an unreachable IK contact": ["Mənbə hərəkətində skeletin çata bilmədiyi dayaq nöqtəsi var.", "В исходном движении есть недостижимая точка IK."],
  "Motion transfer requires matching bone geometry, facing and canvas size": ["Köçürmək üçün sümük quruluşu, baxış istiqaməti və kətan ölçüsü eyni olmalıdır.", "Для переноса нужны одинаковая геометрия костей, направление и размер холста."],
  "Motion transfer requires the same clip direction": ["Köçürmək üçün kliplərin istiqaməti eyni olmalıdır.", "Для переноса нужно одинаковое направление клипов."],
  "Choose matching clips with at least two unique frames and equal frame counts": ["Kadr sayı eyni və azı iki fərqli kadrı olan kliplər seç.", "Выберите клипы с одинаковым числом кадров и минимум двумя уникальными кадрами."],
  "Prepare reference image": ["Referans şəkli hazırla", "Подготовить референс"],
  "Use a transparent PNG. Fits the subject to a pixel grid and maps it to this project’s palette. It does not redraw the subject or remove opaque backgrounds.": ["Şəffaf fonlu PNG seç. Obyekt piksel toruna və layihə palitrasına uyğunlaşdırılır. Alət formanı yenidən çəkmir və bütöv fonu silmir.", "Выберите PNG с прозрачным фоном. Объект подгоняется под пиксельную сетку и палитру проекта. Инструмент не перерисовывает объект и не удаляет непрозрачный фон."],
  "Transparent reference PNG": ["Şəffaf fonlu referans PNG", "PNG-референс с прозрачным фоном"],
  "Padding · px": ["Kənar boşluğu · px", "Отступ · px"],
  "Alpha cutoff": ["Şəffaflıq həddi", "Порог прозрачности"],
  "Save editable sprite": ["Redaktə oluna bilən sprite-ı saxla", "Сохранить редактируемый спрайт"],
  "Input reference": ["İlkin referans", "Исходный референс"],
  "Prepared sprite": ["Hazırlanmış sprite", "Подготовленный спрайт"],
  "{width} × {height} px · {colors} project colors": ["{width} × {height} px · layihə palitrasından {colors} rəng", "{width} × {height} px · цветов из палитры: {colors}"],
  "Reference image exceeds 9 MB": ["Referans şəkil 9 MB həddini aşır", "Изображение превышает 9 МБ"],
  "Could not read the reference image": ["Referans şəkil oxunmadı", "Не удалось прочитать референс"],
  "Choose a valid PNG reference": ["Düzgün PNG faylı seç", "Выберите корректный PNG-референс"],
  "Use a PNG with a transparent background; this tool does not remove opaque backgrounds": ["Şəffaf fonlu PNG seç. Bu alət bütöv fonu silmir.", "Выберите PNG с прозрачным фоном: инструмент не удаляет непрозрачный фон"],
  "No pixels remain at the selected alpha threshold": ["Bu şəffaflıq həddində heç bir piksel qalmır", "При выбранном пороге не осталось пикселей"],
  "Padding must leave room for the sprite": ["Kənar boşluğu sprite üçün yer saxlamalıdır", "Отступ должен оставлять место для спрайта"],
  "The subject vanished at this size; try a larger canvas or a lower alpha threshold": ["Bu ölçüdə obyekt itdi. Böyük kətan və ya daha aşağı şəffaflıq həddi seç.", "При этом размере объект исчез. Увеличьте холст или уменьшите порог прозрачности."],

  "Compare frame pixels": ["Kadr piksellərini müqayisə et", "Сравнить пиксели кадра"],
  "Both sides use the current pose. Only the selected layer’s painted pixels differ.": ["Hər iki tərəfdə cari poza göstərilir. Yalnız seçilmiş qatın əl ilə çəkilmiş pikselləri fərqlənir.", "Обе стороны показывают текущую позу. Различаются только нарисованные пиксели выбранного слоя."],
  "Painted frame": ["Əl ilə düzəldilmiş kadr", "Отредактированный кадр"],
  "Base pixels": ["Baza pikselləri", "Исходные пиксели"],
  "Loading preview…": ["Önizləmə yüklənir…", "Загрузка предпросмотра…"],
  "Painted frame on the left, base pixels on the right": ["Solda əl ilə düzəldilmiş kadr, sağda baza pikselləri", "Слева отредактированный кадр, справа исходные пиксели"],
  "9-Slice": ["9 hissəli ölçüləndirmə", "Масштабирование 9-slice"],
  "9-Slice panel": ["9 hissəli ölçüləndirmə paneli", "Панель 9-slice"],
  "Set the fixed edges. The center stretches while the corners keep their size.": ["Sabit kənarları seçin. Mərkəz uzanır, künclər isə ölçüsünü saxlayır.", "Задайте фиксированные края. Центр растягивается, а углы сохраняют размер."],
  "Fixed edges (px)": ["Sabit kənarlar (px)", "Фиксированные края (пикс.)"],
  "Preview size (px)": ["Önizləmə ölçüsü (px)", "Размер предпросмотра (пикс.)"],
  "Original and guides": ["Orijinal və bələdçi xətləri", "Оригинал и направляющие"],
  "Resized preview": ["Yeni ölçüdə önizləmə", "Предпросмотр нового размера"],
  "Fits separately": ["Miqyaslar ayrıdır", "Масштабы различаются"],
  "Save margins": ["Kənarları saxla", "Сохранить отступы"],
  "Download 9-Slice ZIP": ["9-Slice ZIP-ni endir", "Скачать ZIP 9-slice"],
  "This asset is approved. Duplicate it to change its margins.": ["Bu resurs təsdiqlənib. Kənarlarını dəyişmək üçün nüsxəsini yaradın.", "Ресурс утверждён. Чтобы изменить отступы, создайте копию."],
  "Margins must leave at least one center pixel on both source and target.": ["Kənarlar həm orijinalda, həm də nəticədə mərkəzdə ən azı bir piksel saxlamalıdır.", "В оригинале и результате между краями должен оставаться хотя бы один пиксель."],
  "Saved margins. Ready to export.": ["Kənarlar saxlanılıb. İxraca hazırdır.", "Отступы сохранены. Можно экспортировать."],
  "Preview ready. Save margins before exporting.": ["Önizləmə hazırdır. İxracdan əvvəl kənarları saxlayın.", "Предпросмотр готов. Сохраните отступы перед экспортом."],
  "9-Slice ZIP downloaded.": ["9-Slice ZIP endirildi.", "ZIP 9-slice скачан."],
  "Recolor a linked atlas": ["Bağlı atlasın rəngini dəyiş", "Перекрасить связанный атлас"],
  "Recolor a saved authored Blob 47 atlas without rebuilding its maps. Enter a source slot to change only its interior; leave it blank to recolor the whole atlas.": ["Xəritələri yenidən qurmadan saxlanmış Blob 47 atlasını rənglə. Yalnız bir plitənin içini dəyişmək üçün xana nömrəsini yaz; bütün atlas üçün boş saxla.", "Перекрасьте сохранённый атлас Blob 47 без перестройки карт. Укажите слот для перекраски только внутри плитки или оставьте поле пустым для всего атласа."],
  "Saved authored atlas": ["Saxlanmış müəllif atlası", "Сохранённый авторский атлас"],
  "Original hex color": ["İlkin HEX rəngi", "Исходный HEX-цвет"],
  "Replacement hex color": ["Yeni HEX rəngi", "Новый HEX-цвет"],
  "Source tile slot (optional)": ["Mənbə plitəsinin xanası (istəyə bağlı)", "Слот исходной плитки (необязательно)"],
  "Preview linked recolor": ["Rəng dəyişikliyinə bax", "Просмотреть перекраску"],
  "Apply to linked scenes": ["Bağlı səhnələrə tətbiq et", "Применить к связанным сценам"],
  "Enter two hex colors such as #445566.": ["#445566 formatında iki rəng yaz.", "Введите два HEX-цвета, например #445566."],
  "{pixels} pixels · {maps} maps · {scenes} scenes": ["{pixels} piksel · {maps} xəritə · {scenes} səhnə", "{pixels} пикс. · карт: {maps} · сцен: {scenes}"],
  "Linked recolor saved. One Undo restores it.": ["Rəng dəyişikliyi saxlandı. Bir Undo ilə geri qaytarmaq olur.", "Перекраска сохранена. Одно действие «Отменить» вернёт исходный цвет."],
  "Reviewing linked recolor…": ["Rəng dəyişikliyi yoxlanılır…", "Проверка перекраски…"],
  "Terrain before and after recolor": ["Rəng dəyişməzdən əvvəl və sonra", "Ландшафт до и после перекраски"],
  "Before on the left, after on the right.": ["Solda əvvəlki, sağda yeni görünüş.", "Слева исходный вид, справа новый."],
  "The saved scene or map layout changed in another tab. Close and reopen Scene Editor before saving.": ["Saxlanmış səhnə və ya xəritə quruluşu başqa vərəqdə dəyişib. Saxlamazdan əvvəl Səhnə redaktorunu bağlayıb yenidən aç.", "Сохранённая сцена или разметка карты изменена в другой вкладке. Перед сохранением откройте редактор сцены заново."],
  "Batch trim and cleanup": ["Klipi birlikdə kəs və təmizlə", "Пакетная обрезка и очистка"],
  "Before and after cleanup": ["Təmizləmədən əvvəl və sonra", "До и после очистки"],
  "Alpha cleanup threshold": ["Alfa təmizləmə həddi", "Порог очистки альфа-канала"],
  "Preview cleanup": ["Təmizləməyə bax", "Предпросмотр очистки"],
  "Create cleaned clip copy": ["Təmizlənmiş klipin nüsxəsini yarat", "Создать очищенную копию клипа"],
  "Original frames above; cleaned frames below.": ["Orijinal kadrlar yuxarıda, təmizlənmiş kadrlar aşağıdadır.", "Исходные кадры сверху, очищенные снизу."],
  "{before} → {after} px · {count} drawings · {removed} faint pixels removed": ["{before} → {after} piksel · {count} kadr · {removed} zəif piksel silindi", "{before} → {after} пикс. · кадров: {count} · удалено полупрозрачных пикселей: {removed}"],
  "{count} drawings are fully transparent and keep their timing.": ["{count} kadr tam şəffafdır və vaxtı dəyişmir.", "Полностью прозрачных кадров: {count}. Их длительность сохранена."],
  "Padding stops at the original canvas edge.": ["Kənar boşluğu ilkin kətanın sərhədini keçmir.", "Отступ ограничен краем исходного холста."],
  "Trim the selected clip with one crop for every drawing. Alpha cleanup is off at 0; higher values remove faint pixels without changing the others.": ["Seçilmiş klipin bütün kadrlarına eyni kəsimi tətbiq et. 0 alfa təmizləməsini söndürür. Yüksək hədd zəif pikselləri silir, digərlərini dəyişmir.", "Примените общую обрезку ко всем кадрам клипа. При 0 очистка отключена; больший порог удаляет полупрозрачные пиксели, не меняя остальные."],
  "The copy uses one editable raster track. Layers and rig are baked into pixels; the original stays unchanged. Timing and gameplay coordinates are retained.": ["Nüsxədə redaktə olunan bir rastr qatı var. Qatlar və skelet pikselə çevrilir, orijinal dəyişmir. Kadr vaxtları və oyun koordinatları qorunur.", "Копия содержит одну редактируемую растровую дорожку. Слои и скелет преобразуются в пиксели; оригинал не меняется. Тайминг и игровые координаты сохранены."],
  "No painted pixels remain at this threshold": ["Bu həddə görünən piksel qalmır", "При таком пороге видимых пикселей не осталось"],
  "Reference image": ["İstinad şəkli", "Референсное изображение"],
  "Move reference window using pointer or arrow keys": ["İstinad pəncərəsini göstərici və ya ox düymələri ilə köçür", "Перемещайте окно указателем или клавишами со стрелками"],
  "Pin reference window": ["İstinad pəncərəsinin yerini sabitlə", "Закрепить окно референса"],
  "Close reference window": ["İstinad pəncərəsini bağla", "Закрыть окно референса"],
  "Choose local reference image": ["Cihazdan istinad şəkli seç", "Выбрать локальное изображение"],
  "Reference zoom": ["İstinad şəklinin miqyası", "Масштаб референса"],
  "Color sample X": ["Rəng nümunəsinin X koordinatı", "Координата X пробы цвета"],
  "Color sample Y": ["Rəng nümunəsinin Y koordinatı", "Координата Y пробы цвета"],
  "Sample foreground color": ["Ön rəngi nümunədən götür", "Взять цвет переднего плана"],
  "Reference only. This image is never saved or exported with your project.": ["Yalnız istinad üçündür. Bu şəkil layihə ilə birlikdə saxlanmır və ixrac edilmir.", "Только для справки. Изображение не сохраняется и не экспортируется с проектом."],
  "Click a reference pixel to sample its color": ["Pikselə klikləyib rəngini götür", "Щёлкните по пикселю референса, чтобы взять цвет"],
  "Reference images must be under 12 MB.": ["İstinad şəkli 12 MB-dan kiçik olmalıdır.", "Размер изображения должен быть меньше 12 МБ."],
  "Choose a PNG, JPEG, WebP, GIF or BMP reference image.": ["PNG, JPEG, WebP, GIF və ya BMP istinad şəkli seçin.", "Выберите референс в формате PNG, JPEG, WebP, GIF или BMP."],
  "Reference image is too large. Use at most 20 million pixels.": ["İstinad şəkli çox böyükdür. Ən çox 20 milyon piksel istifadə edin.", "Изображение слишком большое. Максимум — 20 миллионов пикселей."],
  "Could not read reference image.": ["İstinad şəklini oxumaq olmadı.", "Не удалось прочитать референсное изображение."],
  "That pixel is transparent.": ["Bu piksel şəffafdır.", "Этот пиксель прозрачный."],
  "Foreground sampled: {color}": ["Ön rəng götürüldü: {color}", "Выбран цвет переднего плана: {color}"],
  "Reference window pinned.": ["İstinad pəncərəsi sabitləndi.", "Окно референса закреплено."],
  "Reference window unpinned.": ["İstinad pəncərəsinin yeri açıldı.", "Окно референса откреплено."],
  "Batch cleanup": ["Klipi təmizlə", "Очистка кадров"],
  "Idle bounce": ["Dayanma animasiyası", "Покачивание в покое"],
  "Lift": ["Qalxma hündürlüyü", "Высота подъёма"],
  "Adds a small lift to the Idle clip. The first and last frames stay unchanged.": ["Dayanma klipinə yüngül qalxma əlavə edir. İlk və son kadrlar dəyişmir.", "Слегка приподнимает спрайт в клипе Idle. Первый и последний кадры не меняются."],
  "Preview idle bounce": ["Hərəkətə önbaxış", "Предпросмотр движения"],
  "Idle bounce preview": ["Dayanma animasiyasına önbaxış", "Предпросмотр покачивания в покое"],
  "Apply idle bounce": ["Hərəkəti tətbiq et", "Применить покачивание"],
  "Pixel effects": ["Piksel effektləri", "Пиксельные эффекты"],
  "Project contour uses 1–4 px; other widths remain profile settings only.": ["Layihə konturu 1–4 piksel istifadə edir. Digər enlər yalnız profildə saxlanılır.", "Контур проекта использует 1–4 пикселя. Другие значения только сохраняются в профиле."],
  "Project contour": ["Layihə konturu", "Контур проекта"],
  "Use the current project outline color and width (1–4 px only).": ["Layihənin cari kontur rəngini və enini tətbiq et (yalnız 1–4 piksel).", "Использовать цвет и ширину контура проекта (только 1–4 пикселя)."],
  "Project contour: {width} px, {color}": ["Layihə konturu: {width} piksel, {color}", "Контур проекта: {width} пикс., {color}"],
  "Preview reduced to {width} × {height}; the copy keeps the original dimensions.": ["Önizləmə {width} × {height} ölçüsünə kiçildilib; nüsxə orijinal ölçüdə saxlanır.", "Предпросмотр уменьшен до {width} × {height}; копия сохраняет исходный размер."],
  "Project contour supports 1–4 px. Change the project outline width or choose the manual contour.": ["Layihə konturu 1–4 piksel dəstəkləyir. Layihədə kontur enini dəyiş və ya əl ilə konturu seç.", "Контур проекта поддерживает 1–4 пикселя. Измените ширину контура проекта или выберите ручной контур."],
  "Project contour would enter a protected area": ["Layihə konturu qorunan sahəyə düşür.", "Контур проекта заходит в защищённую область."],
  "Project contour would overlap another visible layer": ["Layihə konturu başqa görünən qatla üst-üstə düşür.", "Контур проекта перекрывает другой видимый слой."],
  "Preview the project contour before saving a copy": ["Nüsxəni saxlamazdan əvvəl layihə konturuna önizləmədə bax.", "Просмотрите контур проекта перед сохранением копии."],
  "1 px contour": ["1 piksellik kontur", "Контур 1 пиксель"],
  "Interior directional shade": ["İstiqamətli daxili kölgə", "Внутренняя направленная тень"],
  "Preview reduced to {width} × {height}; the shadow remains native size.": ["Önbaxış {width} × {height} ölçüsünə kiçildildi; kölgə native ölçüdə qalır.", "Предпросмотр уменьшен до {width} × {height}; тень сохраняет исходный размер."],
  "Ground projection requires an isolated asset, not a scene or tilemap": ["Yer kölgəsi səhnə və tilemap deyil, ayrıca asset tələb edir.", "Для тени требуется отдельный объект, не сцена и не карта."],
  "Ground projection requires ordinary opaque visible layers; hide translucent effects first": ["Yer kölgəsi adi tam qeyri-şəffaf görünən qatlar tələb edir; yarı-şəffaf effektləri əvvəl gizlədin.", "Требуются обычные непрозрачные слои; сначала скройте полупрозрачные эффекты."],
  "Ground projection requires binary opaque/transparent source artwork; hide existing translucent shadows first": ["Mənbə pikselləri tam şəffaf və ya tam qeyri-şəffaf olmalıdır; hazır yarı-şəffaf kölgələri gizlədin.", "Пиксели должны быть полностью прозрачными или непрозрачными; скройте существующие полупрозрачные тени."],
  "Ground anchor must lie within the source canvas": ["Yerə təmas nöqtəsi mənbə kanvasında olmalıdır.", "Точка контакта должна находиться внутри исходного холста."],
  "Ground shadow companion": ["Ayrıca yer kölgəsi", "Отдельная тень на земле"],
  "Upright object": ["Dik obyekt", "Вертикальный объект"],
  "Low object on ground": ["Yerə yaxın alçaq obyekt", "Низкий объект на земле"],
  "Uses the full visible asset. Author its height and contact anchor; creates an independent editable shadow. Not physical relighting.": ["Bütün görünən asset istifadə olunur. Hündürlük və təmas nöqtəsini təyin et; ayrıca redaktə edilən kölgə yaranır. Fiziki işıqlandırma deyil.", "Используется весь видимый объект. Задайте высоту и точку контакта; создаётся отдельная редактируемая тень. Не физическое освещение."],
  "Object profile": ["Obyektin profili", "Профиль объекта"],
  "Estimated height (px)": ["Təxmini hündürlük (piksel)", "Оценочная высота (пиксели)"],
  "Ground anchor X": ["Yerə təmas X", "Точка контакта X"],
  "Ground anchor Y": ["Yerə təmas Y", "Точка контакта Y"],
  "Shadow opacity (1–255)": ["Kölgənin qeyri-şəffaflığı (1–255)", "Непрозрачность тени (1–255)"],
  "Create shadow companion": ["Ayrıca kölgə yarat", "Создать отдельную тень"],
  "Original asset": ["İlkin asset", "Исходный объект"],
  "Ground shadow context preview": ["Obyektlə kölgəyə baxış", "Предпросмотр объекта с тенью"],
  "Shadow-only companion: {width} × {height} native px. Align anchors in the scene.": ["Ayrıca kölgə: {width} × {height} native piksel. Səhnədə təmas nöqtələrini uyğunlaşdırın.", "Отдельная тень: {width} × {height} исходных пикселей. Совместите точки контакта в сцене."],
  "Layer effects use the selected layer. Ground shadow uses the visible asset. The original stays unchanged.": ["Qat effektləri seçilmiş qata, yer kölgəsi bütün görünən assetə tətbiq olunur. Orijinal dəyişmir.", "Эффекты слоя используют выбранный слой, тень на земле — весь видимый объект. Оригинал не меняется."],
  "Offset shadow": ["Sürüşdürülmüş kölgə", "Смещённая тень"],
  "Top left": ["Yuxarı sol", "Сверху слева"],
  "Top right": ["Yuxarı sağ", "Сверху справа"],
  "Bottom left": ["Aşağı sol", "Снизу слева"],
  "Bottom right": ["Aşağı sağ", "Снизу справа"],
  "Light direction": ["İşığın istiqaməti", "Направление света"],
  "Shade depth (px)": ["Kölgə dərinliyi (piksel)", "Глубина тени (пиксели)"],
  "Dither inner transition": ["Daxili keçidi nöqtələrlə yumşalt", "Растушевать внутреннюю границу точками"],
  "Preview effect": ["Effektə bax", "Предпросмотр эффекта"],
  "Original layer": ["İlkin qat", "Исходный слой"],
  "Effect preview": ["Effektin önbaxışı", "Предпросмотр"],
  "Create effect copy": ["Effektli nüsxə yarat", "Создать копию с эффектом"],
  "Preview changes to the selected layer only. Create a separate editable copy; the original stays unchanged.": ["Effektə yalnız seçilmiş qatda bax. Orijinal dəyişmədən ayrıca redaktə edilə bilən nüsxə yarat.", "Предпросмотр только для выбранного слоя. Создайте отдельную редактируемую копию, не меняя оригинал."],
  "The effect does not change any pixels": ["Effekt heç bir pikseli dəyişmir", "Эффект не меняет пиксели"],
  "Choose an effect color already in the locked project palette": ["Layihənin kilidli palitrasından rəng seç", "Выберите цвет из заблокированной палитры проекта"],
  "Pixel effects require static, unrigged artwork outside linked direction sets": ["Piksel effektləri animasiyasız, skeletsiz və istiqamət dəstinə bağlı olmayan təsvir üçündür", "Нужно статичное изображение без скелета, не входящее в набор направлений"],
  "Add transparent margin before outline or shadow": ["Kontur və ya kölgədən əvvəl şəffaf kənar boşluğu əlavə et", "Добавьте прозрачные поля перед контуром или тенью"],
  "Stay in the current project": ["Cari layihədə qal", "Остаться в текущем проекте"],
  "Vertical mirror guide": ["Şaquli güzgü oxu", "Вертикальная ось зеркала"],
  "Horizontal mirror guide": ["Üfüqi güzgü oxu", "Горизонтальная ось зеркала"],
  "Drag to move the mirror axis. Arrow keys adjust; Enter centers.": ["Güzgü oxunu sürüşdür. Ox düymələri ilə tənzimlə, Enter ilə mərkəzlə.", "Перетащите ось зеркала. Стрелки меняют позицию, Enter возвращает в центр."],
  "Centered at {position}": ["Mərkəz: {position}", "Центр: {position}"],
  "Position {position}": ["Mövqe: {position}", "Позиция: {position}"],
  "Frame sound": ["Kadr səsi", "Звук кадра"],
  "Stone impact · Frame {number}": ["Daş zərbəsi · Kadr {number}", "Удар по камню · кадр {number}"],
  "Generate a local WAV preview, then attach it to this frame. The preview does not change the project.": ["WAV səsini yaradıb dinlə, sonra bu kadra bağla. Önbaxış layihəni dəyişmir.", "Создайте локальный WAV для прослушивания, затем привяжите его к кадру. Предпросмотр не меняет проект."],
  "Playable scenes include sounds on linked Mine and Dig clips. Other frame sounds stay in the editable project.": ["Oynana bilən səhnədə səs bağlı Mining və Dig kliplərinə qoşulur. Digər kadr səsləri redaktə olunan layihədə qalır.", "Игровая сцена включает звуки связанных клипов Mine и Dig. Остальные звуки остаются в редактируемом проекте."],
  "Generate WAV preview": ["WAV önbaxışı yarat", "Создать WAV для прослушивания"],
  "Remove sound": ["Səsi sil", "Удалить звук"],
  "Assign sound to frame": ["Səsi kadra bağla", "Привязать звук к кадру"],
  "Frame changed. Reopen frame sound and try again.": ["Kadr dəyişib. Kadr səsini yenidən aç.", "Кадр изменился. Откройте настройки звука снова."],
  "Generating sound preview…": ["Səs hazırlanır…", "Создаётся звук…"],
  "Preview ready. Press Play to listen.": ["Səs hazırdır. Dinləmək üçün oynat.", "Звук готов. Нажмите воспроизведение."],
  "Sound assigned to frame.": ["Səs kadra bağlandı.", "Звук привязан к кадру."],
  "Sound removed.": ["Səs silindi.", "Звук удалён."],
  "Volume %": ["Səs səviyyəsi %", "Громкость %"],
  "Pixel effects require standalone static, unrigged artwork": ["Piksel effektləri yalnız ayrıca, skeletsiz statik rəsmlərdə işləyir", "Пиксельные эффекты доступны только для отдельных статичных рисунков без скелета"],
  "{count}/{total} views have sources. Remaining views are blank drafts.": ["{count}/{total} görünüşün mənbəyi var. Qalan görünüşlər boş qaralamadır.", "Источники выбраны для {count}/{total} ракурсов. Остальные останутся пустыми черновиками."],
  "{count}/{total} distinct, nonempty first views": ["{count}/{total} görünüşün ilk kadrı dolu və fərqlidir", "{count}/{total} ракурсов с непустым и уникальным первым кадром"],
  "Editable draft: replace blank or repeated views before using this as a finished directional sheet.": ["Redaktə edilən qaralama: hazır istiqamət vərəqi kimi işlətməzdən əvvəl boş və təkrar görünüşləri əvəz et.", "Редактируемый черновик: замените пустые и повторяющиеся ракурсы перед использованием листа."],
  "All first views contain distinct artwork. Verify facing, shared clips and motion before a game export.": ["Bütün ilk kadrlarda fərqli təsvir var. Oyuna ixracdan əvvəl istiqaməti, ortaq klipləri və hərəkəti yoxla.", "Первые кадры различаются. Перед экспортом в игру проверьте направления, общие клипы и движение."],
  "Blank draft": ["Boş qaralama", "Пустой черновик"],
  "Empty first frame": ["İlk kadr boşdur", "Пустой первый кадр"],
  "Same first frame as {view}": ["İlk kadr eynidir: {view}", "Первый кадр совпадает: {view}"],
  "Distinct artwork": ["Fərqli təsvir", "Уникальное изображение"],
  "Directional export includes blank and repeated views as-is. Preview every direction and match clip tags before shipping; use a single-view sheet for unfinished sets.": ["İxrac boş və təkrar görünüşləri olduğu kimi saxlayır. Yaymazdan əvvəl hər istiqamətə bax və klip etiketlərini uyğunlaşdır; yarımçıq dəst üçün tək görünüş vərəqi seç.", "Экспорт сохраняет пустые и повторяющиеся ракурсы. Проверьте все ракурсы и согласуйте метки клипов; для незаконченных наборов экспортируйте один ракурс."],
  "New to Spriteforge?": ["Spriteforge-dan ilk dəfə istifadə edirsiniz?", "Впервые в Spriteforge?"],
  "Start here": ["Buradan başla", "Начните здесь"],
  "Dismiss getting started": ["Başlanğıc bildirişini bağla", "Скрыть подсказку для начала работы"],
  "Choose how to start. Your existing projects stay unchanged.": ["Necə başlamaq istədiyinizi seçin. Mövcud layihələr dəyişməyəcək.", "Выберите, как начать. Существующие проекты не изменятся."],
  "Start a blank project": ["Boş layihəyə başla", "Создать пустой проект"],
  "Keep exploring the sample": ["Nümunəni araşdırmağa davam et", "Продолжить знакомство с примером"],
  "Export a character draft": ["Personaj qaralamasını ixrac et", "Экспортировать черновик персонажа"],
  "Keep an editable project copy or export a draft sprite sheet. Check that the views and clips you need are ready before using it in a game.": ["Redaktə edilə bilən layihə nüsxəsini saxlayın və ya qaralama sprit vərəqini ixrac edin. Oyunda istifadə etməzdən əvvəl bütün lazımi görünüş və klipləri yoxlayın.", "Сохраните редактируемую копию проекта или экспортируйте черновой лист спрайтов. Перед использованием в игре проверьте нужные ракурсы и клипы."],
  "Save a map with 32×32 px tiles in Tileset Creator, then select it in the Asset Library.": ["Tileset Creator-da 32×32 piksellik plitələrlə xəritə saxla, sonra onu resurs kitabxanasından seç.", "Сохраните карту с тайлами 32×32 пикселя в редакторе тайлов, затем выберите её в библиотеке ресурсов."],
  "Reopen this saved scene in Scene Editor, then download the Godot or Phaser ZIP.": ["Saxlanmış səhnəni Səhnə redaktorunda yenidən açın, sonra Godot və ya Phaser ZIP faylını endirin.", "Откройте эту сохранённую сцену в редакторе сцен, затем скачайте ZIP для Godot или Phaser."],
  "Save your scene in Scene Editor before exporting it to a game.": ["Oyuna ixracdan əvvəl səhnəni Səhnə redaktorunda saxlayın.", "Сохраните сцену в редакторе перед экспортом в игру."],
  "Create a character first, or select a character from the Asset Library.": ["Əvvəl personaj yaradın və ya resurs kitabxanasından personaj seçin.", "Сначала создайте персонажа или выберите персонажа в библиотеке ресурсов."],
  "Select the character you want to export. Other assets will not be used here.": ["İxrac etmək istədiyiniz personajı seçin. Burada digər resurslar istifadə olunmayacaq.", "Выберите персонажа для экспорта. Другие ресурсы здесь не используются."],
  "Save scene as copy": ["Səhnəni nüsxə kimi saxla", "Сохранить копию сцены"],
  "This scene is approved. Save a copy to keep the original.": ["Bu səhnə təsdiqlənib. Orijinalı qorumaq üçün nüsxə saxla.", "Сцена утверждена. Сохраните копию, чтобы сохранить оригинал."],
  "Editing {name}. Save updates this scene; Save as copy makes a separate scene.": ["{name} redaktə olunur. Saxlama bu səhnəni yeniləyir; nüsxə isə ayrı səhnə yaradır.", "Редактируется {name}. Сохранение обновит сцену, а сохранение копии создаст отдельную сцену."],
  "New scene. Saving creates a scene in the Asset Library.": ["Yeni səhnə. Saxlayanda kitabxanada bir səhnə yaranacaq.", "Новая сцена. При сохранении она появится в библиотеке."],
  "Saved changes to this scene.": ["Bu səhnənin dəyişiklikləri saxlanıldı.", "Изменения в этой сцене сохранены."],
  "Scene copy saved.": ["Səhnənin nüsxəsi saxlanıldı.", "Копия сцены сохранена."],
  "FIRST PROJECT": ["İLK LAYİHƏ", "ПЕРВЫЙ ПРОЕКТ"],
  "What do you want to make?": ["Nə yaratmaq istəyirsən?", "Что вы хотите создать?"],
  "Pick one goal. Follow three steps and open the right tool when you need it.": ["Bir məqsəd seç. Üç addımı izlə və lazım olan aləti elə buradan aç.", "Выберите цель. Выполните три шага и откройте нужный инструмент прямо здесь."],
  "Choose a starting workflow": ["Başlanğıc axınını seç", "Выберите сценарий работы"],
  "Draw pixel art": ["Piksel rəsmi çək", "Рисовать пиксель-арт"],
  "Draw a vector prop": ["Vektor obyekti çək", "Нарисовать векторный объект"],
  "Prepare a reference sprite": ["Referans spriti hazırla", "Подготовить спрайт-референс"],
  "From reference image to editable asset and export": ["Referans şəkildən redaktə olunan resursa və ixraca", "От изображения-референса до редактируемого ресурса и экспорта"],
  "Choose a PNG or JPEG, check transparency, dimensions and the project palette in Preview, then save the editable sprite. Preparation may change colors and dimensions; it does not recover hidden parts.": ["PNG və ya JPEG seç, önbaxışda şəffaflığı, ölçüləri və layihə palitrasını yoxla, sonra redaktə olunan spriti saxla. Hazırlıq rəng və ölçüləri dəyişə bilər; gizli hissələri bərpa etmir.", "Выберите PNG или JPEG, проверьте прозрачность, размеры и палитру проекта в предпросмотре, затем сохраните редактируемый спрайт. Подготовка может изменить цвета и размеры; скрытые части не восстанавливаются."],
  "Review and edit reference": ["Referansı yoxla və redaktə et", "Проверить и редактировать референс"],
  "A selection is ready. Choose the material tones to change, compare them, then save a separate editable copy. Reopen Quick start to continue.": ["Seçim hazırdır. Dəyişəcək material tonlarını seç, müqayisə et və ayrı redaktə olunan nüsxəni saxla. Davam etmək üçün «İşə başlama» pəncərəsini yenidən aç.", "Область выделена. Выберите тона материала, сравните их и сохраните отдельную редактируемую копию. Снова откройте быстрый старт."],
  "Drag over the target area on the canvas. Reopen Quick start to review material tones or use other Reference Studio tools.": ["Kətanda hədəf sahəni sürüşdürərək seç. Material tonlarını yoxlamaq və ya başqa Referans studiyası alətlərindən istifadə etmək üçün «İşə başlama» pəncərəsini yenidən aç.", "Выделите целевую область на холсте. Снова откройте быстрый старт для проверки тонов материала или других инструментов студии референсов."],
  "Select your imported static sprite and an unlocked raster layer in the Asset Library before editing.": ["Redaktədən əvvəl resurs kitabxanasında idxal etdiyin statik spriti və kilidlənməmiş rastr qatını seç.", "Перед редактированием выберите импортированный статический спрайт и незаблокированный растровый слой в библиотеке ресурсов."],
  "Export reference result": ["Referans nəticəsini ixrac et", "Экспортировать результат"],
  "The selected reference sprite is the export target. Save the editable project to retain layers. In Export Center choose Reusable asset · PNG + JSON for the game.": ["İxrac hədəfi seçilmiş referans spritidir. Qatları qorumaq üçün redaktə olunan layihəni saxla. Oyun üçün İxrac mərkəzində Təkrar istifadə olunan resurs · PNG + JSON seç.", "Будет экспортирован выбранный спрайт-референс. Сохраните редактируемый проект, чтобы сохранить слои. Для игры выберите в центре экспорта Переиспользуемый ресурс · PNG + JSON."],
  "Select the imported reference sprite or its edited copy before exporting. Other assets will not be used here.": ["İxracdan əvvəl idxal edilmiş referans spritini və ya onun redaktə edilmiş nüsxəsini seç. Başqa resurslardan burada istifadə olunmur.", "Перед экспортом выберите импортированный спрайт-референс или его отредактированную копию. Другие ресурсы здесь не используются."],
  "Blank canvas to five linked looks": ["Boş kətandan beş bağlı üsluba", "От пустого холста до пяти связанных стилей"],
  "Build a playable map": ["Oynana bilən xəritə qur", "Собрать игровую карту"],
  "Tiles, props and an engine export": ["Tile-lar, dekor və oyun ixracı", "Тайлы, декор и экспорт в движок"],
  "From poses to a game-ready sheet": ["Pozadan oyuna hazır sprite sheet-ə", "От позы до готового листа спрайтов"],
  "Start with a blank canvas": ["Boş kətandan başla", "Начните с пустого холста"],
  "Click the corners, close the contour and save the vector layer. No SVG or path text required.": ["Künclərə kliklə, konturu bağla və vektor qatını saxla. SVG və ya kontur mətni lazım deyil.", "Поставьте углы, замкните контур и сохраните векторный слой. SVG или текст пути не нужны."],
  "New vector canvas": ["Yeni vektor kətanı", "Новый векторный холст"],
  "Draw on selected asset": ["Seçilmiş resursda çək", "Рисовать на выбранном ресурсе"],
  "Preview five linked looks": ["Beş bağlı üsluba bax", "Посмотрите пять связанных стилей"],
  "Link the vector layer to preview five looks. The original stays unchanged. Select your vector drawing in the library first.": ["Beş üsluba baxmaq üçün vektor qatını bağla. Orijinal dəyişmir. Əvvəl kitabxanadan vektor rəsmini seç.", "Свяжите векторный слой, чтобы увидеть пять стилей. Оригинал не изменится. Сначала выберите векторный рисунок в библиотеке."],
  "Open Style Family": ["Üslub ailəsini aç", "Открыть семейство стилей"],
  "Put the object in a scene": ["Obyekti səhnəyə yerləşdir", "Поместите объект в сцену"],
  "Place it on a saved tile map. Choose the scene style and export the same look to Godot or Phaser.": ["Obyekti saxlanmış xəritəyə qoy. Səhnə üslubunu seç və eyni görünüşü Godot və ya Phaser-ə ixrac et.", "Поместите объект на сохранённую карту. Выберите стиль сцены и экспортируйте тот же вид в Godot или Phaser."],
  "Start with terrain": ["Zəmini qur", "Начните с ландшафта"],
  "Use 32×32 px tiles. For two of your own textures, choose “Start with your own PNGs” in Tileset Creator. Paint and save the map.": ["32×32 piksellik plitələrdən istifadə et. Öz iki teksturanı gətirmək üçün Tileset Creator-da “Öz PNG-lərinlə başla” düyməsini seç. Xəritəni çək və saxla.", "Используйте тайлы 32×32 пикселя. Для двух своих текстур выберите «Начать со своих PNG» в редакторе тайлов. Нарисуйте и сохраните карту."],
  "Add props and a player start": ["Dekor və başlanğıc nöqtəsi əlavə et", "Добавьте декор и точку старта"],
  "Open the saved map, place scenery and mark blocked cells. Use a test avatar or choose a character with Idle and Walk clips.": ["Saxlanmış xəritəni aç, dekoru yerləşdir və bağlı xanaları işarələ. Sınaq fiquru və ya Idle və Walk klipləri olan personaj seç.", "Откройте карту, разместите декор и отметьте непроходимые клетки. Используйте тестового героя или персонажа с клипами Idle и Walk."],
  "Play your scene": ["Səhnəni oyunda yoxla", "Проверьте сцену в игре"],
  "Download the Godot or Phaser ZIP from Scene Editor. Check the route, collisions and scale in the game.": ["Scene Editor-dan Godot və ya Phaser ZIP-i endir. Oyunda yolu, toqquşmaları və ölçünü yoxla.", "Скачайте ZIP для Godot или Phaser из редактора сцен. Проверьте маршрут, столкновения и масштаб в игре."],
  "Choose a character source": ["Personajın mənbəyini seç", "Выберите источник персонажа"],
  "Start with a ready-to-edit template or bring your own views. A flat PNG stays one layer.": ["Redaktə olunan şablon seç və ya öz görünüşlərini gətir. Düz PNG tək qat olaraq qalır.", "Начните с шаблона или добавьте свои ракурсы. Плоский PNG остаётся одним слоем."],
  "Make a short loop": ["Qısa animasiya dövrü yarat", "Сделайте короткий цикл"],
  "Draw one pose, duplicate the frame, and change the second pose. Give both frames the same tag and play the loop.": ["Bir poza çək, kadrın surətini çıxart və ikinci pozanı dəyiş. Hər iki kadra eyni etiket ver və dövrü oynat.", "Нарисуйте позу, дублируйте кадр и измените вторую позу. Дайте кадрам общий тег и воспроизведите цикл."],
  "Export the character": ["Personajı ixrac et", "Экспортируйте персонажа"],
  "Keep an editable project copy. Use Export for a sprite sheet with frame timing, or choose an engine package.": ["Redaktə olunan layihə nüsxəsini saxla. İxracda kadr vaxtları olan sprite sheet və ya oyun mühərriki paketi seç.", "Сохраните редактируемую копию. Экспортируйте лист спрайтов с длительностью кадров или выберите пакет для движка."],
  "Shortcuts and automation": ["Qısayollar və avtomatlaşdırma", "Горячие клавиши и автоматизация"],
  "Start with a small blank canvas. The vector tool opens automatically.": ["Kiçik boş kətandan başla. Vektor aləti avtomatik açılacaq.", "Начните с небольшого пустого холста. Векторный инструмент откроется автоматически."],
  "Create and draw": ["Yarat və çək", "Создать и рисовать"],
  "Choose a canvas from 16 to 512 pixels on each side.": ["Kətanın hər tərəfi 16–512 piksel arasında olmalıdır.", "Длина каждой стороны холста должна быть от 16 до 512 пикселей."],
  "Draw vector shape": ["Vektor forma çək", "Нарисовать векторную форму"],
  "Click to place corners. Click the first point to close the shape, or use Close shape. Use arrow keys and Enter on the canvas to place points by keyboard.": ["Küncləri kliklə yerləşdir. Formanı bağlamaq üçün ilk nöqtəyə kliklə və ya «Formanı bağla» düyməsini bas. Klaviaturada oxlarla hərəkət et, Enter ilə nöqtə qoy.", "Щёлкайте, чтобы ставить углы. Для замыкания нажмите первую точку или «Замкнуть форму». Клавиши со стрелками перемещают курсор, Enter ставит точку."],
  "Next shape color": ["Növbəti formanın rəngi", "Цвет следующей формы"],
  "Close shape": ["Formanı bağla", "Замкнуть форму"],
  "Undo point or shape": ["Nöqtəni və ya formanı geri al", "Отменить точку или форму"],
  "Discard unfinished shape": ["Yarımçıq formanı sil", "Удалить незавершённую форму"],
  "Vector drawing canvas": ["Vektor rəsm kətanı", "Холст векторного рисования"],
  "Save vector layer": ["Vektor qatını saxla", "Сохранить векторный слой"],
  "Drawn shapes": ["Çəkilmiş formalar", "Нарисованные формы"],
  "{shapes} closed · {points} points in current shape": ["{shapes} bağlı forma · cari formada {points} nöqtə", "{shapes} замкнуто · {points} точек в текущей форме"],
  "Scene style": ["Səhnə üslubu", "Стиль сцены"],
  "Selected prop style": ["Seçilmiş obyektin üslubu", "Стиль выбранного объекта"],
  "Use library styles": ["Kitabxanadakı üslubları saxla", "Использовать стили библиотеки"],
  "Follow scene style": ["Səhnənin üslubunu izlə", "Следовать стилю сцены"],
  "Use {style} in this scene": ["{style} üslubunu səhnəyə tətbiq et", "Применить {style} к сцене"],
  "Only linked props without overrides change. Scroll to compare at actual size.": ["Yalnız ayrıca üslub təyin edilməmiş bağlı obyektlər dəyişir. 1× müqayisə üçün yana sürüşdürün.", "Меняются только связанные объекты без отдельного стиля. Прокрутите для сравнения в масштабе 1×."],
  "Linked style palettes": ["Bağlı üslub palitraları", "Палитры связанных стилей"],
  "Set colors once for every linked asset in this project.": ["Bu layihədəki bütün bağlı resursların rəngini bir yerdə seçin.", "Настройте цвета один раз для всех связанных ресурсов проекта."],
  "Linked style": ["Bağlı üslub", "Связанный стиль"],
  "Reset this palette": ["Bu palitranı sıfırla", "Сбросить эту палитру"],
  "Save project palettes": ["Layihə palitralarını saxla", "Сохранить палитры проекта"],
  "Download palette recipe": ["Palitra reseptini endir", "Скачать рецепт палитр"],
  "Load palette recipe": ["Palitra reseptini aç", "Загрузить рецепт палитр"],
  "Project palettes saved.": ["Layihə palitraları saxlanıldı.", "Палитры проекта сохранены."],
  "Palette changes are not saved yet.": ["Palitra dəyişiklikləri hələ saxlanmayıb.", "Изменения палитр ещё не сохранены."],
  "Palette recipe loaded. Save to apply it to this project.": ["Palitra resepti oxundu. Layihəyə tətbiq etmək üçün saxlayın.", "Рецепт загружен. Сохраните его, чтобы применить к проекту."],
  "Choose a valid linked palette recipe.": ["Düzgün bağlı palitra resepti seçin.", "Выберите корректный рецепт связанных палитр."],
  "Project palettes changed elsewhere. Review the current colors and try again.": ["Layihə palitrası başqa yerdə dəyişib. Yeni rəngləri yoxlayıb yenidən cəhd edin.", "Палитры были изменены в другом редакторе. Проверьте текущие цвета и повторите попытку."],
  "A linked style family is approved. Reopen its review before changing project palettes.": ["Bağlı resurs artıq təsdiqlənib. Layihə palitrasından əvvəl onun təsdiqini geri açın.", "Связанный ресурс уже утверждён. Откройте его проверку, прежде чем менять палитры проекта."],
  "Insert midpoint anchor": ["Orta nöqtəyə düyün əlavə et", "Добавить узел в середине"],
  "Remove selected anchor": ["Seçilən düyünü sil", "Удалить выбранный узел"],
  "Anchor changes staged. Apply to update every style.": ["Düyün dəyişiklikləri hazırdır. Bütün üslublara tətbiq et.", "Изменения узлов подготовлены. Примените их ко всем стилям."],
  "The path is too complex to insert another anchor.": ["Kontur daha bir düyün üçün həddən artıq mürəkkəbdir.", "Контур слишком сложен, чтобы добавить ещё один узел."],

  "Import SVG as linked styles": ["SVG-ni bağlı üslublar kimi idxal et", "Импортировать SVG как связанные стили"],
  "Bring a plain SVG drawing. SpriteForge keeps the geometry and assigns new style colors.": ["Sadə SVG rəsm seçin. SpriteForge formanı saxlayır və üslub rənglərini tətbiq edir.", "Выберите простой SVG. SpriteForge сохранит формы и применит цвета стилей."],
  "SVG file": ["SVG faylı", "Файл SVG"],
  "Long edge · px": ["Uzun tərəf · px", "Длинная сторона · px"],
  "SpriteForge keeps editable geometry and supported gradients. Colors are remapped to the five style palettes. Clipping, masks, text and filters are not supported.": ["SpriteForge redaktə olunan həndəsəni və dəstəklənən rəng keçidlərini saxlayır. Rənglər beş üslubun palitrasına uyğunlaşdırılır. Kəsmə, maska, mətn və filtrlər dəstəklənmir.", "SpriteForge сохраняет редактируемую геометрию и поддерживаемые градиенты. Цвета заменяются палитрами пяти стилей. Отсечение, маски, текст и фильтры не поддерживаются."],
  "SVG uses an unsupported gradient. Use a local linear or radial fill with hex-color stops.": ["SVG bu rəng keçidini dəstəkləmir. Fayl daxilində HEX rəngli xətti və ya radiuslu keçid seç.", "Этот градиент SVG не поддерживается. Используйте локальный линейный или радиальный градиент с HEX-цветами."],
  "Import a drawing, edit one shared shape, then download all five styles together.": ["Bir rəsmi idxal et, ortaq formanı dəyiş, sonra beş üslubu birlikdə endir.", "Импортируйте рисунок, измените общую форму и скачайте сразу пять стилей."],
  "Use the included Glass Harbor example instead": ["Əvəzinə Glass Harbor nümunəsini istifadə et", "Использовать пример Glass Harbor"],
  "Supported effects: gradients, clips, masks, Gaussian blur and drop shadows. Simple Inter text becomes editable outlines. Style palettes recolor the source.": ["Dəstəklənir: rəng keçidləri, kəsmə, maska, Qauss bulanıqlığı və kölgə. Sadə Inter yazısı redaktə olunan kontura çevrilir. Üslub palitraları rəngləri uyğunlaşdırır.", "Поддерживаются градиенты, отсечение, маски, размытие по Гауссу и тени. Простой текст Inter преобразуется в контуры. Цвета заменяются палитрами стилей."],
  "The example could not be loaded.": ["Nümunə yüklənmədi.", "Не удалось загрузить пример."],
  "SVG clip, mask or filter uses a feature this importer does not support.": ["SVG-də dəstəklənməyən kəsmə, maska və ya filtr var.", "SVG содержит неподдерживаемое отсечение, маску или фильтр."],
  "SVG text supports single-line Inter Regular labels. Convert other text to paths first.": ["SVG üçün bir sətirlik Inter Regular yazısı dəstəklənir. Başqa yazıları əvvəlcə kontura çevir.", "Поддерживается однострочный текст Inter Regular. Другой текст сначала преобразуйте в контуры."],
  "The editing canvas shows geometry. Check the style previews for rendered effects.": ["Redaktə kətanı formanı göstərir. Effektləri üslub önizləmələrində yoxla.", "Холст показывает контуры. Эффекты видны в предпросмотре стилей."],
  "Import linked styles": ["Bağlı üslubları idxal et", "Импортировать связанные стили"],
  "SVG file exceeds 256 KB.": ["SVG faylı 256 KB-dan böyükdür.", "Файл SVG превышает 256 КБ."],
  "SVG imported as linked styles": ["SVG bağlı üslublar kimi idxal edildi", "SVG импортирован как связанные стили"],
  "This SVG uses features not supported by linked styles.": ["Bu SVG bağlı üslubların dəstəkləmədiyi elementlərdən istifadə edir.", "SVG содержит элементы, которые не поддерживаются связанными стилями."],
  "SVG points exceed the supported canvas range.": ["SVG nöqtələri dəstəklənən kətan sahəsini aşır.", "Точки SVG выходят за допустимые пределы холста."],
  "Choose a valid SVG file.": ["Etibarlı SVG faylı seçin.", "Выберите корректный SVG-файл."],
  "The scaled SVG must be at least 16 px on both sides.": ["Ölçüləndirilmiş SVG hər iki tərəfdə ən az 16 px olmalıdır.", "Масштабированный SVG должен быть не менее 16 пикселей по каждой стороне."],
  "No supported visible vector shapes were found.": ["Dəstəklənən görünən vektor forması tapılmadı.", "Поддерживаемые видимые векторные формы не найдены."],

  "Apply or discard the current shape changes first.": ["Əvvəlcə bu forma dəyişikliklərini tətbiq et və ya ləğv et.", "Сначала примените или отмените изменения текущей формы."],
  "Discard shape changes": ["Forma dəyişikliklərini ləğv et", "Отменить изменения формы"],
  "Style rendering upgraded.": ["Üslub renderi yeniləndi.", "Рендер стилей обновлён."],
  "Path node": ["Vektor düyünü", "Узел контура"],
  "Whole shape": ["Bütöv forma", "Вся форма"],
  "Curve handle {number} ({command})": ["Əyri tutacağı {number} ({command})", "Ручка кривой {number} ({command})"],
  "Endpoint {number} ({command})": ["Düyün {number} ({command})", "Конечная точка {number} ({command})"],
  "Select or drag any endpoint or curve handle. Arrow keys move the selected node; click the shape to move it as a whole.": ["Düyünü və ya əyri tutacağını seçib sürüşdürün. Oxlar seçilən nöqtəni, formaya klik isə bütöv formanı hərəkət etdirməyə imkan verir.", "Выберите или перетащите точку или ручку кривой. Стрелки двигают точку; нажмите на саму форму, чтобы переместить её целиком."],
  "Download all styles": ["Bütün üslubları endir", "Скачать все стили"],
  "Upgrade style rendering": ["Üslub renderini yenilə", "Обновить рендер стилей"],

  "Style Family": ["Bağlı üslublar", "Связанные стили"],
  "Linked vector styles": ["Bağlı vektor üslubları", "Связанные векторные стили"],
  "Link styles from this drawing": ["Bu rəsmdən bağlı üslublar yarat", "Связать стили из рисунка"],
  "Creates a new asset using the same vector shapes. The original stays unchanged.": ["Eyni vektor formaları ilə yeni resurs yaradır. Orijinal dəyişmir.", "Создаёт новый ресурс с теми же векторными формами. Оригинал не изменится."],
  "Create linked styles": ["Bağlı üslublar yarat", "Создать связанные стили"],
  "Move a shared shape once. Every style uses the updated shape.": ["Formanı bir dəfə dəyişin. Bütün üslublar dəyişən formanı istifadə edir.", "Измените общую форму один раз. Она обновится во всех стилях."],
  "Shared artwork": ["Ortaq rəsm", "Общий рисунок"],
  "Layer and shape": ["Qat və forma", "Слой и форма"],
  "Drag a shape or its round endpoint. Use arrow keys or enter pixel offsets.": ["Formanı və ya dairəvi uc nöqtəsini sürüşdürün. Ox düymələri və ya piksel dəyərləri də işləyir.", "Перетащите форму или её круглую конечную точку. Можно использовать стрелки или ввести смещения."],
  "Endpoint X offset": ["Uc nöqtəsi: X", "Конечная точка: X"],
  "Endpoint Y offset": ["Uc nöqtəsi: Y", "Конечная точка: Y"],
  "Horizontal offset": ["Üfüqi sürüşdürmə", "Смещение по горизонтали"],
  "Vertical offset": ["Şaquli sürüşdürmə", "Смещение по вертикали"],
  "Style previews": ["Üslub önizləmələri", "Предпросмотр стилей"],
  "Apply shape edit": ["Forma dəyişikliyini tətbiq et", "Применить изменение формы"],
  "Reset offsets": ["Sürüşdürməni sıfırla", "Сбросить смещения"],
  "Set active style": ["Aktiv üslub et", "Сделать стиль активным"],
  "Color role": ["Rəng rolu", "Цветовая роль"],
  "Reshape endpoint": ["Uc nöqtəsini dəyiş", "Изменить конечную точку"],
  "Shape updated in every style.": ["Forma bütün üslublarda yeniləndi.", "Форма обновилась во всех стилях."],
  "Active style updated.": ["Aktiv üslub yeniləndi.", "Активный стиль обновлён."],
  "Open editable raster copy": ["Redaktə olunan piksel nüsxəsini aç", "Открыть редактируемую растровую копию"],
  "Editable raster copy opened.": ["Redaktə olunan piksel nüsxəsi açıldı.", "Открыта редактируемая растровая копия."],
  "Paint or animate the selected style in a separate copy. It keeps the layers but does not follow changes to the linked styles.": ["Seçilmiş üslubu ayrıca nüsxədə çəkin və ya animasiya edin. Qatlar qalır, amma nüsxə bağlı üslublardakı dəyişiklikləri izləmir.", "Рисуйте или анимируйте выбранный стиль в отдельной копии. Слои сохраняются, но правки связанных стилей не переносятся."],
  "Linked style raster copy": ["Bağlı üslubun piksel nüsxəsi", "Растровая копия связанного стиля"],
  "Compare linked styles on map": ["Üslubları xəritədə müqayisə et", "Сравнить стили на карте"],
  "Same map at 1×": ["Eyni xəritə, 1× ölçüdə", "Та же карта в масштабе 1×"],
  "Only linked props change. Scroll to compare the same area without scaling.": ["Yalnız bağlı üslublu dekorlar dəyişir. Ölçünü dəyişmədən eyni ərazini müqayisə etmək üçün yana sürüşdürün.", "Меняются только связанные объекты. Прокрутите, чтобы сравнить одну область без масштабирования."],
  "Place a linked-style prop in the comparison area.": ["Müqayisə sahəsinə bağlı üslublu dekor yerləşdirin.", "Поместите объект со связанным стилем в область сравнения."],
  "Project style recipes": ["Layihənin üslub reseptləri", "Рецепты стилей проекта"],
  "Edit this asset’s style finish": ["Bu resursun üslub detallarını dəyiş", "Настроить отделку этого объекта"],
  "This asset’s style finish": ["Bu resursun üslub detalları", "Отделка стиля этого объекта"],
  "These settings affect one look of this asset. Shared shapes stay linked. Leave a field empty to inherit the project setting.": ["Bu ayarlar yalnız bu resursun seçilmiş görünüşünü dəyişir. Ortaq formalar bağlı qalır. Layihə ayarını istifadə etmək üçün sahəni boş saxlayın.", "Настройки меняют только выбранный вид этого объекта. Общая геометрия сохраняется. Оставьте поле пустым, чтобы использовать настройку проекта."],
  "Save a color and finish recipe for one style. It applies to every linked asset in this project, unless an asset overrides a finish setting.": ["Bir üslub üçün rəng və görünüş resepti saxlayın. Fərdi ayarı olmayan bütün bağlı resurslara tətbiq olunur.", "Сохраните рецепт цвета и отделки одного стиля. Он применяется ко всем связанным объектам без локальных переопределений."],
  "Outline at 64 px": ["Kontur qalınlığı (64 px-də)", "Толщина обводки при 64 px"],
  "Shadow strength": ["Kölgənin gücü", "Интенсивность тени"],
  "Texture strength": ["Teksturanın gücü", "Интенсивность текстуры"],
  "Recipe name": ["Reseptin adı", "Имя рецепта"],
  "Save this asset’s finish": ["Bu resursun ayarlarını saxla", "Сохранить отделку объекта"],
  "Apply project recipe": ["Resepti layihəyə tətbiq et", "Применить рецепт к проекту"],
  "Clear finish overrides": ["Fərdi ayarları təmizlə", "Сбросить переопределения отделки"],
  "Download style recipe": ["Üslub reseptini endir", "Скачать рецепт стиля"],
  "Load style recipe": ["Üslub reseptini yüklə", "Загрузить рецепт стиля"],
  "Back to linked styles": ["Bağlı üslublara qayıt", "Вернуться к связанным стилям"],
  "Style settings saved.": ["Üslub ayarları saxlandı.", "Настройки стиля сохранены."],
  "Choose a valid style recipe.": ["Düzgün üslub resepti seçin.", "Выберите допустимый рецепт стиля."],
  "Recipe loaded. Apply to save it to this project.": ["Resept yükləndi. Layihədə saxlamaq üçün tətbiq edin.", "Рецепт загружен. Примените его, чтобы сохранить в проекте."],
  "Apply the project recipe before downloading.": ["Endirməzdən əvvəl resepti layihəyə tətbiq edin.", "Перед скачиванием примените рецепт к проекту."],
  "Finish now inherits defaults. Save to apply.": ["İlkin ayarlar seçildi. Tətbiq etmək üçün saxlayın.", "Выбраны настройки по умолчанию. Сохраните изменения."],
  "Project changed. Review the current style settings and retry.": ["Layihə dəyişib. Cari üslub ayarlarına baxıb yenidən sınayın.", "Проект изменился. Проверьте текущие настройки стиля и повторите попытку."],
  "Edit linked geometry in Style Family, not with raster or timeline tools.": ["Bağlı formanı “Bağlı üslublar” panelində dəyişin.", "Изменяйте связанную форму в панели «Связанные стили»."],

  "Imported demo sample (AI-generated original)": ["İdxal edilmiş demo nümunəsi (əsli AI ilə çəkilib)", "Импортированный демо-образец (оригинал создан ИИ)"],
  "Generated locally from a SpriteForge recipe": ["SpriteForge resepti ilə yerli yaradılıb", "Создано локально из рецепта SpriteForge"],
  "This bundled illustration is not a local generator result.": ["Bu hazır nümunə yerli generatorun nəticəsi deyil.", "Этот готовый образец не является результатом локального генератора."],
  "Authored player anchor must be a valid normalized point": ["Personajın təyin edilmiş bağlanma nöqtəsi düzgün normallaşdırılmış koordinat olmalıdır.", "Заданная точка привязки персонажа должна быть корректной нормализованной точкой."],
  "Authored player anchor must align to native whole pixels": ["Personajın təyin edilmiş bağlanma nöqtəsi tam yerli pikselə uyğun gəlməlidir.", "Заданная точка привязки персонажа должна совпадать с целым исходным пикселем."],
  "Authored player anchor needs every linked cardinal view available": ["Təyin edilmiş bağlanma nöqtəsi üçün bütün bağlı dörd istiqamət əlçatan olmalıdır.", "Заданная точка привязки требует наличия всех четырёх связанных направлений."],
  "Authored player anchors must match in all four directional views": ["Personajın bağlanma nöqtələri dörd istiqamətdə eyni olmalıdır.", "Заданные точки привязки персонажа должны совпадать во всех четырёх направлениях."],
  "Use sprite anchor": ["Spraytın bağlanma nöqtəsini istifadə et", "Использовать точку привязки спрайта"],
  "Use the reviewed sprite anchor for placement. Leave unchecked for the legacy visible-feet anchor.": ["Yerləşdirmə üçün yoxlanmış sprayt bağlanma nöqtəsini istifadə et. Əvvəlki görünən ayaq nöqtəsi üçün seçimi boş saxla.", "Используйте проверенную точку привязки спрайта для размещения. Оставьте флажок снятым для прежней точки по видимым ступням."],
  "Player directions": ["Personajın istiqamətləri", "Направления персонажа"],
  "Default four or single view": ["Standart dörd və ya bir görünüş", "Стандарт: четыре или один ракурс"],
  "Eight directions": ["Səkkiz istiqamət", "Восемь направлений"],
  "Eight directions use all linked views, including four diagonal Idle and Walk clips.": ["Səkkiz istiqamətdə bütün bağlı görünüşlər, o cümlədən dörd diaqonal dayanma və yeriş klipi istifadə olunur.", "Восемь направлений используют все связанные ракурсы, включая четыре диагональных клипа ожидания и ходьбы."],
  "Eight directions require eight linked Idle and Walk views with matching native size and anchor.": ["Səkkiz istiqamət üçün eyni yerli ölçüyə və bağlanma nöqtəsinə malik səkkiz bağlı dayanma və yeriş görünüşü lazımdır.", "Требуются восемь связанных ракурсов ожидания и ходьбы с одинаковым исходным размером и точкой привязки."],
  "Eight directions linked. Press E to Dig in the exported scene.": ["Səkkiz istiqamət bağlıdır. İxrac edilmiş səhnədə qazmaq üçün E düyməsini bas.", "Связаны восемь направлений. В экспортированной сцене нажмите E для копания."],
  "Eight directions linked for Idle and Walk.": ["Dayanma və yeriş üçün səkkiz istiqamət bağlıdır.", "Связаны восемь направлений ожидания и ходьбы."],
  "Eight-direction playback requires eight distinct linked Idle and Walk views with identical native canvas and integer anchor": ["Səkkiz istiqamətli oynatma üçün eyni yerli kanvası və tam piksel bağlanma nöqtəsi olan səkkiz fərqli bağlı dayanma və yeriş görünüşü lazımdır.", "Для восьми направлений нужны восемь различных связанных ракурсов с одинаковым исходным холстом и целочисленной точкой привязки."],
  "Authored player anchors must match in all eight directional views": ["Personajın təyin edilmiş bağlanma nöqtəsi səkkiz istiqamətdə eyni olmalıdır.", "Заданные точки привязки персонажа должны совпадать во всех восьми ракурсах."],
  "Vertical walk scale (optional)": ["Şaquli yeriş miqyası (istəyə bağlı)", "Вертикальный масштаб ходьбы (необязательно)"],
  "With an explicit walk speed, 0.5 halves ground movement on screen Y for a 30° camera. Leave blank for equal movement.": ["Yeriş sürəti təyin ediləndə 0,5 miqyas 30° kamera üçün ekranın Y oxunda yerüstü hərəkəti yarıya endirir. Bərabər hərəkət üçün boş saxla.", "При заданной скорости масштаб 0,5 вдвое сокращает движение по экранной оси Y для камеры 30°. Для равного движения оставьте поле пустым."],
  "Enter a vertical walk scale from 0.25 to 1, or leave it blank.": ["0,25–1 aralığında şaquli yeriş miqyası daxil et və ya boş saxla.", "Введите вертикальный масштаб ходьбы от 0,25 до 1 или оставьте поле пустым."],
  "Walk projection Y requires an explicit walk speed": ["Şaquli yeriş miqyası üçün yeriş sürətini təyin etmək lazımdır.", "Для вертикального масштаба требуется заданная скорость ходьбы."],
  "Native field action pilot": ["Torpaq əməliyyatları pilotu", "Пилот обработки почвы"],
  "Face down or right on nominated soil cells. E digs; R waters. Carry must be disabled. Changes happen at the authored contact frame only.": ["Seçilmiş torpaq xanalarında önə və ya sağa baxın. E ilə belləyin, R ilə sulayın. Daşıma söndürülməlidir. Dəyişiklik yalnız animasiyanın təmas kadrında baş verir.", "Смотрите вниз или вправо на выбранных клетках почвы. E — перекопать, R — полить. Перенос отключён. Изменение только на кадре контакта."],
  "Direction choice is not applied yet. Apply field configuration to update the scene.": ["İstiqamət seçimi hələ tətbiq edilməyib. Səhnəni yeniləmək üçün əkin konfiqurasiyasını tətbiq edin.", "Выбор направления ещё не применён. Примените настройки поля, чтобы обновить сцену."],
  "Cultivation overlay must exactly match the native authored world pixels, translated only": ["Əkin örtüyü orijinal dünya pikselləri ilə tam eyni olmalıdır; yalnız yerini dəyişmək olar.", "Слой выращивания должен точно совпадать с исходными пикселями мира; разрешён только перенос."],
  "Cultivation overlay requires a native actor root within the target cell": ["Əkin örtüyü personajın dayaq nöqtəsinin hədəf xana daxilində olmasını tələb edir.", "Для слоя выращивания опорная точка персонажа должна быть внутри целевой клетки."],
  "Cultivation overlay has pixels outside the exact translated world artwork": ["Əkin örtüyündə dəqiq köçürülmüş dünya şəklindən kənar əlavə piksellər var.", "В слое выращивания есть лишние пиксели за пределами точно перенесённого рисунка."],
  "Cultivation world pixels must retain a transparent four-pixel tile perimeter": ["Əkin pikselləri plitənin dörd piksellik şəffaf kənarını saxlamalıdır.", "Пиксели выращивания должны сохранять прозрачную границу плитки в четыре пикселя."],
  "Cultivation requires the explicit three-facing native field mode": ["Əkin və yığım üçün üç istiqamətli əkin rejimini seçin.", "Для посадки и сбора выберите режим поля с тремя направлениями."],
  "Cultivation ripe cells must be a unique explicit subset of field cells": ["Yetişmiş xanalar seçilmiş əkin xanalarına daxil olmalı və təkrarlanmamalıdır.", "Спелые клетки должны быть уникальными выбранными клетками поля."],
  "Cultivation requires distinct native soil, seed and crop assets": ["Torpaq, toxum və məhsul üçün fərqli yerli assetlər seçin.", "Выберите разные исходные ресурсы почвы, семян и урожая."],
  "Cultivation requires the native settled seed and planted crop artwork": ["Əkin və yığım üçün animasiyadakı yerə düşmüş toxum və yetişmiş məhsul görüntüsü lazımdır.", "Для выращивания нужны исходные изображения упавших семян и спелого растения из анимации."],
  "Enable native planting and harvest": ["Əkin və məhsul yığımını aktiv et", "Включить посадку и сбор урожая"],
  "Face down and move to the exact seed or crop contact position. T plants dug soil; H harvests chosen ripe crops. No auto-movement, automatic crop growth or inventory.": ["Önə baxıb toxum və ya məhsulun dəqiq təmas nöqtəsinə yaxınlaşın. T bellənmiş torpağa əkir; H seçilmiş yetişmiş məhsulu yığır. Avtomatik hərəkət, avtomatik böyümə və inventar yoxdur.", "Смотрите вниз и подойдите к точке контакта с семенами или урожаем. T сажает на вскопанную почву; H собирает выбранные спелые растения. Нет автоперемещения, автоматического роста и инвентаря."],
  "Planted seed overlay": ["Əkilmiş toxum örtüyü", "Слой посаженных семян"],
  "Ripe crop overlay": ["Yetişmiş məhsul örtüyü", "Слой спелого урожая"],
  "Initially ripe cells (optional; one-based)": ["Əvvəlcədən yetişmiş xanalar (istəyə bağlı; 1-dən)", "Изначально спелые клетки (необязательно; с 1)"],
  "Ripe cells must belong to the selected field cells; blank means planting only. Use independent sparse 32 px overlays. Preview checks exact pixels and contact.": ["Yetişmiş xanalar seçilmiş əkin xanalarına daxil olmalıdır; boş sahə yalnız əkin üçündür. Müstəqil, az pikselli 32 px örtükləri seçin. Önizləmə təması və pikselləri yoxlayır.", "Спелые клетки входят в выбранные клетки поля; пустое поле только для посадки. Выбирайте независимые разреженные слои 32 пкс. Предпросмотр проверяет пиксели и контакт."],
  "Choose a cultivation overlay": ["Əkin örtüyünü seçin", "Выберите слой выращивания"],
  "Applying two field directions removes the optional cultivation configuration; assets stay unchanged.": ["İki istiqaməti tətbiq etdikdə əlavə əkin və yığım konfiqurasiyası silinir; assetlər dəyişmir.", "Применение двух направлений удаляет дополнительные настройки выращивания; ресурсы не изменяются."],
  "Native front Plant and Harvest available. Preview verifies actual contact.": ["Ön istiqamətdə əkin və yığım mövcuddur. Önizləmə faktiki piksel təmasını yoxlayır.", "Доступны посадка и сбор во фронтальном ракурсе. Предпросмотр проверяет фактический контакт."],
  "Planting and harvest unavailable: authored front clips, contact events and editable layers are required.": ["Əkin və yığım mövcud deyil: ön istiqamət animasiyaları, təmas hadisələri və redaktə olunan laylar lazımdır.", "Посадка и сбор недоступны: нужны авторские фронтальные клипы, события контакта и редактируемые слои."],
  "Cultivation choice is not applied yet. Apply field configuration to update the scene.": ["Əkin və yığım seçimi hələ tətbiq edilməyib. Səhnəni yeniləmək üçün əkin konfiqurasiyasını tətbiq edin.", "Выбор выращивания ещё не применён. Примените настройки поля, чтобы обновить сцену."],
  "Planting and harvest require matching authored front clips.": ["Əkin və yığım ön istiqamətin uyğun animasiyalarını tələb edir.", "Для посадки и сбора нужны соответствующие авторские фронтальные клипы."],
  "Choose distinct soil, seed and crop assets.": ["Torpaq, toxum və məhsul üçün fərqli assetlər seçin.", "Выберите разные ресурсы почвы, семян и урожая."],
  "Initially ripe cells must be unique nominated field cells.": ["Əvvəlcədən yetişmiş xanalar seçilmiş əkin xanalarından olmalı və təkrarlanmamalıdır.", "Изначально спелые клетки должны быть уникальными выбранными клетками поля."],
  "Field directions": ["Əkin istiqamətləri", "Направления обработки поля"],
  "Front and right": ["Ön və sağ", "Вперёд и вправо"],
  "Face down, left or right on nominated soil cells. E digs; R waters. Carry must be disabled. Changes happen at the authored contact frame only.": ["Seçilmiş torpaq xanalarında önə, sola və ya sağa baxın. E ilə belləyin, R ilə sulayın. Daşıma söndürülməlidir. Dəyişiklik yalnız animasiyanın təmas kadrında baş verir.", "Смотрите вниз, влево или вправо на выбранных клетках почвы. E — перекопать, R — полить. Перенос отключён. Изменение только на кадре контакта."],
  "Three field directions available. Preview verifies actual native contact.": ["Üç əkin istiqaməti mövcuddur. Önizləmə faktiki piksel təmasını yoxlayır.", "Доступны три направления обработки. Предпросмотр проверяет фактический контакт пикселей."],
  "Left field actions unavailable: matching authored left Dig and Water clips with contact events are required.": ["Sola əkin əməliyyatları mövcud deyil: təmas hadisəli, sola uyğun belləmə və sulama animasiyaları lazımdır.", "Обработка влево недоступна: нужны соответствующие клипы копания и полива влево с событиями контакта."],
  "Selected field directions require matching authored Dig and Water clips.": ["Seçilmiş əkin istiqamətləri uyğun belləmə və sulama animasiyalarını tələb edir.", "Для выбранных направлений нужны соответствующие клипы копания и полива."],
  "Dug soil tile": ["Bellənmiş torpaq plitəsi", "Плитка вскопанной почвы"],
  "Wet soil tile": ["Nəm torpaq plitəsi", "Плитка влажной почвы"],
  "Field cells (column,row; one-based)": ["Əkin xanaları (sütun,sətir; 1-dən)", "Клетки поля (столбец,строка; с 1)"],
  "Use semicolons between cells. Only unobstructed, complete soil tiles are valid. Preview checks compatibility.": ["Xanaları nöqtəli vergüllə ayırın. Yalnız maneəsiz tam torpaq plitələri keçərlidir. Önizləmə uyğunluğu yoxlayır.", "Разделяйте клетки точкой с запятой. Только свободные полные плитки почвы. Предпросмотр проверяет совместимость."],
  "Apply field configuration": ["Əkin konfiqurasiyasını tətbiq et", "Применить настройки поля"],
  "Disable field actions": ["Əkin əməliyyatlarını söndür", "Отключить обработку поля"],
  "Choose a soil tile": ["Torpaq plitəsi seçin", "Выберите плитку почвы"],
  "Field configuration active; preview validates named cells and soil tiles.": ["Əkin konfiqurasiyası aktivdir; önizləmə xanaları və plitələri yoxlayır.", "Настройки поля активны; предпросмотр проверяет клетки и плитки."],
  "Select two native 32 px soil tiles and nominate field cells.": ["İki yerli 32 px torpaq plitəsi və əkin xanalarını seçin.", "Выберите две исходные плитки 32 пкс и клетки поля."],
  "Field needs a supported actor, authored anchor, explicit movement and no carry.": ["Əkin üçün uyğun personaj, dayaq nöqtəsi, təyin edilmiş hərəkət və daşımanın söndürülməsi tələb olunur.", "Нужны подходящий персонаж, опорная точка, заданное движение и отключённый перенос."],
  "Choose both soil tiles and enter valid one-based cell coordinates.": ["Hər iki torpaq plitəsini və 1-dən başlayan düzgün xana koordinatlarını seçin.", "Выберите обе плитки и корректные координаты клеток с 1."],
  "Field plot": ["Əkin xanası", "Клетка поля"],
  "Native object carry pilot": ["Əşya daşıma pilotu", "Пилот переноса предмета"],
  "Carry directions": ["Daşıma istiqamətləri", "Направления переноса"],
  "Front only": ["Yalnız ön", "Только вперёд"],
  "Front, left and right": ["Ön, sol və sağ", "Вперёд, влево и вправо"],
  "Press F at the exact approach point. Carry down, left or right. Put down to change the world object orientation; only that orientation can pick it up again.": ["Dəqiq yaxınlaşma nöqtəsində F basın. Ön, sol və ya sağ istiqamətdə daşıyın. Yerə qoyanda əşyanın istiqaməti dəyişir; təkrar götürmə yalnız həmin istiqamətdə mümkündür.", "Нажмите F в точке подхода. Переносите вниз, влево или вправо. При опускании ориентация предмета меняется; повторное поднятие возможно только в этом направлении."],
  "Native object carry (front pilot)": ["Əşya daşıma (ön görünüş pilotu)", "Перенос предмета (фронтальный пилот)"],
  "Choose a placed, non-colliding prop matching the authored held object. Press F to pick it up or put it down. This pilot carries only while facing down.": ["Əldəki əşya ilə uyğun, toqquşmasız yerləşdirilmiş obyekt seçin. Götürmək və yerə qoymaq üçün F düyməsini basın. Pilot yalnız ön (aşağı) istiqamətdə daşıyır.", "Выберите размещённый предмет без коллизии, совпадающий с удерживаемым объектом. Нажмите F для поднятия или опускания. Пилот переносит предмет только в направлении вниз."],
  "Carry object": ["Daşınacaq əşya", "Переносимый предмет"],
  "No carry object": ["Daşınacaq əşya yoxdur", "Без переносимого предмета"],
  "Carry object unavailable": ["Daşınacaq əşya əlçatan deyil", "Переносимый предмет недоступен"],
  "Carry speed (px/s)": ["Daşıma sürəti (px/s)", "Скорость переноса (пкс/с)"],
  "The selected prop must exactly match the authored crate. The preview validates this.": ["Seçilmiş əşya animasiyadakı yeşiklə pikselədək uyğun olmalıdır. Önbaxış bunu yoxlayır.", "Выбранный предмет должен точно совпадать с ящиком в анимации. Предпросмотр проверяет это."],
  "Carry needs eight directions, the sprite anchor, walk speed and vertical walk scale.": ["Daşıma üçün səkkiz istiqamət, sprite dayaq nöqtəsi, yeriş sürəti və şaquli yeriş miqyası tələb olunur.", "Для переноса нужны восемь направлений, якорь спрайта, скорость и вертикальный масштаб ходьбы."],
  "Enter a carry speed from 1 to the walk speed.": ["Daşıma sürətini 1-dən yeriş sürətinədək daxil edin.", "Введите скорость переноса от 1 до скорости ходьбы."],
  "Run speed (px/s, optional)": ["Qaçış sürəti (px/s, istəyə bağlı)", "Скорость бега (пкс/с, необязательно)"],
  "Set a reviewed run speed greater than walking speed. Hold Shift while moving to run. Leave blank to disable running.": ["Yerişdən yüksək, yoxlanmış qaçış sürəti təyin edin. Hərəkət zamanı qaçmaq üçün Shift düyməsini saxlayın. Qaçışı söndürmək üçün boş buraxın.", "Задайте проверенную скорость бега выше скорости ходьбы. Удерживайте Shift, чтобы бежать. Оставьте пустым для отключения бега."],
  "Enter a run speed from 1 to 512 px/s, or leave it blank.": ["Qaçış sürətini 1–512 px/s aralığında daxil edin və ya boş buraxın.", "Введите скорость бега от 1 до 512 пкс/с или оставьте поле пустым."],
  "Running requires a run speed greater than an explicit walk speed.": ["Qaçış sürəti təyin edilmiş yeriş sürətindən yüksək olmalıdır.", "Скорость бега должна превышать явно заданную скорость ходьбы."],
  "Running requires eight directions and a run speed greater than an explicit walk speed.": ["Qaçış üçün səkkiz istiqamət və təyin edilmiş yeriş sürətindən yüksək qaçış sürəti tələb olunur.", "Для бега нужны восемь направлений и скорость бега выше явно заданной скорости ходьбы."],
  "Walk speed (px/s, optional)": ["Yeriş sürəti (px/s, istəyə bağlı)", "Скорость ходьбы (пкс/с, необязательно)"],
  "Leave blank for the engine default. Set a reviewed native speed to match the same walking animation in Godot and Phaser.": ["Mühərrikin standart sürəti üçün boş saxla. Godot və Phaser-də eyni yeriş animasiyasına uyğun yoxlanmış yerli sürət təyin et.", "Оставьте пустым для стандартной скорости движка. Задайте проверенную исходную скорость, чтобы согласовать анимацию ходьбы в Godot и Phaser."],
  "Enter a walk speed from 1 to 512 px/s, or leave it blank.": ["1–512 px/s yeriş sürəti daxil et və ya sahəni boş saxla.", "Введите скорость ходьбы от 1 до 512 пкс/с или оставьте поле пустым."],
  "Scene player": ["Oyunçu personajı", "Персонаж игрока"],
  "Test avatar": ["Sınaq personajı", "Тестовый персонаж"],
  "Choose a library sprite with Idle and Walk clips. This uses the selected view, not a four-direction set.": ["Kitabxanadan Idle və Walk klipləri olan sprit seçin. Dörd istiqamət dəsti yox, seçilmiş görünüş istifadə olunur.", "Выберите спрайт из библиотеки с клипами Idle и Walk. Используется выбранный ракурс, а не набор из четырёх направлений."],
  "Choose a library sprite with Idle and Walk clips.": ["Kitabxanadan dayanma və gediş klipləri olan sprit seçin.", "Выберите спрайт из библиотеки с клипами Idle и Walk."],
  "Four directions linked for Idle and Walk.": ["Dayanma və gediş dörd istiqamətdə bağlıdır.", "Для Idle и Walk связаны четыре направления."],
  "Four directions linked. Press E to Dig in the exported scene.": ["Dörd istiqamət bağlıdır. İxrac olunan səhnədə qazmaq üçün E düyməsini basın.", "Связаны четыре направления. В экспортированной сцене нажмите E, чтобы копать."],
  "This sprite uses a single Idle and Walk view.": ["Bu sprit dayanma və gediş üçün bir görünüş istifadə edir.", "Этот спрайт использует один ракурс для Idle и Walk."],
  "Download Phaser scene ZIP": ["Phaser səhnə ZIP-ni endir", "Скачать ZIP сцены Phaser"],
  "Phaser runs in a browser. Extract the ZIP, run node serve.mjs in the extracted folder, then open the local address it prints.": ["Phaser brauzerdə işləyir. ZIP-i açın, həmin qovluqda node serve.mjs əmrini çalışdırın və çıxan yerli ünvanı açın.", "Phaser работает в браузере. Распакуйте ZIP, запустите node serve.mjs в этой папке и откройте выведенный локальный адрес."],
  "Phaser ZIP downloaded.": ["Phaser ZIP endirildi.", "ZIP Phaser скачан."],
  "Phaser export needs a map saved in Tileset Creator. Save or import a 32px map there first.": ["Phaser ixracı üçün Tileset Creator-da saxlanmış xəritə lazımdır. Orada 32 piksellik xəritəni saxlayın və ya idxal edin.", "Для экспорта Phaser нужна карта из Tileset Creator. Сохраните или импортируйте там карту с тайлами 32 пикселя."],
  "This tile fills the areas you paint (for example, a path).": ["Bu tayl çəkdiyiniz sahələri, məsələn, yolu doldurur.", "Этот тайл заполняет участки, которые вы рисуете, например дорожку."],
  "This tile fills everything around the painted areas (for example, grass).": ["Bu tayl çəkilən sahələrin ətrafını, məsələn, ot örtüyünü doldurur.", "Этот тайл заполняет пространство вокруг нарисованных участков, например траву."],
  "No PNG selected.": ["PNG seçilməyib.", "PNG не выбран."],
  "Optional and off by default. Only the outermost pixels change. Review both versions before saving or downloading.": ["İstəyə bağlıdır və standart olaraq sönülüdür. Yalnız ən kənardakı piksellər dəyişir. Saxlamadan və ya endirmədən əvvəl hər iki versiyaya baxın.", "Необязательно и по умолчанию отключено. Меняются только крайние пиксели. Проверьте обе версии перед сохранением или скачиванием."],
  "{file} is not a PNG. Choose a PNG file.": ["{file} PNG deyil. PNG faylı seçin.", "{file} — не PNG. Выберите файл PNG."],
  "{file} is {width} × {height} px. This tile must be 32 × 32 px.": ["{file} {width} × {height} pikseldir. Bu tayl 32 × 32 piksel olmalıdır.", "{file}: {width} × {height} пикс. Нужен тайл 32 × 32 пикс."],
  "{file} exceeds 32 KB. Export it again without extra PNG metadata.": ["{file} 32 KB-dan böyükdür. Əlavə PNG metadatası olmadan yenidən ixrac edin.", "{file} больше 32 КБ. Экспортируйте заново без дополнительных метаданных PNG."],
  "{file} could not be decoded as a PNG. Export it again.": ["{file} PNG kimi oxunmadı. Yenidən ixrac edin.", "Не удалось прочитать {file} как PNG. Экспортируйте файл заново."],
  "Checking {file}…": ["{file} yoxlanılır…", "Проверяется {file}…"],
  "{file} · 32 × 32 px · PNG ready": ["{file} · 32 × 32 piksel · PNG hazırdır", "{file} · 32 × 32 пикс. · PNG готов"],
  "Make the opposite edges match in your image editor, or turn on optional edge repair and review the result.": ["Şəkil redaktorunda qarşı kənarları uyğunlaşdırın, yaxud istəyə bağlı kənar düzəlişini aktiv edib nəticəyə baxın.", "Совместите противоположные края в редакторе или включите исправление краёв и проверьте результат."],
  "Fill all transparent pixels and export both tiles as opaque PNGs.": ["Bütün şəffaf pikselləri doldurun və hər iki taylı şəffaf olmayan PNG kimi ixrac edin.", "Заполните все прозрачные пиксели и экспортируйте оба тайла как непрозрачные PNG."],
  "Reduce the combined palette to 64 colors or fewer and upload again.": ["Birgə palitranı 64 və ya daha az rəngə endirib yenidən yükləyin.", "Сократите общую палитру до 64 цветов и загрузите заново."],
  "Choose two different tiles: one for painted areas and one for the background.": ["İki fərqli tayl seçin: biri çəkilən sahələr, digəri fon üçün.", "Выберите два разных тайла: один для рисуемых участков, второй для фона."],
  "Continuous path overlay": ["Əyri cığır qatı", "Растровый слой кривой тропы"],
  "Use a saved path raster at the exact map size. It is placed above terrain and below props and players. It does not change the tilemap or collision.": ["Xəritə ilə tam eyni ölçüdə saxlanmış cığır rastrından istifadə edin. Qat zəminin üstündə, obyektlərin və oyunçuların altında yerləşir. Tayl xəritəsi və toqquşma dəyişmir.", "Используйте сохранённый растр тропы точно по размеру карты. Он находится над землёй и под объектами и игроками. Тайловая карта и столкновения не меняются."],
  "Saved path raster": ["Saxlanmış cığır rastrı", "Сохранённый растр тропы"],
  "Path raster layer": ["Cığırın rastr qatı", "Растровый слой тропы"],
  "No path overlay": ["Cığır qatı yoxdur", "Без слоя тропы"],
  "Unavailable path source": ["Cığır mənbəyi əlçatan deyil", "Источник тропы недоступен"],
  "Unavailable path layer": ["Cığır qatı əlçatan deyil", "Слой тропы недоступен"],
  "Hidden raster layer": ["Gizli rastr qatı", "Скрытый растровый слой"],
  "Path source or layer is no longer available. Remove or replace it before saving.": ["Cığır mənbəyi və ya qatı artıq mövcud deyil. Saxlamazdan əvvəl silin və ya dəyişdirin.", "Источник или слой тропы больше недоступен. Удалите или замените перед сохранением."],
  "Selected path layer is hidden in its source asset. No path pixels will appear.": ["Seçilmiş cığır qatı mənbə resursunda gizlidir. Cığır pikselləri görünməyəcək.", "Выбранный слой скрыт в исходном ресурсе. Пиксели тропы не будут отображаться."],
  "Native size: {size}. The selected layer follows source edits.": ["Əsl ölçü: {size}. Seçilmiş qat mənbə düzəlişlərini əks etdirir.", "Исходный размер: {size}. Выбранный слой отражает изменения источника."],
  "Choose one path layer or leave the overlay empty.": ["Bir cığır qatı seçin və ya boş saxlayın.", "Выберите один слой тропы или оставьте его пустым."],
  "Save a continuous path at the exact scene size: {size}.": ["Əyri cığırı dəqiq səhnə ölçüsündə saxlayın: {size}.", "Сохраните кривую тропу точно по размеру сцены: {size}."],
  "Choose a saved path asset with a path raster layer.": ["Cığırın rastr qatı olan saxlanmış resursu seçin.", "Выберите сохранённый ресурс тропы с растровым слоем."],
  "Scene Editor": ["Səhnə redaktoru", "Редактор сцен"],
  "Terrain workflow": ["Xəritə hazırlama axını", "Создание карты"],
  "Create a playable map": ["Oynanıla bilən xəritə yarat", "Создайте игровую карту"],
  "Make tiles, paint your map, then save it to add scenery and a player start.": ["Plitələri hazırla, xəritəni çək və dekorla oyunçu başlanğıcını əlavə etmək üçün saxla.", "Создайте тайлы, нарисуйте карту и сохраните её, чтобы добавить декор и старт игрока."],
  "Start with your own PNGs": ["Öz PNG-lərinlə başla", "Начать со своих PNG"],
  "Your map is saved": ["Xəritən saxlanıldı", "Карта сохранена"],
  "Use this exact map to place scenery, set a spawn and export a playable Godot scene.": ["Bu xəritədə dekor yerləşdir, oyunçunun başlanğıcını seç və oynanıla bilən Godot səhnəsini ixrac et.", "Расставьте декор на этой карте, задайте старт игрока и экспортируйте игровую сцену Godot."],
  "Continue in Scene Editor": ["Səhnə redaktorunda davam et", "Продолжить в редакторе сцен"],
  "Make a map first": ["Əvvəlcə xəritə yarat", "Сначала создайте карту"],
  "Save a 32 px map in Tileset Creator, then come back here to place scenery and set a player start.": ["Tileset Creator-da 32 piksellik xəritəni saxla. Sonra dekor və oyunçunun başlanğıc yerini əlavə etmək üçün bura qayıt.", "Сохраните карту с тайлами 32 пикселя в Tileset Creator, затем вернитесь, чтобы добавить декор и старт игрока."],
  "Open Tileset Creator": ["Tileset Creator-u aç", "Открыть Tileset Creator"],
  "No prop sprites yet. Import a static PNG into the Asset Library to place scenery. You can still set the player start and blocked cells.": ["Dekor spriti yoxdur. Dekor yerləşdirmək üçün Asset Library-yə statik PNG əlavə et. Oyunçunun başlanğıcını və keçilməyən xanaları yenə seçə bilərsən.", "Пока нет спрайтов декора. Импортируйте статический PNG в библиотеку. Старт игрока и препятствия доступны и без декора."],
  "Prop collision footprint": ["Dekorun toqquşma sahəsi", "Область столкновения декора"],
  "Compose a scene on a saved 32 px tilemap. Set a player spawn, place props, and mark blocked cells.": ["Saxlanmış 32 piksellik xəritədə səhnə qurun. Oyunçunun başlanğıc yerini seçin, obyektləri və keçilməz xanaları qoyun.", "Соберите сцену на сохранённой карте с тайлами 32 пикселя. Задайте старт игрока, расставьте объекты и препятствия."],
  "Save an editable 32 px tilemap in Tileset Creator first.": ["Əvvəl Tayl dəsti yaradıcısında redaktə edilə bilən 32 piksellik xəritə saxlayın.", "Сначала сохраните редактируемую карту с тайлами 32 пикселя в конструкторе тайлсетов."],
  "Scene map": ["Səhnə xəritəsi", "Карта сцены"],
  "Scene tool": ["Səhnə aləti", "Инструмент сцены"],
  "Set player spawn": ["Oyunçunun başlanğıc yerini seç", "Установить старт игрока"],
  "Place prop": ["Obyekt qoy", "Разместить объект"],
  "Place animated decor": ["Animasiya dekoru yerləşdir", "Разместить анимированный декор"],
  "No static props yet. Animated decor is available from the Scene tool.": ["Hələ statik obyekt yoxdur. Səhnə alətindən animasiya dekorunu yerləşdirə bilərsən.", "Статичных объектов пока нет. Анимированный декор доступен в инструменте сцены."],
  "Animated decor asset": ["Animasiya dekor elementi", "Анимированный декор"],
  "Loop clip": ["Dövr edən animasiya", "Циклический клип"],
  "Start phase (ms)": ["Başlanğıc fazası (ms)", "Начальная фаза (мс)"],
  "Selected decor phase (ms)": ["Seçilmiş dekorun fazası (ms)", "Фаза выбранного декора (мс)"],
  "Apply decor phase": ["Dekor fazasını tətbiq et", "Применить фазу декора"],
  "Use authored fixed root collision": ["Müəllifin sabit kök toqquşmasını istifadə et", "Использовать авторскую неподвижную коллизию основания"],
  "Loop duration: {ms} ms. The authored footprint stays fixed as the artwork moves.": ["Dövr müddəti: {ms} ms. Şəkil hərəkət etsə də, müəllifin toqquşma sahəsi sabit qalır.", "Длительность цикла: {ms} мс. Область коллизии остаётся неподвижной при анимации."],
  "Loop: {tag}. The authored root collision stays fixed.": ["Dövr: {tag}. Müəllifin kök toqquşması sabit qalır.", "Цикл: {tag}. Авторская коллизия основания неподвижна."],
  "Choose a prop with an authored integer root footprint.": ["Tam piksel koordinatlı kök toqquşması olan obyekt seçin.", "Выберите объект с целочисленной областью коллизии основания."],
  "Loop: {tag}. This decoration has no collision.": ["Dövr: {tag}. Bu dekorun toqquşması yoxdur.", "Цикл: {tag}. Этот декор не имеет коллизии."],
  "Loop duration: {ms} ms. Preview shows the chosen phase; exported engines play independently. Decorative clips do not collide.": ["Dövr müddəti: {ms} ms. Önizləmə seçilən fazanı göstərir; ixrac edilmiş oyun mühərriklərində animasiya müstəqil oynayır. Dekor toqquşma yaratmır.", "Длительность цикла: {ms} мс. Предпросмотр показывает выбранную фазу; в экспортированных движках клипы воспроизводятся независимо. Декор не имеет коллизии."],
  "Choose a supported animated decor loop and phase.": ["Dəstəklənən dekor animasiyası və fazanı seç.", "Выберите поддерживаемый цикл декора и фазу."],
  "Static brush preserves existing animated decor. Variety remains unavailable. Stroke points: {count}.": ["Statik fırça mövcud animasiyalı dekoru qoruyur. Variasiya hələ əlçatan deyil. İz nöqtələri: {count}.", "Статичная кисть сохраняет анимированный декор. Вариативность пока недоступна. Точки мазка: {count}."],
  "Brush and variety are not yet compatible with animated decor. Place static props manually.": ["Fırça və variasiya hələ animasiya dekoru ilə uyğun deyil. Statik obyektləri əl ilə yerləşdir.", "Кисть и вариативность пока несовместимы с анимированным декором. Размещайте статичные объекты вручную."],
  "Animated decor is not yet compatible with carry or field actions.": ["Animasiya dekoru hələ daşıma və əkinçilik əməliyyatları ilə uyğun deyil.", "Анимированный декор пока несовместим с переноской и работой на поле."],
  "Move selected prop": ["Seçilmiş obyekti köçür", "Переместить выбранный объект"],
  "Remove prop": ["Obyekti sil", "Удалить объект"],
  "Terrain collision": ["Relyef toqquşması", "Коллизии рельефа"],
  "Choose the blocked map grid class only after reviewing its material. This is whole-cell collision, not a pixel or water detector. Manual blocked cells and explicit passable bridges stay separate.": ["Materialı nəzərdən keçirdikdən sonra keçilməz xəritə xana sinfini seçin. Bu bütöv xana toqquşmasıdır, piksel və ya su tanıma aləti deyil. Əl ilə bağlanan xanalar və keçid körpüləri ayrı saxlanılır.", "Выберите непроходимый класс после проверки материала. Это коллизия всей клетки, а не распознавание воды или пикселей. Ручные препятствия и проходы хранятся отдельно."],
  "Blocked terrain class": ["Keçilməz relyef sinfi", "Непроходимый класс рельефа"],
  "Manual cells only": ["Yalnız əl ilə seçilən xanalar", "Только ручные клетки"],
  "Class 0: {background}; class 1: {foreground}. Passable overrides: {count}. Confirm the actual map artwork.": ["Sinif 0: {background}; sinif 1: {foreground}. Keçid istisnaları: {count}. Xəritənin real görünüşünü yoxlayın.", "Класс 0: {background}; класс 1: {foreground}. Проходы: {count}. Проверьте реальный вид карты."],
  "Toggle manual blocked cell": ["Əl ilə bağlanan xananı dəyiş", "Переключить ручное препятствие"],
  "Manual blocked cell": ["Əl ilə bağlanan xana", "Ручное препятствие"],
  "Terrain blocked cell": ["Relyefə görə keçilməz xana", "Непроходимая клетка рельефа"],
  "Toggle passable terrain cell": ["Relyef xanasını keçilən et / ləğv et", "Переключить проход по рельефу"],
  "Passable terrain override": ["Keçilən relyef istisnası", "Проход по рельефу"],
  "Choose one blocked terrain grid class and explicit passable cells": ["Keçilməz relyef sinfi və keçilən xanaları seçin", "Выберите непроходимый класс и проходы"],
  "Passable terrain override is outside the map": ["Keçilən relyef istisnası xəritədən kənardadır", "Проход находится за пределами карты"],
  "Duplicate passable terrain override": ["Təkrarlanan keçid xanası", "Дублирующийся проход"],
  "A cell cannot be both manually blocked and passable": ["Xana eyni vaxtda həm əl ilə bağlana, həm keçilən ola bilməz", "Клетка не может быть одновременно закрыта и проходима"],
  "Terrain collision requires a verified Tileset Creator map": ["Relyef toqquşması təsdiqlənmiş Tileset Creator xəritəsi tələb edir", "Коллизия рельефа требует проверенной карты Tileset Creator"],
  "Toggle blocked cell": ["Xananın keçilməzliyini dəyiş", "Переключить препятствие"],
  "Library prop": ["Kitabxana obyekti", "Объект из библиотеки"],
  "Add collision to new props": ["Yeni obyektlərə toqquşma sahəsi əlavə et", "Добавлять коллизию новым объектам"],
  "Selected prop collision": ["Seçilmiş obyektin toqquşma sahəsi", "Коллизия выбранного объекта"],
  "Collision width (px)": ["Toqquşma eni (px)", "Ширина коллизии (пк)"],
  "Collision height (px)": ["Toqquşma hündürlüyü (px)", "Высота коллизии (пк)"],
  "Apply collision size": ["Toqquşma ölçüsünü tətbiq et", "Применить размер коллизии"],
  "Local footprint X offset (px)": ["Lokal toqquşmanın X sürüşməsi (px)", "Смещение X локальной коллизии (пкс)"],
  "Local footprint Y offset (px)": ["Lokal toqquşmanın Y sürüşməsi (px)", "Смещение Y локальной коллизии (пкс)"],
  "Add local collision footprint": ["Lokal toqquşma sahəsi əlavə et", "Добавить локальную коллизию"],
  "Remove local collision footprint": ["Lokal toqquşma sahəsini sil", "Удалить локальную коллизию"],
  "Remove prop collision": ["Obyektin toqquşma sahəsini sil", "Удалить коллизию объекта"],
  "Placed prop": ["Yerləşdirilmiş obyekt", "Размещённый объект"],
  "Saved scene": ["Saxlanmış səhnə", "Сохранённая сцена"],
  "Open saved scene": ["Saxlanmış səhnəni aç", "Открыть сохранённую сцену"],
  "Save scene": ["Səhnəni saxla", "Сохранить сцену"],
  "Download Godot scene ZIP": ["Godot səhnə ZIP-ni endir", "Скачать ZIP сцены Godot"],
  "Player spawn": ["Oyunçunun başlanğıcı", "Старт игрока"],
  "Blocked cell": ["Keçilməz xana", "Непроходимая клетка"],
  "Column {column}, row {row}": ["Sütun {column}, sətir {row}", "Столбец {column}, строка {row}"],
  "Scene preview": ["Səhnənin önizləməsi", "Предпросмотр сцены"],
  "Scene preview ready.": ["Səhnə önizləməsi hazırdır.", "Предпросмотр сцены готов."],
  "A scene can contain up to 32 props.": ["Səhnədə ən çox 32 obyekt ola bilər.", "В сцене может быть до 32 объектов."],
  "Scene saved to Asset Library.": ["Səhnə resurs kitabxanasına saxlanıldı.", "Сцена сохранена в библиотеке ресурсов."],
  "Godot ZIP downloaded. Edit terrain-editable.tscn and press F5 to play.": ["Godot ZIP-i endirildi. terrain-editable.tscn faylında xəritəni redaktə edin və oynamaq üçün F5 basın.", "ZIP Godot скачан. Измените карту в terrain-editable.tscn и нажмите F5 для запуска."],
  "Godot scene ZIP downloaded.": ["Godot səhnə ZIP-i endirildi.", "ZIP сцены Godot скачан."],
  "Repair mismatched outer edges": ["Uyğun gəlməyən xarici kənarları düzəlt", "Исправить несовпадающие внешние края"],
  "Only the outermost pixels change. Review both versions before saving or downloading.": ["Yalnız ən kənardakı piksellər dəyişir. Saxlamadan və ya endirmədən əvvəl hər iki versiyaya baxın.", "Меняются только крайние пиксели. Просмотрите обе версии перед сохранением или скачиванием."],
  "Add alternate tile artwork": ["Alternativ tayl rəsmləri əlavə et", "Добавить варианты рисунка тайлов"],
  "Review edge repair": ["Kənar düzəlişinə bax", "Проверить исправление краёв"],
  "{material}: {count} changed pixels": ["{material}: {count} piksel dəyişdi", "{material}: изменено пикселей — {count}"],
  "Before repair": ["Düzəlişdən əvvəl", "До исправления"],
  "After repair": ["Düzəlişdən sonra", "После исправления"],
  "Alternate for {role}": ["{role} üçün alternativ", "Вариант для роли {role}"],
  "Alternate slots are reserved and cannot be assigned a normal role.": ["Alternativ xanalar ayrılıb və onlara adi rol vermək olmaz.", "Ячейки вариантов зарезервированы; им нельзя назначить обычную роль."],
  "Build atlas from two PNG tiles": ["İki PNG tayldan atlas yarat", "Создать атлас из двух PNG-тайлов"],
  "Choose two opaque 32 × 32 PNGs. In each tile, left and right edges must match exactly, and top and bottom edges must match exactly. Spriteforge creates 47 Blob transitions; you can then edit their roles.": ["İki 32 × 32 ölçülü, şəffaflığı olmayan PNG seçin. Hər taylın sol və sağ kənarları, eləcə də üst və alt kənarları tam eyni olmalıdır. Spriteforge 47 Blob keçidi yaradır; sonra rolları dəyişə bilərsiniz.", "Выберите два непрозрачных PNG 32 × 32. Левый и правый края каждого тайла должны полностью совпадать, как и верхний и нижний. Spriteforge создаст 47 Blob-переходов; затем можно изменить их роли."],
  "Foreground tile PNG": ["Ön material taylının PNG-si", "PNG тайла переднего плана"],
  "Background tile PNG": ["Fon taylının PNG-si", "PNG фонового тайла"],
  "Generate 47-tile atlas": ["47 tayllıq atlas yarat", "Создать атлас из 47 тайлов"],
  "Choose valid 32 × 32 PNG tiles.": ["Etibarlı 32 × 32 PNG taylları seçin.", "Выберите действительные PNG-тайлы 32 × 32."],
  "Generated atlas is missing editable source data.": ["Yaradılmış atlasın redaktə edilə bilən mənbə məlumatı yoxdur.", "В созданном атласе нет редактируемых исходных данных."],
  "Locate seam mismatches in source atlas": ["Mənbə atlasında uyğunsuz keçidləri tap", "Найти несовпадающие стыки в исходном атласе"],
  "Slot {slot} → {neighbor} · {side}, edge pixel {pixel}": ["Xana {slot} → {neighbor} · {side}, kənar pikseli {pixel}", "Ячейка {slot} → {neighbor} · {side}, пиксель края {pixel}"],
  "Assigning a cell already in use swaps the two roles.": ["İstifadədə olan xana seçilərsə, iki rol yerini dəyişir.", "Если выбранная ячейка занята, две роли меняются местами."],
  "Foreground-to-background seams: {background} · Background repeat seams: {repeat}": ["Ön material və fon keçidləri: {background} · Fon təkrarının keçidləri: {repeat}", "Стыки переднего плана с фоном: {background} · Стыки повтора фона: {repeat}"],
  "Import own atlas PNG": ["Öz atlas PNG-ni idxal et", "Импортировать свой PNG-атлас"],
  "Use a 256 × 224 PNG with 8 × 7 cells of 32 px. Slots 0–46 are Blob 47 masks; slot 48 is the default background.": ["256 × 224 PNG istifadə edin: 8 × 7 xana, hər biri 32 piksel. 0–46 Blob 47 maskalarıdır; 48 ilkin fondur.", "Используйте PNG 256 × 224: 8 × 7 ячеек по 32 пикселя. Позиции 0–46 — маски Blob 47, позиция 48 — фон по умолчанию."],
  "Open atlas PNG": ["Atlas PNG-ni aç", "Открыть PNG-атлас"],
  "Source atlas cells": ["Atlas mənbə xanaları", "Ячейки исходного атласа"],
  "Tile role": ["Tayl rolu", "Роль тайла"],
  "Assign selected cell": ["Seçilmiş xanaya rol ver", "Назначить роль выбранной ячейке"],
  "Use generated atlas": ["Yaradılmış atlası istifadə et", "Использовать сгенерированный атлас"],
  "The authored PNG supplies the tile artwork. Select a cell and assign its role.": ["Tayl rəsmləri PNG-dən gəlir. Xana seçib rol verin.", "Тайлы берутся из PNG. Выберите ячейку и назначьте ей роль."],
  "Inner corner {direction} (mask {mask})": ["Daxili künc {direction} (maska {mask})", "Внутренний угол {direction} (маска {mask})"],
  "Mask {mask}: {neighbors}": ["Maska {mask}: {neighbors}", "Маска {mask}: {neighbors}"],
  "Slot {slot}: {role}": ["Xana {slot}: {role}", "Ячейка {slot}: {role}"],
  "Select a source cell.": ["Mənbə xanası seçin.", "Выберите ячейку атласа."],
  "Choose a valid 256 × 224 PNG atlas.": ["Etibarlı 256 × 224 PNG atlası seçin.", "Выберите действительный PNG-атлас 256 × 224."],
  "Could not read atlas PNG.": ["Atlas PNG oxunmadı.", "Не удалось прочитать PNG-атлас."],
  "Authored atlas": ["Əl ilə hazırlanmış atlas", "Пользовательский атлас"],
  "Unused": ["İstifadə olunmur", "Не используется"],
  "Isolated": ["Təcrid olunmuş", "Изолированный"],
  "Blank map": ["Boş xəritə", "Пустая карта"],
  "Map brush": ["Xəritə fırçası", "Кисть карты"],
  "Toggle cells": ["Xanaları dəyiş", "Переключать клетки"],
  "Draw foreground": ["Üst materialı çək", "Рисовать верхний материал"],
  "Erase to background": ["Fon materialına sil", "Стереть до фона"],
  "Draw or erase with a diamond brush. Fill affects one connected region. Inspect reports the automatically selected atlas tile.": ["Romb fırça ilə çəkin və ya silin. Doldurma yalnız bitişik sahəyə təsir edir. Yoxlama avtomatik seçilmiş atlas taylını göstərir.", "Рисуйте или стирайте ромбовидной кистью. Заливка действует на одну связную область. Проверка показывает автоматически выбранный тайл атласа."],
  "Fill connected background": ["Bitişik fonu doldur", "Заполнить связанный фон"],
  "Clear connected foreground": ["Bitişik üst materialı sil", "Очистить связанный передний план"],
  "Inspect automatic tile": ["Avtomatik taylı yoxla", "Проверить автоматический тайл"],
  "Brush width (cells)": ["Fırça eni (xana)", "Ширина кисти (клетки)"],
  "Preview required before inspecting tiles.": ["Taylları yoxlamazdan əvvəl önizləyin.", "Сначала выполните предпросмотр."],
  "Visual tile choice": ["Vizual tayl seçimi", "Выбор варианта тайла"],
  "Only tiles with the same edge role are offered. Nearby terrain edits restore automatic selection.": ["Yalnız eyni kənar roluna uyğun tayllar göstərilir. Yaxın relyef düzəlişləri avtomatik seçimi bərpa edir.", "Предлагаются только тайлы той же роли края. Изменения соседнего рельефа возвращают автоматический выбор."],
  "Manual tile {id} · column {column}, row {row} · {role}": ["Əl ilə seçilmiş tayl {id} · sütun {column}, sətir {row} · {role}", "Ручной тайл {id} · столбец {column}, строка {row} · {role}"],
  "Automatic selection": ["Avtomatik seçim", "Автоматический выбор"],
  "Tile {id}": ["Tayl {id}", "Тайл {id}"],
  "Automatic tile {id} · column {column}, row {row} · {role}": ["Avtomatik tayl {id} · sütun {column}, sətir {row} · {role}", "Автотайл {id} · столбец {column}, строка {row} · {role}"],
  "Undo map stroke": ["Fırça izini geri al", "Отменить мазок"],
  "Build a terrain tileset. Change the map, preview its seams, and download the tile images and map data.": ["Ərazi tayl dəsti yaradın. Xəritəni dəyişin, keçidləri yoxlayın, şəkilləri və xəritə məlumatını endirin.", "Создайте тайлсет рельефа. Измените карту, проверьте стыки и скачайте тайлы и данные карты."],
  "Terrain materials": ["Ərazi materialları", "Материалы рельефа"],
  "Mossy stone path": ["Mamırlı daş yol", "Тропинка из замшелого камня"],
  "Changing terrain materials resets the practice map.": ["Materialları dəyişdikdə sınaq xəritəsi sıfırlanır.", "Смена материалов сбрасывает пробную карту."],
  "Click a cell to switch materials. Preview terrain to update the result.": ["Materialı dəyişmək üçün xanaya klikləyin. Nəticəni yeniləmək üçün önizləyin.", "Щёлкните ячейку для смены материала. Для обновления запустите предпросмотр."],
  "Edit map rows (0 or 1)": ["Xəritə sətirlərini dəyiş (0 və ya 1)", "Изменить строки карты (0 или 1)"],
  "Weathered flagstone path": ["Aşınmış daş yol", "Потёртая каменная дорожка"],
  "Worn soil path": ["Torpaq cığırı", "Земляная тропа"],
  "Includes five ground and five path variations with matching borders.": ["Uyğun kənarlarla beş ot və beş yol variasiyası.", "Пять вариантов грунта и пять дорожек с совместимыми краями."],
  "Variants: {soil} soil, {grass} grass · Variant pairs checked: {pairs} · Seams: {seams}": ["Variasiyalar: {soil} torpaq, {grass} ot · Yoxlanılan cütlər: {pairs} · Uyğunsuz birləşmələr: {seams}", "Варианты: {soil} земля, {grass} трава · Проверено пар: {pairs} · Швы: {seams}"],
  "Mossy stone path uses Blob 47, rounded edges and natural detail.": ["Mamırlı daş yolda Blob 47, yumru kənarlar və təbii detallar istifadə olunur.", "Тропинка использует Blob 47, скруглённые края и естественную детализацию."],
  "0 = {background} · 1 = {foreground}": ["0 = {background} · 1 = {foreground}", "0 = {background} · 1 = {foreground}"],
  "Variants: {stone} stone, {grass} grass · Variant pairs checked: {pairs} · Seams: {seams}": ["Variantlar: {stone} daş, {grass} ot · Yoxlanmış variant cütləri: {pairs} · Uyğunsuz keçidlər: {seams}", "Варианты: камень {stone}, трава {grass} · Проверено пар вариантов: {pairs} · Несовпадающие стыки: {seams}"],
  "Variants: {grass} grass, {water} water · Variant pairs checked: {pairs} · Seams: {seams}": ["Variantlar: {grass} ot, {water} su · Yoxlanmış variant cütləri: {pairs} · Uyğunsuz keçidlər: {seams}", "Варианты: трава {grass}, вода {water} · Проверено пар вариантов: {pairs} · Несовпадающие стыки: {seams}"],
  "Surface detail": ["Səth detalları", "Детализация поверхности"],
  "Natural shoreline": ["Təbii sahil", "Естественный берег"],
  "Sandy shoreline": ["Qumlu sahil", "Песчаный берег"],
  "Natural shoreline detail is available with rounded edges. Switch surfaces to compare without changing your map.": ["Təbii sahil detalları yumru kənarlarla işləyir. Xəritəni dəyişmədən səthləri müqayisə edin.", "Естественный берег доступен со скруглёнными краями. Меняйте поверхность для сравнения, не меняя карту."],
  "Surface: {surface} · Renderer revision: {revision}": ["Səth: {surface} · Render versiyası: {revision}", "Поверхность: {surface} · Версия рендера: {revision}"],
  "Curve Path Studio": ["Əyri cığır studiyası", "Студия кривых троп"],
  "Draw a curved pixel path using two opaque seamless 32 × 32 project textures. The result is an editable raster with two layers, not a native tilemap or a collision map.": ["Layihədəki iki qeyri-şəffaf, tikişsiz 32 × 32 tekstura ilə əyri pikselli cığır çək. Nəticə iki redaktə edilə bilən rastr qatıdır; tayl xəritəsi və toqquşma xəritəsi deyil.", "Нарисуйте кривую пиксельную тропу из двух непрозрачных бесшовных текстур 32 × 32 проекта. Результат — два редактируемых растровых слоя, а не тайловая карта или карта столкновений."],
  "Rebuild from pinned textures and saved geometry, not from any manual raster edits.": ["Əl ilə rastr düzəlişlərindən yox, saxlanmış tekstura və həndəsədən yenidən yarat.", "Воссоздать из закреплённых текстур и сохранённой геометрии, без ручных изменений растра."],
  "Choose a source texture": ["Mənbə teksturasını seç", "Выберите исходную текстуру"],
  "Path material": ["Cığır materialı", "Материал тропы"],
  "Ground material": ["Zəmin materialı", "Материал земли"],
  "Optional material alternatives": ["Əlavə material variantları", "Дополнительные варианты материалов"],
  "Choose up to three seam-compatible alternate textures for each material.": ["Hər material üçün kənarları uyğun olan üçədək alternativ tekstura seç.", "Выберите до трёх бесшовно совместимых вариантов каждой текстуры."],
  "Path alternate textures": ["Cığırın alternativ teksturaları", "Альтернативные текстуры тропы"],
  "Ground alternate textures": ["Zəminin alternativ teksturaları", "Альтернативные текстуры земли"],
  "Existing path accent color (optional)": ["Cığır palitrasında mövcud vurğu rəngi (istəyə bağlı)", "Существующий акцентный цвет тропы (необязательно)"],
  "Painted pixels: {count} · Connected regions: {regions}": ["Çəkilmiş piksellər: {count} · Bitişik sahələr: {regions}", "Окрашенные пиксели: {count} · Связные области: {regions}"],
  "Point": ["Nöqtə", "Точка"],
  "Remove": ["Sil", "Удалить"],
  "Show path controls": ["Cığırın idarəetmə nöqtələrini göstər", "Показать контрольные точки тропы"],
  "Path branch": ["Cığır qolu", "Ветвь тропы"],
  "New point width · px": ["Yeni nöqtənin eni · px", "Ширина новой точки · px"],
  "Add path branch": ["Cığır qolu əlavə et", "Добавить ветвь тропы"],
  "Remove path branch": ["Cığır qolunu sil", "Удалить ветвь тропы"],
  "Add control point": ["İdarəetmə nöqtəsi əlavə et", "Добавить контрольную точку"],
  "Undo path edit": ["Cığır düzəlişini geri al", "Отменить правку тропы"],
  "Click or tap the image to append a point to the selected branch. Drag its handles or edit coordinates and width below. The line shows controls, not the rendered path.": ["Şəklə kliklə və ya toxunaraq seçilmiş qola nöqtə əlavə et. Nöqtələri sürüşdür, yaxud aşağıda koordinatlarını və enini dəyiş. Xətt nəticəni yox, idarəetmə nöqtələrini göstərir.", "Щёлкните или коснитесь изображения для добавления точки. Перетащите точки или измените координаты и ширину ниже. Линия показывает управление, а не готовую тропу."],
  "Rendered path": ["Çəkilmiş cığır", "Готовая тропа"],
  "Path control points": ["Cığırın idarəetmə nöqtələri", "Контрольные точки тропы"],
  "Preview curved path": ["Əyri cığırı önizlə", "Предпросмотр кривой тропы"],
  "Save path copy": ["Cığır nüsxəsini saxla", "Сохранить копию тропы"],
  "Download path ZIP": ["Cığır ZIP-i endir", "Скачать ZIP тропы"],
  "Path changed. Preview again.": ["Cığır dəyişdi. Yenidən önizlə.", "Тропа изменена. Обновите предпросмотр."],
  "Import or draw two 32 × 32 textures in the project first.": ["Əvvəl layihəyə iki 32 × 32 tekstura idxal et və ya çək.", "Сначала импортируйте или нарисуйте две текстуры 32 × 32."],
  "The two materials must be different, opaque and seamless; preview verifies them.": ["İki material fərqli, qeyri-şəffaf və tikişsiz olmalıdır; önizləmə bunu yoxlayır.", "Два материала должны отличаться, быть непрозрачными и бесшовными; предпросмотр проверяет это."],
  "Branch {number}": ["Qol {number}", "Ветвь {number}"],
  "Point {number} {coordinate}": ["Nöqtə {number} {coordinate}", "Точка {number} {coordinate}"],
  "Remove point {number}": ["{number}-ci nöqtəni sil", "Удалить точку {number}"],
  "Path preview ready.": ["Cığır önizləməsi hazırdır.", "Предпросмотр тропы готов."],
  "Editable path copy saved. One project Undo removes it.": ["Redaktə edilə bilən cığır nüsxəsi saxlandı. Layihədə bir geri alma onu silir.", "Редактируемая копия тропы сохранена. Одно действие отмены удалит её."],
  "Path ZIP downloaded.": ["Cığır ZIP-i endirildi.", "ZIP тропы скачан."],
  "Move the control points inside the new canvas size first.": ["Əvvəl idarəetmə nöqtələrini yeni kətan ölçüsünün daxilinə köçür.", "Сначала переместите контрольные точки внутрь нового размера холста."],
  "Texture distribution": ["Tekstura paylanması", "Распределение текстур"],
  "Reduce adjacent repeats": ["Qonşu təkrarları azalt", "Сократить соседние повторы"],
  "Quiet texture distribution": ["Sakit tekstura paylanması", "Спокойное распределение текстур"],
  "Quiet distribution uses manual alternate textures. Lower weights make rare details less frequent; higher weights allow calm tiles to repeat naturally.": ["Sakit paylanma əl ilə əlavə edilmiş tekstura variantlarından istifadə edir. Aşağı çəkilər nadir detalları azaldır, yüksək çəkilər isə sakit taylların təbii təkrarına imkan verir.", "Спокойное распределение использует добавленные вручную варианты. Низкие веса сокращают частоту редких деталей, высокие допускают естественное повторение спокойных тайлов."],
  "Foreground relative weights": ["Üst materialın nisbi çəkiləri", "Относительные веса переднего плана"],
  "Background relative weights": ["Fonun nisbi çəkiləri", "Относительные веса фона"],
  "Enter comma-separated whole numbers 1–8: primary texture first, then alternatives in upload order. Leave blank for the shown defaults. Weights are preferences, not exact percentages. Use at most half the highest weight for a sparse accent. The tool does not detect quiet artwork automatically.": ["Vergüllə ayrılmış 1–8 tam ədədlər daxil edin: əvvəl əsas tekstura, sonra yükləmə sırasına görə variantlar. Göstərilən standart dəyərlər üçün boş saxlayın. Çəkilər seçim üstünlüyüdür, dəqiq faiz deyil. Seyrək vurğu üçün ən yüksək çəkinin ən çox yarısını istifadə edin. Alət sakit teksturanı avtomatik tanımır.", "Введите целые числа 1–8 через запятую: сначала основная текстура, затем варианты в порядке загрузки. Оставьте пустыми для показанных значений. Веса — предпочтения, не точные проценты. Для редкого акцента используйте не более половины максимального веса. Инструмент не определяет спокойную текстуру автоматически."],
  "Directional material contact": ["İstiqamətli material təması", "Направленный контакт материалов"],
  "Choose a light direction and sparse or balanced accents. Enter an existing color for each material you want to accent. A blank color disables that side.": ["İşığın istiqamətini və seyrək və ya balanslı vurğuları seçin. Vurğulanacaq hər material üçün mövcud rəng daxil edin. Rəng boş olarsa, həmin tərəf vurğulanmır.", "Выберите направление света и редкие или сбалансированные акценты. Введите существующий цвет каждого материала. Пустое поле отключает акцент с этой стороны."],
  "Contact light direction": ["Təmas işığının istiqaməti", "Направление света контакта"],
  "Northwest": ["Şimal-qərb", "Северо-запад"],
  "Northeast": ["Şimal-şərq", "Северо-восток"],
  "Southwest": ["Cənub-qərb", "Юго-запад"],
  "Southeast": ["Cənub-şərq", "Юго-восток"],
  "Contact density": ["Təmas sıxlığı", "Плотность контакта"],
  "Sparse accents": ["Seyrək vurğular", "Редкие акценты"],
  "Balanced accents": ["Balanslı vurğular", "Сбалансированные акценты"],
  "Foreground contact color": ["Üst materialın təmas rəngi", "Цвет контакта переднего плана"],
  "Background contact color": ["Fonun təmas rəngi", "Цвет контакта фона"],
  "Foreground contact facing": ["Üst materialın təmas tərəfi", "Сторона контакта переднего плана"],
  "Background contact facing": ["Fonun təmas tərəfi", "Сторона контакта фона"],
  "Light-facing edge": ["İşığa baxan kənar", "Освещённая сторона"],
  "Shadow-facing edge": ["Kölgəli kənar", "Теневая сторона"],
  "Both edges": ["Hər iki kənar", "Обе стороны"],
  "Native-size preview (1×)": ["Əsl ölçüdə önizləmə (1×)", "Предпросмотр в исходном размере (1×)"],
  "Quiet distribution requires at least one manual alternate PNG.": ["Sakit paylanma üçün ən az bir əl ilə əlavə edilmiş alternativ PNG lazımdır.", "Для спокойного распределения необходим хотя бы один вручную добавленный альтернативный PNG."],
  "Enter exactly {count} whole weights between 1 and 8 for {material}.": ["{material} üçün dəqiq {count} ədəd, 1–8 aralığında tam çəki daxil edin.", "Введите ровно {count} целых весов от 1 до 8 для {material}."],
  "Enter at least one contact profile color.": ["Ən az bir təmas profili rəngi daxil edin.", "Введите хотя бы один цвет профиля контакта."],
  "Select a natural boundary strength to use directional contact.": ["İstiqamətli təmas üçün təbii sərhəd gücünü seçin.", "Выберите силу естественной границы для направленного контакта."],
  "These settings apply only when you generate a new atlas.": ["Bu ayarlar yalnız yeni atlas yaradıldıqda tətbiq edilir.", "Эти настройки действуют только при создании нового атласа."],
  "Directional contact · {light} · {density}": ["İstiqamətli təmas · {light} · {density}", "Направленный контакт · {light} · {density}"],
  "Quiet texture distribution · Foreground weights: {foreground} · Background weights: {background}": ["Sakit paylanma · Üst materialın çəkiləri: {foreground} · Fonun çəkiləri: {background}", "Спокойное распределение · Веса переднего плана: {foreground} · Веса фона: {background}"],
  "Tileset Creator": ["Tayl dəsti yaradıcısı", "Конструктор тайлсетов"],
  "Build a grass and water tileset. Change the map, preview its seams, and download the tile images and map data.": ["Ot və su tayl dəsti yaradın. Xəritəni dəyişin, keçidləri yoxlayın, şəkilləri və xəritə məlumatını endirin.", "Создайте тайлсет травы и воды. Измените карту, проверьте стыки и скачайте тайлы и данные карты."],
  "Terrain system": ["Ərazi sistemi", "Система рельефа"],
  "Terrain palette": ["Ərazi palitrası", "Палитра рельефа"],
  "Grass and water": ["Ot və su", "Трава и вода"],
  "Project palette": ["Layihə palitrası", "Палитра проекта"],
  "Preview terrain": ["Əraziyə öncədən bax", "Предпросмотр рельефа"],
  "Reset practice map": ["Sınaq xəritəsini sıfırla", "Сбросить пробную карту"],
  "Use selected tilemap layout": ["Seçilmiş xəritənin düzülüşünü istifadə et", "Использовать схему выбранной тайловой карты"],
  "Generate a new atlas": ["Yeni atlas yarat", "Создать новый атлас"],
  "Save editable tileset": ["Redaktə edilə bilən tayl dəstini saxla", "Сохранить редактируемый тайлсет"],
  "Download tileset ZIP": ["Tayl dəsti ZIP-ni endir", "Скачать ZIP тайлсета"],
  "Terrain motif requires a saved 32px Tileset Creator map and no radius, continuous or fill mode": ["Naxış üçün 32 px tayllı saxlanmış xəritə və radius, davamlı fırça və doldurma olmayan rejim tələb olunur.", "Для штампа нужна сохранённая карта с тайлами 32 px, без радиуса, непрерывной кисти или заливки."],
  "Restore the saved Tileset Creator map before stamping": ["Naxışdan əvvəl saxlanmış xəritəni bərpa et.", "Восстановите сохранённую карту перед штампом."],
  "Saved terrain pixels differ from the linked atlas; restore before stamping": ["Saxlanmış xəritənin pikselləri əlaqəli atlasdan fərqlənir; naxışdan əvvəl bərpa et.", "Пиксели сохранённой карты отличаются от атласа; восстановите карту перед штампом."],
  "Terrain motif stamp": ["Ərazi naxışı", "Штамп ландшафта"],
  "Open a saved 32 px tilemap up to 512 px per side. Capture a rectangle, choose destinations and review one atomic edit. 1 paints, 0 erases, . skips.": ["Saxlanmış 32 px tayllı, hər tərəfi 512 px-ə qədər xəritəni aç. Düzbucaqlı sahəni seç, yerləşdirmələri seç və bir əməliyyatda yoxla. 1 çəkir, 0 silir, . toxunmur.", "Откройте сохранённую карту с тайлами 32 px и стороной до 512 px. Выберите прямоугольник и места вставки. 1 рисует, 0 стирает, . пропускает."],
  "Capture background as transparent": ["Arxa fonu toxunulmaz kimi götür", "Захватить фон как прозрачный"],
  "Capture motif corners": ["Naxışın künclərini seç", "Выбрать углы штампа"],
  "Choose motif destinations": ["Naxışın yerlərini seç", "Выбрать места штампа"],
  "Clear motif picks": ["Naxış seçimlərini təmizlə", "Сбросить выбор штампа"],
  "Reusable motif rows": ["Təkrar istifadə olunan naxış sətirləri", "Строки повторного штампа"],
  "Preview motif stamp": ["Naxışa öncədən bax", "Предпросмотр штампа"],
  "Apply reviewed motif": ["Yoxlanmış naxışı tətbiq et", "Применить проверенный штамп"],
  "Use the selected saved tilemap layout (32 px tiles, at most 512 px per side) before stamping.": ["Naxışdan əvvəl seçilmiş saxlanmış xəritəni aç (32 px tayllar, hər tərəf ən çox 512 px).", "Перед штампом откройте выбранную сохранённую карту (32 px тайлы, до 512 px на сторону)."],
  "Choose the first motif corner.": ["Naxışın birinci küncünü seç.", "Выберите первый угол штампа."],
  "Choose the second motif corner.": ["Naxışın ikinci küncünü seç.", "Выберите второй угол штампа."],
  "Motif captured. Choose destinations.": ["Naxış götürüldü. Yerləşdirmələri seç.", "Штамп захвачен. Выберите места вставки."],
  "Choose motif destinations on the map.": ["Xəritədə naxışın yerlərini seç.", "Выберите места штампа на карте."],
  "{count} motif destinations selected.": ["{count} yerləşdirmə seçildi.", "Выбрано мест штампа: {count}."],
  "The motif does not change any terrain cells.": ["Naxış ərazi xanalarını dəyişmir.", "Штамп не изменяет ячейки ландшафта."],
  "Reviewing terrain motif…": ["Ərazi naxışı yoxlanılır…", "Проверка штампа…"],
  "Reviewed terrain motif": ["Yoxlanmış ərazi naxışı", "Проверенный штамп ландшафта"],
  "Terrain motif validation failed.": ["Ərazi naxışı yoxlamadan keçmədi.", "Штамп ландшафта не прошёл проверку."],
  "Reviewed motif: {count} terrain cells will change.": ["Yoxlanmış naxış: {count} ərazi xanası dəyişəcək.", "Проверенный штамп: изменится ячеек — {count}."],
  "Motif applied to the saved map. One Undo restores it.": ["Naxış saxlanmış xəritəyə tətbiq edildi. Bir geri al əməliyyatı bərpa edir.", "Штамп применён к сохранённой карте. Отмена восстановит её."],
  "Choose motif corners or destinations.": ["Naxışın künclərini və ya yerlərini seç.", "Выберите углы или места штампа."],
  "Motif picks cleared.": ["Naxış seçimləri təmizləndi.", "Выбор штампа сброшен."],
  "Terrain motif must be a rectangular 1–16 cell pattern with at least one paint or erase cell.": ["Ərazi naxışı 1–16 xanalı düzbucaqlı olmalıdır, ən azı bir çəkilən və ya silinən xana lazımdır.", "Штамп должен быть прямоугольником 1–16 ячеек хотя бы с одной ячейкой рисования или стирания."],
  "Terrain motif selection is outside the map.": ["Naxış seçimi xəritədən kənardadır.", "Выбор штампа за пределами карты."],
  "Choose 1–16 terrain motif destinations.": ["1–16 naxış yeri seç.", "Выберите 1–16 мест штампа."],
  "Terrain motif footprint is outside the map.": ["Naxışın sahəsi xəritədən kənara çıxır.", "Штамп выходит за пределы карты."],
  "Duplicate terrain motif destination.": ["Naxış yeri təkrarlanır.", "Повторяющееся место штампа."],
  "Terrain motifs have conflicting overlapping cells.": ["Naxışların üst-üstə düşən xanaları ziddiyyətlidir.", "Пересекающиеся ячейки штампов конфликтуют."],
  "Map layout": ["Xəritə düzülüşü", "Схема карты"],
  "Click a cell to switch grass and water. Preview terrain to update the result.": ["Xananı basıb otla su arasında keçin. Nəticəni yeniləmək üçün önizləyin.", "Щёлкните ячейку для переключения между травой и водой. Для обновления запустите предпросмотр."],
  "Edit map rows (0 water, 1 grass)": ["Xəritə sətirlərini dəyiş (0 su, 1 ot)", "Изменить строки карты (0 — вода, 1 — трава)"],
  "Map rows": ["Xəritə sətirləri", "Строки карты"],
  "Terrain preview": ["Ərazi önizləməsi", "Предпросмотр рельефа"],
  "Tileset atlas": ["Tayl dəsti atlası", "Атлас тайлсета"],
  "Preview required before download.": ["Endirmədən əvvəl önizləmə lazımdır.", "Перед скачиванием нужен предпросмотр."],
  "{surface}, column {column}, row {row}": ["{surface}, sütun {column}, sətir {row}", "{surface}, столбец {column}, строка {row}"],
  "Status: {status} · Tiles: {tiles} · Pairs checked: {pairs}": ["Vəziyyət: {status} · Tayllar: {tiles} · Yoxlanmış cütlər: {pairs}", "Статус: {status} · Тайлы: {tiles} · Проверено пар: {pairs}"],
  "Seams: {seams}": ["Uyğunsuz keçidlər: {seams}", "Несовпадающие стыки: {seams}"],
  "Map rows must use only 0 and 1 and have equal lengths.": ["Xəritə sətirləri eyni uzunluqda və yalnız 0 və 1-dən ibarət olmalıdır.", "Строки карты должны иметь одинаковую длину и содержать только 0 и 1."],
  "Preview ready.": ["Önizləmə hazırdır.", "Предпросмотр готов."],
  "Check the terrain before downloading.": ["Endirmədən əvvəl ərazini yoxlayın.", "Проверьте рельеф перед скачиванием."],
  "Editable tileset saved to Asset Library.": ["Redaktə edilə bilən tayl dəsti Resurs kitabxanasına əlavə edildi.", "Редактируемый тайлсет сохранён в библиотеке ресурсов."],
  "Import tileset ZIP": ["Tayl dəsti ZIP-ini idxal et", "Импортировать ZIP тайлсета"],
  "Open tileset ZIP": ["Tayl dəsti ZIP-ini aç", "Открыть ZIP тайлсета"],
  "Verifying tileset ZIP…": ["Tayl dəsti ZIP-i yoxlanır…", "Проверяем ZIP тайлсета…"],
  "Tileset ZIP exceeds 8 MB.": ["Tayl dəsti ZIP-i 8 MB həddini aşır.", "ZIP тайлсета больше 8 МБ."],
  "Tileset imported as editable assets.": ["Tayl dəsti redaktə edilə bilən resurslar kimi idxal edildi.", "Тайлсет импортирован как редактируемые ресурсы."],
  "Tileset ZIP downloaded.": ["Tayl dəsti ZIP-i endirildi.", "ZIP тайлсета скачан."],
  "Kit Edit": ["Paket redaktəsi", "Правка пакета"],
  "Preview the same edits on up to 12 assets. Apply writes one undoable project revision.": ["Eyni dəyişikliklərə 12-dək resursda baxın. Tətbiq bir layihə versiyası yaradır və geri qaytarıla bilər.", "Просмотрите одинаковые правки для 12 ресурсов. Применение создаёт одну отменяемую версию проекта."],
  "Assets to edit": ["Redaktə ediləcək resurslar", "Ресурсы для правки"],
  "Output mode": ["Nəticə rejimi", "Режим результата"],
  "Create edited copies (keep sources)": ["Redaktə edilmiş nüsxələr yarat (orijinalları saxla)", "Создать копии (сохранить оригиналы)"],
  "Replace one editable raster in place": ["Bir redaktə edilə bilən rastrı yerində əvəz et", "Заменить один редактируемый растр"],
  "Only static sprites are supported. Copies are flat editable drafts. Duplicate protected assets before editing them.": ["Yalnız statik spritlər dəstəklənir. Nüsxələr təkqatlı redaktə edilə bilən qaralamalardır. Qorunan resursu əvvəlcə kopyalayın.", "Поддерживаются только статичные спрайты. Копии — редактируемые однослойные черновики. Защищённый ресурс сначала продублируйте."],
  "Recipe builder": ["Resept qurucusu", "Конструктор рецепта"],
  "Add operation": ["Əməliyyat əlavə et", "Добавить операцию"],
  "Remap colors": ["Rəngləri əvəz et", "Заменить цвета"],
  "Normalize palette": ["Palitraya uyğunlaşdır", "Привести к палитре"],
  "Color pairs (from=to, comma-separated)": ["Rəng cütləri (köhnə=yeni, vergüllə ayırın)", "Пары цветов (старый=новый, через запятую)"],
  "Palette colors (comma-separated)": ["Palitra rəngləri (vergüllə ayırın)", "Цвета палитры (через запятую)"],
  "Normalized X": ["Normallaşdırılmış X", "Нормализованный X"],
  "Normalized Y": ["Normallaşdırılmış Y", "Нормализованный Y"],
  "Axis (x or y)": ["Ox (x və ya y)", "Ось (x или y)"],
  "Recipe JSON": ["Reseptin JSON-u", "JSON рецепта"],
  "Use recipe JSON": ["JSON reseptini istifadə et", "Загрузить рецепт JSON"],
  "Download recipe JSON": ["JSON reseptini endir", "Скачать рецепт JSON"],
  "Open recipe file": ["Resept faylını aç", "Открыть файл рецепта"],
  "Preview edits": ["Dəyişikliklərə bax", "Предпросмотр правок"],
  "Apply edits": ["Dəyişiklikləri tətbiq et", "Применить правки"],
  "Undo project change": ["Layihə dəyişikliyini geri al", "Отменить изменение проекта"],
  "Export selected pack": ["Seçilmiş paketi ixrac et", "Экспортировать выбранный пакет"],
  "Export edited pack": ["Redaktə edilmiş paketi ixrac et", "Экспортировать отредактированный пакет"],
  "Choose at most 16 operations.": ["Ən çox 16 əməliyyat seçin.", "Выберите не более 16 операций."],
  "Fill in all operation fields.": ["Bütün əməliyyat xanalarını doldurun.", "Заполните все поля операции."],
  "Enter color pairs as from=to.": ["Rəng cütlərini köhnə=yeni şəklində yazın.", "Введите пары цветов в формате старый=новый."],
  "QA passed": ["Yoxlamadan keçdi", "Проверка пройдена"],
  "QA failed": ["Yoxlamadan keçmədi", "Проверка не пройдена"],
  "Invalid recipe JSON.": ["Resept JSON-u etibarsızdır.", "Некорректный JSON рецепта."],
  "Use recipe JSON before previewing.": ["Önizləmədən əvvəl JSON reseptini yükləyin.", "Сначала загрузите рецепт JSON."],
  "Preview passed. Apply when ready.": ["Önizləmə yoxlamadan keçdi. Hazır olanda tətbiq edin.", "Предпросмотр прошёл проверку. Теперь можно применить."],
  "Preview cannot be applied. Review QA and preview again.": ["Önizləmə tətbiq edilə bilməz. Yoxlama nəticələrinə baxın və yenidən önizləyin.", "Предпросмотр нельзя применить. Проверьте результаты и повторите."],
  "Preview again before applying.": ["Tətbiqdən əvvəl yenidən önizləyin.", "Перед применением повторите предпросмотр."],
  "Applied edits to {count} assets.": ["Dəyişikliklər {count} resursa tətbiq edildi.", "Правки применены к ресурсам: {count}."],
  "Undid last project change.": ["Son layihə dəyişikliyi geri alındı.", "Последнее изменение проекта отменено."],
  "Full": ["Dolu", "Полное"],
  "Original": ["Orijinal", "Исходное"],
  "Framing": ["Kadr doluluğu", "Кадрирование"],
  "Item kit 3/4": ["3/4 item dəsti", "Набор предметов 3/4"],
  "Item Kit": ["Əşya dəsti", "Набор предметов"],
  "Kit camera": ["Dəstin kamera bucağı", "Ракурс набора"],
  "Front view": ["Öndən görünüş", "Вид спереди"],
  "Three-quarter": ["3/4 baxış", "Вид в три четверти"],
  "Camera and pixel scale from project profile": ["Kamera və piksel miqyası layihə profilindən", "Ракурс и масштаб пикселя из профиля проекта"],
  "The project sets the view and the size of each pixel. This only affects new Item Kit renders.": ["Baxış bucağı və piksel ölçüsü layihə profilindən gəlir. Bu, yalnız əşya dəstinin yeni nəticələrinə aiddir.", "Ракурс и размер пикселя задаёт профиль проекта. Это влияет только на новые изображения набора предметов."],
  "{camera} · {scale}× pixel scale": ["{camera} · {scale}× piksel miqyası", "{camera} · масштаб {scale}×"],
  "Item Kit supports Three-quarter or Front, with pixel scale 1 or 2. Other camera notes are still saved in the profile.": ["Əşya dəstində Three-quarter (3/4) və Front (öndən) bucaqları, 1 və 2 piksel miqyası işləyir. Başqa bucaq qeydləri profildə saxlanır.", "Набор предметов поддерживает Three-quarter (три четверти) или Front (спереди) и масштаб пикселя 1 или 2. Остальные заметки о ракурсе сохраняются в профиле."],
  "In Generator Lab, Item Kit can use the project’s Front or Three-quarter camera and pixel scale 1 or 2. It does not reproject imported images.": ["Generator Lab-da Əşya dəsti profilin Front və ya Three-quarter bucağını, 1 və ya 2 piksel miqyasını götürə bilir. Gətirilən şəkillərin bucağı dəyişmir.", "В Generator Lab набор предметов может использовать ракурс Front или Three-quarter и масштаб пикселя 1 или 2 из профиля. Ракурс импортированных изображений не меняется."],
  "Kit size": ["Dəstin ölçüsü", "Размер набора"],
  "Design note": ["Dizayn qeydi", "Заметка о дизайне"],
  "Optional. Saved with the asset; does not change the artwork.": ["İstəyə görə. Resursla saxlanır, rəsmi dəyişmir.", "Необязательно. Сохраняется с ресурсом и не меняет изображение."],
  "Asset pivot X · px": ["Bağlama nöqtəsi X · px", "Опорная точка X · пкс"],
  "Asset pivot Y · px": ["Bağlama nöqtəsi Y · px", "Опорная точка Y · пкс"],
  "Generator catalog & limits": ["Generator kataloqu və limitlər", "Каталог генераторов и ограничения"],
  "Built-in procedural": ["Daxili prosedur generatoru", "Встроенный процедурный"],
  "Template-based": ["Şablon əsasında", "На основе шаблона"],
  "AI-assisted": ["AI dəstəyi ilə", "С помощью ИИ"],
  "Imported / sample artwork": ["İdxal / nümunə rəsmlər", "Импорт / образцы"],
  "Experimental": ["Eksperimental", "Экспериментальное"],
  "No entries currently designated.": ["Hələ bu kateqoriyaya aid element yoxdur.", "В этой категории пока нет элементов."],
  "Reusable asset · PNG + JSON": ["Təkrar istifadə olunan resurs · PNG + JSON", "Переиспользуемый ресурс · PNG + JSON"],
  "A directional sheet needs the same clip tags in every view. Use a single-view sheet if the clip is still in progress.": ["İstiqamətli sprite sheet üçün bütün görünüşlərdə klip etiketləri eyni olmalıdır. Klip hələ hazır deyilsə, bir görünüşün sheet-ini ixrac et.", "Для листа направлений теги клипов должны совпадать во всех ракурсах. Если клип ещё не готов, экспортируйте лист для одного ракурса."],
  "Layer mesh": ["Qatın deformasiya toru","Сетка слоя"],
  "Secondary bone": ["İkinci sümük","Вторая кость"],
  "Mesh weights": ["Torun çəkiləri","Веса сетки"],
  "Weight row {row}, column {column}": ["Çəki: {row}-ci sətir, {column}-ci sütun","Вес: строка {row}, столбец {column}"],
  "Top to bottom": ["Yuxarıdan aşağı","Сверху вниз"],
  "Left to right": ["Soldan sağa","Слева направо"],
  "Reverse weights": ["Çəkiləri tərsinə çevir","Инвертировать веса"],
  "Proposed mesh": ["Torla görünüş","С сеткой"],
  "Rigid comparison": ["Sərt bağla müqayisə","Жёсткая привязка"],
  "Preview this frame": ["Bu kadra bax","Просмотр этого кадра"],
  "Save mesh": ["Toru saxla","Сохранить сетку"],
  "Return to rigid binding": ["Sərt bağa qayıt","Вернуть жёсткую привязку"],
  "Weights run across the original canvas. 0 follows the primary bone; 1 follows the secondary bone. Preview a frame where the two bones move differently.": ["Çəkilər ilkin kətana tətbiq olunur. 0 əsas, 1 ikinci sümüyü izləyir. İki sümüyün fərqli hərəkət etdiyi kadra bax.","Веса охватывают исходный холст. 0 следует за основной костью, 1 за второй. Выберите кадр, где кости двигаются по-разному."],
  "Backup & recovery": ["Ehtiyat nüsxə və bərpa", "Резервное копирование и восстановление"],
  "Download a workspace backup with all projects and version history. Keep it somewhere separate.": ["Bütün layihələri və versiya tarixçəsini ehtiyat nüsxə kimi endirin. Nüsxəni ayrı yerdə saxlayın.", "Скачайте резервную копию со всеми проектами и историей версий. Храните её отдельно."],
  "Download workspace backup": ["Ehtiyat nüsxəni endir", "Скачать резервную копию"],
  "Recovery opens the saved project as a new editable copy. Existing projects stay unchanged. The copy does not include older revisions.": ["Bərpa layihəni redaktə edilə bilən yeni nüsxə kimi açır. Cari layihələr dəyişmir. Yeni nüsxədə əvvəlki versiyalar olmur.", "Проект откроется как новая редактируемая копия. Существующие проекты не изменятся. Предыдущие версии не копируются."],
  "Workspace backup file": ["Ehtiyat nüsxə faylı", "Файл резервной копии"],
  "Project to recover": ["Bərpa ediləcək layihə", "Проект для восстановления"],
  "Name for recovered copy": ["Bərpa edilmiş nüsxənin adı", "Имя восстановленной копии"],
  "64 MiB workspace limit. A project that exceeds the editable-project size limit cannot be copied in the browser.": ["Ehtiyat nüsxə limiti 64 MiB-dir. Redaktə edilə bilən layihə faylı limitini aşan layihə brauzerdə kopyalana bilmir.", "Резервная копия ограничена 64 МиБ. Проект, превышающий лимит редактируемого файла, нельзя скопировать в браузере."],
  "Inspect backup": ["Ehtiyat nüsxəni yoxla", "Проверить резервную копию"],
  "For larger workspaces or full-history recovery, use the local CLI. No history is deleted.": ["Daha böyük iş sahələri və ya bütün tarixçənin bərpası üçün yerli CLI-dən istifadə edin. Heç bir tarixçə silinmir.", "Для больших рабочих пространств или восстановления полной истории используйте локальный CLI. История не удаляется."],
  "Workspace backup exceeds the 64 MiB browser limit": ["Ehtiyat nüsxə brauzerin 64 MiB limitini aşır", "Резервная копия превышает браузерный лимит в 64 МиБ"],
  "Project recovered as a new copy": ["Layihə yeni nüsxə kimi bərpa edildi", "Проект восстановлен как новая копия"],
  "Recover as new project": ["Yeni layihə kimi bərpa et", "Восстановить как новый проект"],
  "Saved on {date}": ["Saxlanılıb: {date}", "Сохранён: {date}"],
  " (recovered)": [" (bərpa)", " (восстановлен)"],
  "Checking workspace backup…": ["Ehtiyat nüsxə yoxlanılır…", "Проверка резервной копии…"],
  "Workspace backup ready. Check your downloads.": ["Ehtiyat nüsxə hazırdır. Endirmələrə baxın.", "Резервная копия готова. Проверьте загрузки."],
  "Choose a valid Spriteforge workspace backup under 64 MiB": ["64 MiB-dən kiçik, etibarlı Spriteforge ehtiyat nüsxəsi seçin", "Выберите действительную резервную копию Spriteforge меньше 64 МиБ"],
  "File is not a Spriteforge workspace backup": ["Fayl Spriteforge ehtiyat nüsxəsi deyil", "Файл не является резервной копией Spriteforge"],
  "Workspace backup failed the integrity check": ["Ehtiyat nüsxə bütövlük yoxlamasından keçmədi", "Резервная копия не прошла проверку целостности"],
  "This SQLite file may need a WAL sidecar. Choose a standalone Spriteforge backup.": ["Bu SQLite faylına əlavə WAL faylı lazım ola bilər. Müstəqil Spriteforge ehtiyat nüsxəsi seçin.", "Этому файлу SQLite может требоваться отдельный WAL. Выберите автономную резервную копию Spriteforge."],
  "Bone curve editor": ["Sümük əyrisi redaktoru","Редактор кривой кости"],
  "Bone channel": ["Sümük kanalı","Канал кости"],
  "Curve preset": ["Əyri şablonu","Шаблон кривой"],
  "Ease in and out": ["Yavaş başla və bitir","Плавное начало и конец"],
  "Ease in": ["Yavaş başla","Плавное начало"],
  "Ease out": ["Yavaş bitir","Плавный конец"],
  "Replace existing keys between endpoints": ["Son nöqtələr arasındakı açarları əvəzlə","Заменить ключи между крайними кадрами"],
  "Bake bone curve": ["Sümük əyrisini kadrlara yaz","Записать кривую в кадры"],
  "Bone curve by elapsed time": ["Zamana görə sümük əyrisi","Кривая кости по времени"],
  "Frame values": ["Kadr dəyərləri","Значения кадров"],
  "Elapsed time": ["Keçən vaxt","Прошедшее время"],
  "Original key": ["Əvvəlki açar","Исходный ключ"],
  "Baked value": ["Yeni kadr dəyəri","Записанное значение"],
  "{count} frames to bake": ["{count} kadra yazılacaq","Кадров для записи: {count}"],
  "Preparing curve preview": ["Əyrinin önbaxışı hazırlanır","Подготовка предпросмотра кривой"],
  "Bake just one bone channel. Start and end need authored keys. Existing middle keys stay unless you enable replacement.": ["Yalnız bir sümük kanalı dəyişir. İlk və son kadrda açar lazımdır. Əvəzləmə seçilməsə, orta açarlar qalır.","Меняется только один канал кости. На крайних кадрах нужны ключи. Средние ключи сохраняются, пока не включена замена."],
  "Dashed: original keys. Solid: baked values. Larger dots: retained keys.": ["Qırıq xətt: əvvəlki açarlar. Bütöv xətt: yeni dəyərlər. Böyük nöqtələr: saxlanmış açarlar.","Пунктир: исходные ключи. Сплошная: новые значения. Крупные точки: сохранённые ключи."],
  "Active IK can override the displayed local pose on these frames:": ["Bu kadrlarda aktiv IK göstərilən lokal pozanı dəyişə bilər:","На этих кадрах активная IK может переопределить локальную позу:"],
  "Rotation limits clamp the rendered angle on these frames:": ["Bu kadrlarda fırlanma limiti görünən bucağı məhdudlaşdırır:","На этих кадрах ограничения вращения ограничивают отображаемый угол:"],
  "No unkeyed frames. Choose a wider range or allow key replacement.": ["Açarsız kadr yoxdur. Aralığı genişləndir və ya açarların əvəzlənməsinə icazə ver.","Нет кадров без ключей. Расширьте диапазон или разрешите замену ключей."],
  "Correct the frame or curve values to preview.": ["Önbaxış üçün kadr və ya əyri dəyərlərini düzəlt.","Исправьте параметры кадров или кривой для предпросмотра."],
  "Make a playable character": ["Oyunda işləyən personaj yarat", "Создать игрового персонажа"],
  "Open Character Creator": ["Personaj qurucusunu aç", "Открыть редактор персонажей"],
  "Start from a template for an animated character, or draw and import your own views. For a first custom clip, draw one pose, duplicate the frame and change the pose. In Frame settings, give both frames the same tag. Check the loop before exporting.": ["Animasiyalı personaj üçün şablondan başla və ya öz görünüşlərini çək və idxal et. İlk klip üçün bir poza çək, kadrın surətini yarat və pozanı dəyiş. Kadr parametrlərində hər iki kadra eyni etiketi ver. İxracdan əvvəl dövrü yoxla.", "Начните с анимированного шаблона или нарисуйте и импортируйте свои ракурсы. Для первого клипа нарисуйте позу, дублируйте кадр и измените позу. В настройках кадров укажите одинаковый тег для обоих кадров. Проверьте цикл перед экспортом."],
  "Character archetype": ["Personaj tipi","Тип персонажа"],
  "Animation library": ["Animasiya kitabxanası","Библиотека анимаций"],
  "Male traveler": ["Kişi səyyah","Путешественник"],
  "Female traveler": ["Qadın səyyah","Путешественница"],
  "Standard actions": ["Standart hərəkətlər","Стандартные действия"],
  "Extended actions": ["Geniş hərəkət dəsti","Расширенный набор действий"],
  "Numeric body proportions require a compatible humanoid rig; specify head, hips and four independent limb chains": ["Bədən nisbətləri uyğun insan skeleti tələb edir; baş, çanaq və dörd müstəqil ətraf zəncirini seçin.","Пропорции требуют совместимого скелета гуманоида: укажите голову, таз и четыре независимые цепи конечностей."],
  "Declare the actual humanoid roles; these are not inferred from the drawing.": ["İnsan skeletinin faktiki rollarını seçin; rəsmdən avtomatik təyin edilmir.","Укажите реальные роли костей гуманоида; рисунок их не определяет."],
  "Choose bone": ["Sümük seçin","Выберите кость"],
  "Choose IK chain": ["IK zəncirini seçin","Выберите цепь IK"],
  "Head bone": ["Baş sümüyü","Кость головы"],
  "Hips bone": ["Çanaq sümüyü","Кость таза"],
  "Near foot chain": ["Yaxın ayaq zənciri","Цепь ближней ноги"],
  "Far foot chain": ["Uzaq ayaq zənciri","Цепь дальней ноги"],
  "Near hand chain": ["Yaxın əl zənciri","Цепь ближней руки"],
  "Far hand chain": ["Uzaq əl zənciri","Цепь дальней руки"],
  "Create variant": ["Variant yarat","Создать вариант"],
  "Apply to all directions": ["Bütün istiqamətlərə tətbiq et","Применить ко всем направлениям"],
  "Custom body proportions": ["Fərdi bədən nisbətləri","Свои пропорции тела"],
  "Width ratio": ["En nisbəti","Коэффициент ширины"],
  "Height ratio": ["Hündürlük nisbəti","Коэффициент высоты"],
  "Creates a copy. Existing artwork, animation and the original rig stay in the project.": ["Surət yaradır. Orijinal rəsm, animasiya və skelet layihədə qalır.","Создаёт копию. Исходный рисунок, анимация и скелет остаются в проекте."],
  "Preview a transition": ["Keçidə əvvəlcədən bax","Предпросмотр перехода"],
  "Preview mode": ["Önizləmə rejimi","Режим предпросмотра"],
  "Blend skeleton poses": ["Skelet pozalarını qarışdır","Смешать позы скелета"],
  "Crossfade pixels": ["Piksel keçidi","Плавный переход пикселей"],
  "Transition samples": ["Keçid kadrları","Кадры перехода"],
  "This preview does not add or change frames.": ["Bu önizləmə kadrları əlavə etmir və dəyişmir.","Предпросмотр не добавляет и не изменяет кадры."],
  "Targets that switch at the midpoint": ["Ortada dəyişən hədəflər","Цели, переключаемые посередине"],
  "Look for single-frame shifts": ["Tək kadrlıq sürüşmələri axtar","Искать сдвиги в одном кадре"],
  "Check": ["Yoxla", "Проверить"],
  "Playback position {position}": ["Oynatma mövqeyi {position}", "Позиция воспроизведения {position}"],
  "Review part visibility": ["Hissələrin görünürlüyünü yoxla", "Проверить видимость частей"],
  "First part layer": ["Birinci hissənin layı", "Слой первой части"],
  "Second part layer": ["İkinci hissənin layı", "Слой второй части"],
  "No second layer": ["İkinci lay yoxdur", "Нет второго слоя"],
  "Minimum visible layers": ["Minimum görünən lay sayı", "Минимум видимых слоёв"],
  "Use the selected clip and views. Choose a lower minimum for natural overlap; this is a review, not anatomical approval.": ["Seçilmiş klip və istiqamətlər yoxlanılır. Təbii örtülmə üçün minimumu azaldın; bu, anatomik qəbul yox, diaqnostikadır.", "Проверяются выбранные клип и ракурсы. При естественном перекрытии уменьшите минимум; это диагностика, не анатомическое одобрение."],
  "Choose distinct layers common to the selected views and a valid minimum.": ["Seçilmiş istiqamətlər üçün ortaq, fərqli laylar və düzgün minimum seçin.", "Выберите разные общие слои для выбранных ракурсов и допустимый минимум."],
  "Part visibility (review only)": ["Hissə görünürlüyü (yalnız baxış üçün)", "Видимость частей (только для проверки)"],
  "Below minimum: {below}/{checked} positions; not comparable: {unavailable}.": ["Minimumdan aşağı: {below}/{checked} mövqe; müqayisə edilə bilmir: {unavailable}.", "Ниже минимума: {below}/{checked} позиций; несопоставимо: {unavailable}."],
  "Minimum observed: {layers} visible layers, {pixels} visible pixels.": ["Müşahidə olunan minimum: {layers} görünən lay, {pixels} görünən piksel.", "Наблюдаемый минимум: {layers} видимых слоёв, {pixels} видимых пикселей."],
  "More positions below minimum: {count}": ["Minimumdan aşağı digər mövqelər: {count}", "Другие позиции ниже минимума: {count}"],
  "Visibility counts do not infer anatomy, direction or the artistic quality of a pose.": ["Görünürlük sayları anatomiyanı, istiqaməti və ya pozanın bədii keyfiyyətini müəyyən etmir.", "Подсчёт видимости не определяет анатомию, направление или художественное качество позы."],
  "Part visibility below minimum": ["Hissə görünürlüyü minimumdan aşağıdır", "Видимость части ниже минимума"],
  "Visibility not comparable": ["Görünürlüyü dəqiq müqayisə etmək olmur", "Невозможно точно сравнить видимость"],
  "Possible color reversal": ["Mümkün rəng yanıb-sönməsi", "Возможное мерцание цвета"],
  "Possible small disconnected fragment": ["Mümkün kiçik ayrı piksel qrupu", "Возможная отдельная группа пикселей"],
  "visible": ["görünür", "виден"],
  "hidden": ["gizlidir", "скрыт"],
  "partly occluded": ["qismən örtülüb", "частично перекрыт"],
  "fully occluded": ["tam örtülüb", "полностью перекрыт"],
  "empty source": ["mənbə layı boşdur", "исходный слой пуст"],
  "empty placed layer": ["yerləşdirilmiş lay boşdur", "размещённый слой пуст"],
  "Measure planted-foot drift": ["Dayaq ayağının sürüşməsini ölç", "Измерить скольжение опорной ноги"],
  "Planted bone": ["Dayaq sümüyü", "Опорная кость"],
  "First planted position": ["İlk dayaq mövqeyi", "Первая опорная позиция"],
  "Last planted position": ["Son dayaq mövqeyi", "Последняя опорная позиция"],
  "Drift axis": ["Sürüşmə oxu", "Ось скольжения"],
  "X and Y": ["X və Y", "X и Y"],
  "X only": ["Yalnız X", "Только X"],
  "Y only": ["Yalnız Y", "Только Y"],
  "Use inclusive positions in clip playback order, starting at 1, and signed world speed in sprite pixels per second. Leave both speeds at 0 for a stationary stance.": ["Klipin oynatma sırası ilə 1-dən başlayan mövqeləri seç; ilk və son mövqe ölçüyə daxildir. İşarəli sürəti sprite pikseli/saniyə ilə yaz. Yerində dayanma üçün hər iki sürəti 0 saxla.", "Укажите включительные позиции в порядке воспроизведения клипа, начиная с 1. Скорость со знаком задаётся в пикселях спрайта в секунду. Для неподвижной опоры оставьте обе скорости равными 0."],
  "This measures one bone in the selected view only, with a 0.5 px tolerance. With all directions on, the other views still get the visual checks.": ["Seçilmiş görünüşdə yalnız bir sümük 0,5 piksel həddi ilə ölçülür. Bütün istiqamətlər seçilərsə, digər görünüşlərdə də vizual yoxlamalar aparılır.", "Измеряется только одна кость в выбранном ракурсе с допуском 0,5 пикселя. Если включены все направления, для остальных выполняются визуальные проверки."],
  "Choose two or more planted positions within this clip.": ["Bu klipdə ən azı iki dayaq mövqeyi seç.", "Выберите не менее двух опорных позиций в этом клипе."],
  "Planted-foot drift: {drift} px / {tolerance} px at position {position} ({view}, {bone}, {axis}).": ["Dayaq ayağının sürüşməsi: {drift} px / {tolerance} px, mövqe {position} ({view}, {bone}, {axis}).", "Скольжение опорной ноги: {drift} px / {tolerance} px, позиция {position} ({view}, {bone}, {axis})."],
  "Planted-foot drift not checked.": ["Dayaq ayağının sürüşməsi yoxlanılmadı.", "Скольжение опорной ноги не проверялось."],
  "Possible frame shifts (review only)": ["Mümkün kadr sürüşmələri (yalnız baxış üçün)","Возможные сдвиги кадров (только для проверки)"],
  "Compare frames": ["Kadrları müqayisə et","Сравните кадры"],
  "Only exact whole-sprite shifts are reported. Intentional motion can match.": ["Yalnız bütün sprite eynilə sürüşəndə göstərilir. Qəsdən yaradılmış hərəkət də uyğun gələ bilər.","Показаны только точные сдвиги всего спрайта. Задуманные движения могут совпасть."],
  "candidates in total": ["mümkün sürüşmə","возможных сдвигов"],
  "Animation quality audit": ["Animasiya yoxlaması","Проверка анимации"],
  "Animation audit samples": ["Animasiya yoxlama kadrları","Кадры проверки анимации"],
  "No issue detected by these checks.": ["Bu yoxlamalar problem tapmadı.","Эти проверки не обнаружили проблем."],
  "issues in total": ["problem","проблем всего"],
  "Bone rotation limits": ["Sümüyün dönmə limitləri","Ограничения вращения кости"],
  "Minimum degrees": ["Minimum bucaq","Минимальный угол"],
  "Maximum degrees": ["Maksimum bucaq","Максимальный угол"],
  "Remove limits": ["Limitləri sil","Удалить ограничения"],
  "Lock a planted foot": ["Dayaq ayağını kilidlə","Зафиксировать опорную ногу"],
  "World speed X · px/s": ["Oyunda X sürəti · px/s","Скорость X в игре · пикс/с"],
  "World speed Y · px/s": ["Oyunda Y sürəti · px/s","Скорость Y в игре · пикс/с"],
  "Uses the first frame as the contact point. An unreachable edit does not save.": ["İlk kadr təmas nöqtəsidir. Mümkün olmayan poza saxlanmır.","Первый кадр задаёт точку контакта. Недостижимая поза не сохраняется."],
  "Hitboxes and sockets": ["Zərbə sahələri və bağlama nöqtələri","Зоны попадания и точки крепления"],
  "gameMetadata.title": ["Zərbə sahələri və bağlama nöqtələri","Зоны попадания и точки крепления"],
  "gameMetadata.hitboxes": ["Zərbə sahələri","Зоны атаки"],
  "gameMetadata.hurtboxes": ["Zərər alma sahələri","Уязвимые зоны"],
  "gameMetadata.sockets": ["Bağlama nöqtələri","Точки крепления"],
  "gameMetadata.hint": ["Sahələri kadr üzrə, bağlama nöqtələrini isə personaj üzrə düzəlt.","Настройте зоны покадрово, а точки крепления для персонажа."],
  "gameMetadata.add": ["Əlavə et","Добавить"],
  "gameMetadata.remove": ["Sil","Удалить"],
  "gameMetadata.save": ["Saxla","Сохранить"],
  "gameMetadata.close": ["Bağla","Закрыть"],
  "gameMetadata.name": ["Ad","Имя"],
  "gameMetadata.x": ["X","X"],
  "gameMetadata.y": ["Y","Y"],
  "gameMetadata.width": ["En","Ширина"],
  "gameMetadata.height": ["Hündürlük","Высота"],
  "gameMetadata.bone": ["Sümük","Кость"],
  "gameMetadata.canvas": ["Kətan","Холст"],
  "gameMetadata.saveSocket": ["Bağlama nöqtəsini saxla","Сохранить точку крепления"],
  "gameMetadata.socketPositions": ["Bu kadrda bağlama nöqtələri","Точки крепления в этом кадре"],
  "Pose library": ["Poza kitabxanası","Библиотека поз"],
  "Save current pose": ["Cari pozanı saxla","Сохранить текущую позу"],
  "Apply saved pose": ["Saxlanmış pozanı tətbiq et","Применить сохранённую позу"],
  "Delete saved pose": ["Saxlanmış pozanı sil","Удалить сохранённую позу"],
  "Pose name": ["Pozanın adı","Имя позы"],
  "Saved pose": ["Saxlanmış poza","Сохранённая поза"],
  "Replace pose with the same name": ["Eyniadlı pozanı əvəzlə","Заменить одноимённую позу"],
  "Pose application": ["Pozanı tətbiq etmə üsulu","Применение позы"],
  "Mirror pose": ["Pozanı güzgü ilə çevir","Отразить позу"],
  "Update pose library": ["Poza kitabxanasını yenilə","Обновить библиотеку поз"],
  "Preview speed": ["Önbaxış sürəti","Скорость просмотра"],
  "Select frames": ["Kadrları seç","Выбрать кадры"],
  "Edit selected frames": ["Seçilmiş kadrları redaktə et","Изменить выбранные кадры"],
  "Clear frame selection": ["Kadr seçimini təmizlə","Снять выбор кадров"],
  "{count} frames selected": ["{count} kadr seçilib","Выбрано кадров: {count}"],
  "Timeline frames": ["Zaman xəttinin kadrları","Кадры временной шкалы"],
  "Frame {number}": ["Kadr {number}","Кадр {number}"],
  "Clip": ["Klip", "Клип"],
  "Animation preview board": ["Animasiya önbaxış paneli","Панель просмотра анимации"],
  "Preview time": ["Önbaxış vaxtı","Время просмотра"],
  "Pixel scale": ["Piksel miqyası","Масштаб пикселей"],
  "Play preview": ["Önbaxışı oynat","Воспроизвести предпросмотр"],
  "Pause preview": ["Önbaxışı dayandır","Приостановить предпросмотр"],
  "Clip unavailable in this direction": ["Bu istiqamətdə klip yoxdur","Клип для этого направления недоступен"],
  "Clip available in {available} of {total} directions": ["Klip {total} istiqamətdən {available}-də mövcuddur", "Клип доступен в {available} из {total} направлений"],
  "Frame {frame} · {duration} ms": ["Kadr {frame} · {duration} ms","Кадр {frame} · {duration} мс"],
  "Compare matching clips at the same elapsed time without changing any frame.": ["Heç bir kadrı dəyişmədən uyğun klipləri eyni vaxtda müqayisə et.","Сравнивайте клипы на одном моменте времени, не меняя кадры."],
  "Set frame timing or tag": ["Kadrın müddətini və ya teqini dəyiş","Изменить длительность или тег кадра"],
  "Duplicate selected frames": ["Seçilmiş kadrları çoxalt","Дублировать выбранные кадры"],
  "Copy pose to selected frames": ["Pozanı seçilmiş kadrlara köçür","Скопировать позу в выбранные кадры"],
  "Delete selected frames": ["Seçilmiş kadrları sil","Удалить выбранные кадры"],
  "Set duration": ["Müddəti seç","Задать длительность"],
  "Set tag": ["Teqi seç","Задать тег"],
  "Source frame": ["Mənbə kadr","Исходный кадр"],
  "Copies only the pose, not timing or artwork.": ["Müddət və təsvir deyil, yalnız poza köçürülür.","Копируется только поза, без длительности и рисунка."],
  "Deletes these frames. One Undo restores the entire selection.": ["Bu kadrları silir. Bir dəfə geri alanda bütün seçim bərpa olunur.","Удаляет эти кадры. Одна отмена восстановит всё выделение."],
  "Apply to selection": ["Seçilənlərə tətbiq et","Применить к выбранным"],
  "Ease between layer keys": ["Qat açarları arasında keçid","Плавность между ключами слоя"],
  "Easing curve": ["Keçid əyrisi","Кривая плавности"],
  "Apply easing": ["Keçidi tətbiq et","Применить плавность"],
  "Interpolates offset and opacity. Cel pixels and both endpoint keys stay unchanged.": ["Mövqe və şəffaflığı hesablayır. Piksellər və hər iki son açar dəyişmir.","Интерполирует смещение и непрозрачность. Пиксели и крайние ключи не меняются."],
  "Restore base pixels": ["Baza piksellərini bərpa et","Восстановить исходные пиксели"],
  "Restore base pixels and keys": ["Pikselləri və açarları bərpa et","Восстановить исходные пиксели и ключи"],
  "Link cel pixels to a frame": ["Pikselləri başqa kadra bağla","Связать пиксели с кадром"],
  "Unlink cel pixels": ["Piksel bağını ayır","Разорвать связь пикселей"],
  "Link pixels": ["Pikselləri bağla","Связать пиксели"],
  "Linked frames share pixels but keep their own motion keys.": ["Bağlı kadrlar eyni pikselləri paylaşır, amma hərəkət açarları ayrı qalır.","Связанные кадры используют общие пиксели, но сохраняют свои ключи движения."],
  "Four views": ["Dörd görünüş","Четыре ракурса"],
  "Eight views": ["Səkkiz görünüş","Восемь ракурсов"],
  "Preview eight views": ["Səkkiz görünüşə önbaxış","Просмотр восьми ракурсов"],
  "All eight directions": ["Bütün səkkiz istiqamət","Все восемь направлений"],
  "Down-left": ["Aşağı-sol","Вниз-влево"],
  "Down-right": ["Aşağı-sağ","Вниз-вправо"],
  "Up-left": ["Yuxarı-sol","Вверх-влево"],
  "Up-right": ["Yuxarı-sağ","Вверх-вправо"],
  "Blank canvases use the size below. All views need the same size.": ["Boş kətanlar aşağıdakı ölçüdə yaranır. Bütün görünüşlərin ölçüsü eyni olmalıdır.","Размер пустых холстов указан ниже. Все ракурсы должны иметь один размер."],
  "Eight-direction sprite sheet · PNG + JSON": ["Səkkiz istiqamətli sprite cədvəli · PNG + JSON","Лист спрайтов на восемь направлений · PNG + JSON"],
  "Godot 4 · all directions": ["Godot 4 · bütün istiqamətlər","Godot 4 · все направления"],
  "Unity · atlas and player": ["Unity · atlas və animasiya pleyeri","Unity · атлас и проигрыватель"],
  "Start from a built-in template": ["Hazır şablondan başla", "Начать со встроенного шаблона"],
  "Build your character": ["Öz personajını yarat","Создать своего персонажа"],
  "New character": ["Yeni personaj","Новый персонаж"],
  "Blank canvas": ["Boş kətan","Пустой холст"],
  "Or upload PNG": ["Və ya PNG yüklə","Или загрузите PNG"],
  "Canvas and optional rig": ["Kətan və istəyə bağlı skelet","Холст и необязательный скелет"],
  "Rig template": ["Skelet şablonu","Шаблон скелета"],
  "Keep existing animation": ["Mövcud animasiyanı saxla","Сохранить существующую анимацию"],
  "Choose existing artwork, upload a PNG, or start with a blank canvas for each direction.": ["Hər istiqamət üçün mövcud rəsmi seç, PNG yüklə və ya boş kətandan başla.","Для каждого вида выберите рисунок, загрузите PNG или начните с пустого холста."],
  "Blank canvases use the size below. All four views need the same size.": ["Boş kətanlar aşağıdakı ölçüdə yaranır. Dörd görünüşün ölçüsü eyni olmalıdır.","Пустые холсты используют размер ниже. Все четыре вида должны быть одного размера."],
  "A rig template needs static layered assets. It transfers idle and walk, not tool artwork.": ["Skelet şablonu statik, laylı rəsmlər üçündür. Dayanma və gedişi köçürür, alət rəsmlərini yox.","Для шаблона нужны послойные статичные изображения. Переносятся покой и ходьба, но не инструменты."],
  "Preview four views": ["Dörd görünüşə bax","Предпросмотр четырёх видов"],
  "Create editable set": ["Redaktə olunan dəsti yarat","Создать редактируемый набор"],
  "Front, left, right and back": ["Ön, sol, sağ və arxa","Вид спереди, слева, справа и сзади"],
  "Unbound layers": ["Bağlanmamış qatlar","Непривязанные слои"],
  "The foot anchors differ between views.": ["Ayaqların dayaq nöqtələri görünüşlərdə fərqlidir.","Точки опоры ног различаются между видами."],
  "Shared clips": ["Ortaq kliplər","Общие клипы"],
  "No shared animation tag yet. Match tags before exporting.": ["Hələ ortaq klip etiketi yoxdur. İxracdan əvvəl etiketləri uyğunlaşdır.","Общих тегов пока нет. Согласуйте теги перед экспортом."],
  "Match artwork layers": ["Rəsm qatlarını uyğunlaşdır","Сопоставить слои рисунка"],
  "Match by name": ["Ada görə uyğunlaşdır","Сопоставить по имени"],
  "Choose a PNG under 3.7 MB.": ["3,7 MB-dan kiçik PNG seç.","Выберите PNG размером до 3,7 МБ."],
  "Could not read this PNG.": ["Bu PNG oxunmadı.","Не удалось прочитать PNG."],
  "Front (down) · source": ["Ön görünüşün mənbəyi","Источник вида спереди"],
  "Left · source": ["Sol görünüşün mənbəyi","Источник вида слева"],
  "Right · source": ["Sağ görünüşün mənbəyi","Источник вида справа"],
  "Back (up) · source": ["Arxa görünüşün mənbəyi","Источник вида сзади"],
  "Four-direction sprite sheet · PNG + JSON": ["Dörd istiqamətli sprite sheet · PNG + JSON", "Спрайт-лист четырех направлений · PNG + JSON"],
  "Godot 4 · all four directions": ["Godot 4 · dörd istiqamət", "Godot 4 · четыре направления"],
  "Swap appearance in all directions": ["Bütün istiqamətlərdə görünüşü dəyiş", "Заменить внешний вид во всех направлениях"],
  "Duplicate all directions": ["Dörd istiqaməti kopyala", "Копировать все направления"],
  "Apply to all four directions": ["Dörd istiqamətə tətbiq et", "Применить ко всем четырем направлениям"],
  "Create another compatible four-direction set first.": ["Əvvəl uyğun dörd istiqamətli personaj dəsti yarat.", "Сначала создайте другой совместимый комплект четырех направлений."],
  "Modular character study": ["Modul personaj dəsti", "Модульный персонаж"],
  "Hand prop": ["Əl əşyası", "Предмет в руке"],
  "Swap appearance": ["Görünüşü dəyiş", "Заменить внешний вид"],
  "Appearance source": ["Görünüş mənbəyi", "Источник внешнего вида"],
  "Appearance slot": ["Görünüş hissəsi", "Область внешнего вида"],
  "lantern": ["Fənər", "Фонарь"],
  "parcel": ["Bağlama", "Сверток"],
  "headwear": ["Baş geyimi", "Головной убор"],
  "hair": ["Saç", "Волосы"],
  "outfit": ["Üst geyim", "Одежда"],
  "footwear": ["Ayaqqabı", "Обувь"],
  "trousers": ["Şalvar", "Брюки"],
  "scarf": ["Şərf", "Шарф"],
  "backpack": ["Çanta", "Рюкзак"],
  "prop": ["Əl əşyası", "Предмет в руке"],
  "weapon": ["Silah", "Оружие"],
  "Body proportions": ["Bədən proporsiyaları", "Пропорции тела"],
  "standard": ["Standart", "Стандартные"],
  "compact": ["Yığcam", "Компактные"],
  "slender": ["İncə", "Стройные"],
  "Create body variant": ["Bədən variantı yarat", "Создать вариант тела"],
  "Secondary motion": ["İkinci dərəcəli hərəkət", "Вторичное движение"],
  "Hair motion %": ["Saç hərəkəti %", "Движение волос %"],
  "Coat motion %": ["Palto hərəkəti %", "Движение пальто %"],
  "Scarf motion %": ["Şərf hərəkəti %", "Движение шарфа %"],
  "Recalculates hair, coat and scarf keys using the existing body poses and clip timing.": ["Saç, palto və şərf açar kadrlarını mövcud bədən pozaları və klip vaxtları əsasında yenidən hesablayır.", "Пересчитывает ключи волос, пальто и шарфа по существующим позам тела и времени клипов."],
  "Retargets the current standard character and its appearance to a new editable body. The master stays available.": ["Standart personajı görünüşü ilə yeni, redaktə edilə bilən bədənə uyğunlaşdırır. Əsas personaj əlçatan qalır.", "Переносит стандартного персонажа с его внешним видом на новое редактируемое тело. Мастер остается доступен."],
  "Map hair colors": ["Saç rənglərini dəyiş", "Заменить цвета волос"],
  "Replace painted cels in this slot": ["Bu hissədə çəkilmiş kadrları əvəz et", "Заменить нарисованные кадры в этой области"],
  "Uses the source artwork with this character’s existing rig and clip timings.": ["Mənbə rəsmini bu personajın mövcud skeleti və animasiya vaxtları ilə istifadə edir.", "Использует исходный рисунок с существующим скелетом и временем клипов персонажа."],
  "Enter one original and replacement hex color per line. Only hair layers and their painted cels are changed.": ["Hər sətirdə bir ilkin və yeni HEX rəngi yaz. Yalnız saç qatları və həmin qatların çəkilmiş kadrları dəyişir.", "Введите исходный и новый HEX-цвет в каждой строке. Изменяются только слои волос и их кадры."],
  "Original and replacement colors": ["İlkin və yeni rənglər", "Исходные и новые цвета"],
  "Create another compatible character to use as an appearance source.": ["Görünüş mənbəyi üçün başqa uyğun personaj yarat.", "Создайте другого совместимого персонажа в качестве источника внешнего вида."],
  "Skeletal farming set": ["Skeletli əkinçilik dəsti", "Набор фермерских анимаций со скелетом"],
  "Rig character": ["Skeletli personaj", "Персонаж со скелетом"],
  "Forest Traveler": ["Meşə səyyahı", "Лесной странник"],
  "Orchard Keeper": ["Bağban", "Садовник"],
  "Add bone": ["Sümük əlavə et", "Добавить кость"],
  "Edit rest offset": ["Sümüyün ilkin yerini dəyiş", "Изменить исходное смещение кости"],
  "Bone ID": ["Sümük identifikatoru", "Идентификатор кости"],
  "Parent bone": ["Üst sümük", "Родительская кость"],
  "Bind layer to bone": ["Qatı sümüyə bağla", "Привязать слой к кости"],
  "Unbound": ["Bağlanmayıb", "Без привязки"],
  "Add IK chain": ["IK zənciri əlavə et", "Добавить цепь IK"],
  "Upper bone": ["Başlanğıc sümüyü", "Начальная кость"],
  "Lower bone": ["Orta sümük", "Средняя кость"],
  "End bone": ["Son sümük", "Конечная кость"],
  "Bend direction": ["Bükülmə istiqaməti", "Направление сгиба"],
  "Positive": ["Müsbət", "Положительное"],
  "Negative": ["Mənfi", "Отрицательное"],
  "Reuse skeleton": ["Skeleti təkrar istifadə et", "Переиспользовать скелет"],
  "Rig template": ["Skelet şablonu", "Шаблон скелета"],
  "Creates a separate asset with this artwork and the template poses. Layers with matching names are bound automatically.": [
    "Bu təsvir və şablon pozaları əsasında ayrıca aktiv yaradır. Adları uyğun gələn qatlar avtomatik bağlanır.",
    "Создаёт отдельный объект с этим рисунком и позами шаблона. Слои с совпадающими именами привязываются автоматически."
  ],
  "Skeletal walk and water": ["Skeletlə yerimə və suvarma", "Ходьба и полив со скелетом"],
  "Skeletal tool study": ["Skeletlə suvarma və balta", "Полив и топор со скелетом"],
  "Target space": ["Hədəfin koordinat sistemi", "Система координат цели"],
  "Canvas point": ["Kətan nöqtəsi", "Точка на холсте"],
  "Follow bone": ["Sümüyü izlə", "Следовать за костью"],
  "Target bone": ["Hədəf sümüyü", "Целевая кость"],
  "Match target bone angle": ["Hədəf sümüyünün bucağını izlə", "Повторять угол целевой кости"],
  "Show skeleton": ["Skeleti göstər", "Показать скелет"],
  "Edit bone pose": ["Sümük pozasını dəyiş", "Изменить позу кости"],
  "Edit IK target": ["IK hədəfini dəyiş", "Изменить цель IK"],
  "Bone": ["Sümük", "Кость"],
  "IK chain": ["IK zənciri", "Цепь IK"],
  "Target X": ["Hədəf X", "Цель X"],
  "Target Y": ["Hədəf Y", "Цель Y"],
  "Pin to target": ["Hədəfə sabitlə", "Закрепить на цели"],
  "Attach layer": ["Qatı bağla", "Прикрепить слой"],
  "Detach layer": ["Qatı ayır", "Отсоединить слой"],
  "Parent layer": ["Daşıyıcı qat", "Родительский слой"],
  "Socket X": ["Bağlama nöqtəsi X", "Точка крепления X"],
  "Socket Y": ["Bağlama nöqtəsi Y", "Точка крепления Y"],
  "Grip X": ["Tutacaq X", "Точка хвата X"],
  "Grip Y": ["Tutacaq Y", "Точка хвата Y"],
  "The grip is on the selected layer. The socket is on the parent layer. Frame offsets can fine-tune the grip placement.": [
    "Tutacaq seçilmiş qatda, bağlama nöqtəsi daşıyıcı qatdadır. Kadr yerdəyişmələri ilə tutacağın yerini dəqiqləşdirə bilərsiniz.",
    "Точка хвата находится на выбранном слое, а точка крепления — на родительском. Смещения кадров позволяют уточнить положение хвата."
  ],
  "Frame layer order": ["Kadrın qat sırası", "Порядок слоёв кадра"],
  "Reference layer": ["İstinad qatı", "Опорный слой"],
  "Draw selected layer": ["Seçilmiş qatı göstər", "Рисовать выбранный слой"],
  "Behind reference": ["İstinad qatının arxasında", "За опорным слоем"],
  "In front of reference": ["İstinad qatının önündə", "Перед опорным слоем"],
  "Restore default stack for this frame": ["Bu kadrda ilkin qat sırasını bərpa et", "Восстановить порядок слоёв в этом кадре"],
  "This change applies only to the current frame.": ["Bu dəyişiklik yalnız cari kadra aiddir.", "Изменение применяется только к текущему кадру."],
  "Bind layers to joint": ["Qatları oynağa bağla", "Привязать слои к суставу"],
  "Choose the arm, hand and weapon. They will rotate together around the same pivot.": ["Qolu, əli və silahı seçin. Onlar eyni nöqtə ətrafında birlikdə dönəcək.", "Выберите руку, кисть и оружие. Они будут вращаться вокруг общей точки."],
  "Joint name": ["Oynağın adı", "Название сустава"],
  "Bind layers": ["Qatları bağla", "Связать слои"],
  "Pose joint": ["Oynağı hərəkət etdir", "Задать позу сустава"],
  "Remove joint": ["Oynağı sil", "Удалить сустав"],
  "Joint": ["Oynaq", "Сустав"],
  "Apply pose": ["Pozanı tətbiq et", "Применить позу"],
  "Removing a joint resets its rotation in every frame.": ["Oynaq silinəndə bütün kadrlarda dönmə sıfırlanır.", "При удалении сустава вращение сбрасывается во всех кадрах."],
  "Separate selected pixels": ["Seçilmiş pikselləri ayır", "Отделить выбранные пиксели"],
  "Select an area on the canvas first. Selected pixels move to a new layer across all frames.": ["Əvvəlcə kətanda sahə seçin. Seçilmiş piksellər bütün kadrlarda yeni qata köçürülür.", "Сначала выделите область на холсте. Выбранные пиксели будут перенесены на новый слой во всех кадрах."],
  "New layer name": ["Yeni qatın adı", "Имя нового слоя"],
  "Separated part": ["Ayrılmış hissə", "Отделённая часть"],
  "This works with raster layers without masks. Semi-transparent selections use a 50% threshold.": ["Maskasız rastr qatlarda işləyir. Yarımşəffaf seçimlərdə 50% həddi tətbiq edilir.", "Работает с растровыми слоями без масок. Для полупрозрачного выделения применяется порог 50%."],
  "Separate": ["Ayır", "Отделить"],
  "Rotate layers together": ["Qatları birlikdə döndər", "Повернуть слои вместе"],
  "Choose the arm and equipment to rotate together around one pivot. This writes pixels into the selected frames.": ["Qol və avadanlığı seçin. Onlar eyni nöqtə ətrafında birlikdə dönəcək. Nəticə seçilmiş kadrlara yazılır.", "Выберите руку и снаряжение для поворота вокруг общей точки. Результат записывается в выбранные кадры."],
  "Pivot X": ["Dönmə nöqtəsi X", "Точка вращения X"],
  "Pivot Y": ["Dönmə nöqtəsi Y", "Точка вращения Y"],
  "Source frame": ["Mənbə kadr", "Исходный кадр"],
  "Start angle °": ["Başlanğıc bucağı °", "Начальный угол °"],
  "End angle °": ["Son bucaq °", "Конечный угол °"],
  "Pixels beyond the canvas are clipped. Duplicate the asset first if you need to keep the original frames.": ["Kətandan kənara çıxan piksellər kəsilir. Orijinal kadrlar lazımdırsa, əvvəlcə assetin surətini yaradın.", "Пиксели за краем холста обрезаются. Если нужно сохранить исходные кадры, сначала создайте копию."],
  "Rotate frames": ["Kadrları döndər", "Повернуть кадры"],
  "Create character variant": ["Personaj variantı yarat", "Создать вариант персонажа"],
  "Creates a new character using the original generator settings. Hand-painted edits are not copied.": ["İlkin generator parametrləri ilə yeni personaj yaradır. Əllə çəkilmiş dəyişikliklər köçürülmür.", "Создаёт нового персонажа с исходными настройками генератора. Ручные правки не копируются."],
  "Outfit color": ["Geyimin rəngi", "Цвет одежды"],
  "Hairstyle": ["Saç düzümü", "Причёска"],
  "Short": ["Qısa", "Короткие"],
  "Long": ["Uzun", "Длинные"],
  "Backpack": ["Bel çantası", "Рюкзак"],
  "Feather": ["Lələk", "Перо"],
  "Show scarf": ["Şərfi göstər", "Показать шарф"],
  "Hair": ["Saç", "Волосы"],
  "Export selected asset and dependencies": ["Seçilmiş resursu və asılı resursları ixrac et", "Экспортировать ресурс и его зависимости"],
  "Selected asset": ["Seçilmiş resurs", "Выбранный ресурс"],
  "Only the selected asset and its required dependencies will be included. Other assets are omitted. Export does not change the source project.": ["Yalnız seçilmiş resurs və onun lazımi asılı resursları daxil edilir. Digər resurslar daxil edilmir. İxrac mənbə layihəni dəyişmir.", "В файл войдут выбранный ресурс и его зависимости. Остальные ресурсы не включаются. Экспорт не изменяет исходный проект."],
  "Use Save editable project for the complete project.": ["Bütöv layihə üçün «Redaktə edilən layihəni saxla» seçimini istifadə et.", "Для полного проекта выберите «Сохранить редактируемый проект»."],
  "Prepare archive": ["Arxivi hazırla", "Подготовить архив"],
  "Download selected archive": ["Seçilmiş arxivi endir", "Скачать выбранный архив"],
  "Selected editable archive saved": ["Seçilmiş redaktə olunan arxiv saxlanıldı", "Выбранный редактируемый архив сохранён"],
  "Selected assets": ["Seçilmiş resurslar", "Выбранные ресурсы"],
  "Retained assets (including dependencies)": ["Saxlanılan resurslar (asılı resurslarla)", "Сохранённые ресурсы (включая зависимости)"],
  "Omitted prop brush presets": ["Daxil edilməyən prop fırça ayarları", "Не включённые наборы кистей объектов"],
  "Omitted material brush presets": ["Daxil edilməyən material fırça ayarları", "Не включённые наборы кистей материалов"],
  "Presets referring to assets outside the retained set are omitted.": ["Saxlanılan dəstdən kənar resurslara istinad edən fırça ayarları daxil edilmir.", "Наборы кистей, ссылающиеся на ресурсы вне сохраняемого набора, не включаются."],
  "Omitted assets": ["Daxil edilməyən resurslar", "Не включённые ресурсы"],
  "Raw blob size": ["Xam məlumatın həcmi", "Объём исходных данных"],
  "Archive file size": ["Arxiv faylının həcmi", "Размер файла архива"],
  "Archive ready. Review the counts and download.": ["Arxiv hazırdır. Göstəriciləri yoxla və endir.", "Архив готов. Проверьте показатели и скачайте."],
  "Project or selection changed. Reopen selected export.": ["Layihə və ya seçim dəyişib. Seçilmiş ixracı yenidən aç.", "Проект или выбор изменился. Откройте выбранный экспорт снова."],
  "Could not prepare selected archive": ["Seçilmiş arxivi hazırlamaq mümkün olmadı", "Не удалось подготовить выбранный архив"],
  "Save editable project": ["Redaktə edilən layihəni saxla", "Сохранить редактируемый проект"],
  "Game export makes files for another app. To keep editing layers and rigs here, save an editable project.": ["Oyun ixracı başqa proqram üçün fayl yaradır. Qatları və skeleti burada redaktə etməyə davam etmək üçün redaktə olunan layihəni saxlayın.", "Игровой экспорт создаёт файлы для другого приложения. Чтобы продолжить править слои и скелет здесь, сохраните редактируемый проект."],
  "Frames and metadata only. The editable layers and rig are not included.": ["Yalnız kadrlar və metadata. Redaktə olunan qatlar və skelet daxil deyil.", "Только кадры и метаданные. Редактируемые слои и скелет не включены."],
  "Runtime images and animation metadata. This does not save the editable project.": ["Oyun üçün şəkillər və animasiya məlumatları. Bu, redaktə olunan layihəni saxlamır.", "Изображения и метаданные анимации для игры. Редактируемый проект не сохраняется."],
  "Asset delivery ZIP. For a restorable project or version history, use the save or backup options above.": ["Assetləri ötürmək üçün ZIP. Layihəni və ya versiya tarixçəsini bərpa etmək üçün yuxarıdakı saxlama və ehtiyat nüsxə seçimlərindən istifadə edin.", "ZIP для передачи ресурсов. Для восстановления проекта или истории версий используйте сохранение или резервную копию выше."],
  "Rendered parts and placements. This is not an editable rig backup.": ["Hazır hissələr və onların yerləşməsi. Bu, redaktə olunan skeletin ehtiyat nüsxəsi deyil.", "Готовые детали и их размещение. Это не копия редактируемого скелета."],
  "This format does not include your editable project or version history.": ["Bu formatda redaktə olunan layihə və versiya tarixçəsi yoxdur.", "Этот формат не включает редактируемый проект или историю версий."],
  "Open editable project": ["Redaktə edilən layihəni aç", "Открыть редактируемый проект"],
  "Editable project saved": ["Redaktə edilən layihə saxlanıldı", "Редактируемый проект сохранён"],
  "The file opens as a new project. Your existing projects are preserved.": ["Fayl yeni layihə kimi açılır. Mövcud layihələriniz saxlanılır.", "Файл откроется как новый проект. Существующие проекты сохранятся."],
  "Spriteforge project file": ["Spriteforge layihə faylı", "Файл проекта Spriteforge"],
  "Open project": ["Layihəni aç", "Открыть проект"],
  "Project file is too large": ["Layihə faylı çox böyükdür", "Файл проекта слишком велик"],
  "Could not read project file": ["Layihə faylını oxumaq mümkün olmadı", "Не удалось прочитать файл проекта"],
  "Restore sprite sheet JSON": ["Sprite sheet JSON məlumatından bərpa et", "Восстановить спрайт-лист из JSON"],
  "First import the sheet PNG and select it. Choose its Spriteforge JSON metadata to restore animation frames.": ["Əvvəlcə sprite sheet PNG faylını idxal edib seçin. Animasiya kadrlarını bərpa etmək üçün ona aid Spriteforge JSON faylını seçin.", "Сначала импортируйте и выберите PNG спрайт-листа. Затем выберите его JSON-файл Spriteforge для восстановления кадров."],
  "Sheet metadata JSON": ["Sprite sheet JSON faylı", "JSON спрайт-листа"],
  "Restore animation": ["Animasiyanı bərpa et", "Восстановить анимацию"],
  "Invalid sheet metadata JSON": ["Sprite sheet JSON faylı düzgün deyil", "Некорректный JSON спрайт-листа"],
  "Sheet margin": ["Vərəqin kənar boşluğu", "Отступ листа"],
  "Cell spacing": ["Kadrlar arası məsafə", "Расстояние между кадрами"],
  "Frame duration · ms": ["Kadr müddəti · ms", "Длительность кадра · мс"],
  "One sprite sheet per clip · ZIP": ["Hər hərəkət üçün ayrıca sprite sheet · ZIP", "Отдельный спрайт-лист для каждого клипа · ZIP"],
  "Run": ["Qaçış", "Бег"],
  "Facing": ["İstiqamət", "Направление"],
  "All cycles": ["Bütün hərəkətlər", "Все циклы"],
  "Farming set": ["Əkinçilik dəsti", "Набор для фермерства"],
  "Front (down)": ["Ön (aşağı)", "Спереди (вниз)"],
  "Back (up)": ["Arxa (yuxarı)", "Сзади (вверх)"],
  "All four directions": ["Dörd istiqamət", "Все четыре направления"],
  "Watering": ["Suvarma", "Полив"],
  "Up": ["Yuxarı", "Вверх"],
  "Down": ["Aşağı", "Вниз"],
  "Clip settings": ["Klip parametrləri", "Настройки клипа"],
  "Unspecified": ["Göstərilməyib", "Не указано"],
  "One-shot": ["Bir dəfə", "Однократно"],
  "Frame order": ["Kadr sırası", "Порядок кадров"],
  "Choose a clip in the timeline to preview that action.": ["Hərəkətə baxmaq üçün vaxt xəttində klipi seçin.", "Выберите клип на шкале времени, чтобы просмотреть движение."],
  "Enter timeline frame numbers separated by commas. Include every frame of this clip. Repeat numbers to reuse frames, or leave blank to follow the timeline.": [
    "Vaxt xəttindəki kadr nömrələrini vergüllə ayırın. Klipin bütün kadrlarını daxil edin. Kadrı yenidən göstərmək üçün nömrəsini təkrarlayın. Vaxt xəttinin sırasını saxlamaq üçün sahəni boş buraxın.",
    "Введите номера кадров со шкалы времени через запятую. Включите все кадры клипа. Повторяйте номера для повторного показа кадров или оставьте поле пустым, чтобы сохранить порядок на шкале времени."
  ],
  "Use comma-separated frame numbers": ["Kadr nömrələrini vergüllə ayırın", "Укажите номера кадров через запятую"],
  "Frame order must include every frame in the clip and only frames with its tag": ["Sıraya yalnız bu klipin bütün kadrları daxil edilməlidir", "В порядке должны быть все кадры этого клипа и только они"],
  "Animation clip": ["Animasiya hissəsi", "Клип анимации"],
  "All frames": ["Bütün kadrlar", "Все кадры"],
  "Solo selected layer": ["Yalnız seçilmiş qatı göstər", "Показать только выбранный слой"],
  "Parts atlas · PNG + JSON": ["Hissələr atlası · PNG + JSON", "Атлас частей · PNG + JSON"],
  "Terrain edges": ["Relyefin kənarları", "Края ландшафта"],
  "Extend terrain to map edges": ["Relyefi xəritənin kənarına qədər uzat", "Продлить ландшафт до краёв карты"],
  "Rounded": ["Yumru", "Скруглённые"],
  "Classic": ["Klassik", "Классические"],
  "Storage unavailable. Settings apply until you reload.": [
    "Brauzerdə saxlamaq mümkün olmadı. Parametrlər səhifə yenilənənədək qüvvədədir.",
    "Хранилище недоступно. Настройки действуют до перезагрузки страницы."
  ],
  "Settings": [
    "Parametrlər",
    "Настройки"
  ],
  "Studio": [
    "Studiya",
    "Студия"
  ],
  "Create": [
    "Yarat",
    "Создать"
  ],
  "Animation": [
    "Animasiya",
    "Анимация"
  ],
  "Environment": [
    "Mühit",
    "Окружение"
  ],
  "AI Center": [
    "AI mərkəzi",
    "Центр ИИ"
  ],
  "AI Control Center": [
    "AI idarəetmə mərkəzi",
    "Центр управления ИИ"
  ],
  "AI Assistant": [
    "AI köməkçisi",
    "ИИ-ассистент"
  ],
  "Asset Library": [
    "Resurs kitabxanası",
    "Библиотека ресурсов"
  ],
  "Search assets...": [
    "Resursları axtar...",
    "Поиск ресурсов…"
  ],
  "{visible} of {total} assets": ["{total} resursdan {visible} göstərilir", "Показано ресурсов: {visible} из {total}"],
  "Selected outside search: {count}": ["Axtarışdan kənar seçilmiş: {count}", "Выбрано вне поиска: {count}"],
  "Search assets": [
    "Resursları axtar",
    "Поиск ресурсов"
  ],
  "Filter assets": [
    "Resursları süzgəcdən keçir",
    "Фильтр ресурсов"
  ],
  "Import": [
    "İdxal et",
    "Импорт"
  ],
  "Export": [
    "İxrac et",
    "Экспорт"
  ],
  "Generate": [
    "Yarat",
    "Создать"
  ],
  "Export asset": [
    "Resursu ixrac et",
    "Экспорт ресурса"
  ],
  "Add asset": [
    "Resurs əlavə et",
    "Добавить ресурс"
  ],
  "New asset": [
    "Yeni resurs",
    "Новый ресурс"
  ],
  "Start a new asset": [
    "Yeni resurs yarat",
    "Новый ресурс"
  ],
  "No assets found": [
    "Resurs tapılmadı",
    "Ресурсы не найдены"
  ],
  "All assets": [
    "Bütün resurslar",
    "Все ресурсы"
  ],
  "Favorites": [
    "Seçilmişlər",
    "Избранное"
  ],
  "Favorite": [
    "Seçilmişə əlavə et",
    "В избранное"
  ],
  "Archived": [
    "Arxivdə",
    "В архиве"
  ],
  "Draft": [
    "Qaralama",
    "Черновик"
  ],
  "Generated": [
    "Yaradılıb",
    "Создано"
  ],
  "Approved": [
    "Təsdiqlənib",
    "Утверждено"
  ],
  "Under Review": [
    "Baxışda",
    "На проверке"
  ],
  "Needs Revision": [
    "Düzəliş tələb edir",
    "Требует доработки"
  ],
  "Passed": [
    "Keçdi",
    "Пройдено"
  ],
  "Warning": [
    "Xəbərdarlıq",
    "Предупреждение"
  ],
  "Failed": [
    "Uğursuz",
    "Не пройдено"
  ],
  "Human Review Required": [
    "İnsan baxışı tələb olunur",
    "Нужна ручная проверка"
  ],
  "Grid view": [
    "Tor görünüşü",
    "Сетка"
  ],
  "List view": [
    "Siyahı görünüşü",
    "Список"
  ],
  "New project": [
    "Yeni layihə",
    "Новый проект"
  ],
  "Project name": [
    "Layihə adı",
    "Имя проекта"
  ],
  "Rename project": [
    "Layihənin adını dəyiş",
    "Переименовать проект"
  ],
  "Project changed": [
    "Layihə dəyişib",
    "Проект изменился"
  ],
  "Create canvas": [
    "Kətan yarat",
    "Создать холст"
  ],
  "New canvas": [
    "Yeni kətan",
    "Новый холст"
  ],
  "Add": [
    "Toplama",
    "Сложение"
  ],
  "Normal": [
    "Normal",
    "Обычный"
  ],
  "Multiply": [
    "Vurma",
    "Умножение"
  ],
  "Screen": [
    "Ekran",
    "Экран"
  ],
  "Layers": [
    "Qatlar",
    "Слои"
  ],
  "Properties": [
    "Xüsusiyyətlər",
    "Свойства"
  ],
  "Layer actions": [
    "Qat əməliyyatları",
    "Действия со слоем"
  ],
  "New layer": [
    "Yeni qat",
    "Новый слой"
  ],
  "Rename layer": [
    "Qatın adını dəyiş",
    "Переименовать слой"
  ],
  "Duplicate layer": [
    "Qatın surətini çıxar",
    "Дублировать слой"
  ],
  "Delete layer": [
    "Qatı sil",
    "Удалить слой"
  ],
  "Layer name": [
    "Qatın adı",
    "Имя слоя"
  ],
  "Layer opacity": [
    "Qatın qeyri-şəffaflığı",
    "Непрозрачность слоя"
  ],
  "Blend mode": [
    "Qarışdırma rejimi",
    "Режим наложения"
  ],
  "Opacity": [
    "Qeyri-şəffaflıq",
    "Непрозрачность"
  ],
  "Opacity %": [
    "Qeyri-şəffaflıq, %",
    "Непрозрачность, %"
  ],
  "Size": [
    "Ölçü",
    "Размер"
  ],
  "Brush size": [
    "Fırça ölçüsü",
    "Размер кисти"
  ],
  "Brush opacity": [
    "Fırçanın qeyri-şəffaflığı",
    "Непрозрачность кисти"
  ],
  "Brush settings": [
    "Fırça parametrləri",
    "Настройки кисти"
  ],
  "Brush studio": [
    "Fırça studiyası",
    "Настройка кистей"
  ],
  "Move": [
    "Daşı",
    "Перемещение"
  ],
  "Move up": [
    "Yuxarı daşı",
    "Переместить вверх"
  ],
  "Move down": [
    "Aşağı daşı",
    "Переместить вниз"
  ],
  "Select": [
    "Seç",
    "Выделение"
  ],
  "Pencil": [
    "Karandaş",
    "Карандаш"
  ],
  "Eraser": [
    "Pozan",
    "Ластик"
  ],
  "Fill": [
    "Doldur",
    "Заливка"
  ],
  "Eyedropper": [
    "Pipet",
    "Пипетка"
  ],
  "Line": [
    "Xətt",
    "Линия"
  ],
  "Rectangle": [
    "Düzbucaqlı",
    "Прямоугольник"
  ],
  "Ellipse": [
    "Ellips",
    "Эллипс"
  ],
  "Gradient": [
    "Qradiyent",
    "Градиент"
  ],
  "Pan": [
    "Görünüşü sürüşdür",
    "Панорамирование"
  ],
  "Zoom": [
    "Miqyas",
    "Масштаб"
  ],
  "Zoom in": [
    "Yaxınlaşdır",
    "Увеличить"
  ],
  "Zoom out": [
    "Uzaqlaşdır",
    "Уменьшить"
  ],
  "Fit to view": [
    "Pəncərəyə sığdır",
    "По размеру окна"
  ],
  "Focus mode": [
    "Fokus rejimi",
    "Режим фокуса"
  ],
  "Toggle checkerboard": [
    "Damalı fonu göstər və ya gizlət",
    "Переключить шахматный фон"
  ],
  "Pixel grid": [
    "Piksel toru",
    "Пиксельная сетка"
  ],
  "Snap to tile grid": [
    "Tayl toruna hizala",
    "Привязка к сетке тайлов"
  ],
  "Mirror drawing": [
    "Simmetrik çəkim",
    "Зеркальное рисование"
  ],
  "Fill shape": [
    "Fiquru doldur",
    "Заполнить фигуру"
  ],
  "Larger": [
    "Böyüt",
    "Увеличить размер"
  ],
  "Smaller": [
    "Kiçilt",
    "Уменьшить размер"
  ],
  "Color Palette": [
    "Rəng palitrası",
    "Палитра"
  ],
  "Palette options": [
    "Palitra seçimləri",
    "Параметры палитры"
  ],
  "Color hex": [
    "Rəngin HEX kodu",
    "HEX-код цвета"
  ],
  "Add foreground to palette": [
    "Ön plan rəngini palitraya əlavə et",
    "Добавить основной цвет в палитру"
  ],
  "Choose foreground": [
    "Ön plan rəngini seç",
    "Выбрать основной цвет"
  ],
  "Foreground color": [
    "Ön plan rəngi",
    "Основной цвет"
  ],
  "Swap foreground and background": [
    "Ön plan və fon rənglərini dəyiş",
    "Поменять основной и фоновый цвета"
  ],
  "Pick from canvas": [
    "Kətandan rəng seç",
    "Взять цвет с холста"
  ],
  "Already in this palette": [
    "Bu rəng artıq palitradadır",
    "Цвет уже есть в палитре"
  ],
  "Palette locked": [
    "Palitra kilidlidir",
    "Палитра заблокирована"
  ],
  "Style Lab": [
    "Üslub studiyası",
    "Студия стилей"
  ],
  "Style profile": [
    "Üslub profili",
    "Профиль стиля"
  ],
  "Change style": [
    "Üslubu dəyiş",
    "Изменить стиль"
  ],
  "Art style": [
    "Bədii üslub",
    "Стиль"
  ],
  "Redo": [
    "Təkrarla",
    "Повторить"
  ],
  "Undo": [
    "Geri al",
    "Отменить"
  ],
  "Hide layer": [
    "Qatı gizlət",
    "Скрыть слой"
  ],
  "Show layer": [
    "Qatı göstər",
    "Показать слой"
  ],
  "Lock": [
    "Kilidlə",
    "Заблокировать"
  ],
  "Unlock": [
    "Kilidi aç",
    "Разблокировать"
  ],
  "Close": [
    "Bağla",
    "Закрыть"
  ],
  "Close tab": [
    "Tabı bağla",
    "Закрыть вкладку"
  ],
  "Cancel": [
    "Ləğv et",
    "Отмена"
  ],
  "Apply": [
    "Tətbiq et",
    "Применить"
  ],
  "Save": [
    "Saxla",
    "Сохранить"
  ],
  "Download": [
    "Endir",
    "Скачать"
  ],
  "Preview": [
    "Önizləmə",
    "Предпросмотр"
  ],
  "History": [
    "Tarixçə",
    "История"
  ],
  "Version history": [
    "Versiya tarixçəsi",
    "История версий"
  ],
  "Saved locally": [
    "Lokal saxlanılıb",
    "Сохранено локально"
  ],
  "Engine ready": [
    "Mühərrik hazırdır",
    "Движок готов"
  ],
  "Offline": [
    "Bağlantı yoxdur",
    "Нет соединения"
  ],
  "Toggle library": [
    "Kitabxananı aç və ya bağla",
    "Переключить библиотеку"
  ],
  "Toggle inspector": [
    "Xüsusiyyətlər panelini aç və ya bağla",
    "Переключить инспектор"
  ],
  "MCP tools": [
    "MCP alətləri",
    "Инструменты MCP"
  ],
  "Local generator": [
    "Lokal generator",
    "Локальный генератор"
  ],
  "Operation history": [
    "Əməliyyat tarixçəsi",
    "История операций"
  ],
  "Collapse assistant": [
    "Köməkçini yığ",
    "Свернуть ассистент"
  ],
  "Describe a task": [
    "Tapşırığı təsvir et",
    "Описать задачу"
  ],
  "Describe an asset or edit the current one...": [
    "Resursu və ya istədiyiniz dəyişikliyi təsvir edin…",
    "Опишите ресурс или нужное изменение…"
  ],
  "Run task": [
    "Tapşırığı icra et",
    "Запустить задачу"
  ],
  "Input options": [
    "Daxiletmə seçimləri",
    "Параметры ввода"
  ],
  "Generation parameters": [
    "Yaratma parametrləri",
    "Параметры генерации"
  ],
  "Timeline": [
    "Zaman xətti",
    "Шкала времени"
  ],
  "Previous frame": [
    "Əvvəlki kadr",
    "Предыдущий кадр"
  ],
  "Next frame": [
    "Növbəti kadr",
    "Следующий кадр"
  ],
  "Frame settings": [
    "Kadr parametrləri",
    "Параметры кадра"
  ],
  "Onion skin settings": ["Qonşu kadr parametrləri", "Настройки кальки кадров"],
  "Previous ghosts (red)": ["Əvvəlki kadrlar (qırmızı)", "Предыдущие кадры (красные)"],
  "Next ghosts (blue)": ["Növbəti kadrlar (mavi)", "Следующие кадры (синие)"],
  "Ghost opacity %": ["Kölgə kadrlarının örtücülüyü %", "Непрозрачность кальки %"],
  "Ghosts are a preview only. They stop at the clip boundary and hide during playback.": ["Kölgə kadrları yalnız önbaxış üçündür. Klipin sərhədini keçmir və oynatma zamanı gizlənir.", "Калька только для предпросмотра. Она не выходит за границы клипа и скрывается во время воспроизведения."],
  "Onion skin": [
    "Qonşu kadrları göstər",
    "Калька кадров"
  ],
  "Layer tracks": [
    "Qat cığırları",
    "Дорожки слоёв"
  ],
  "Edit keyframe": [
    "Açar kadrı redaktə et",
    "Изменить ключевой кадр"
  ],
  "Timeline tools": [
    "Zaman xətti alətləri",
    "Инструменты шкалы времени"
  ],
  "Ping-pong": [
    "İrəli və geri",
    "Туда и обратно"
  ],
  "Loop": [
    "Dövr",
    "Цикл"
  ],
  "Create loop": [
    "Dövr yarat",
    "Создать цикл"
  ],
  "Buffering animation frame…": ["Animasiya kadrı yüklənir…", "Загрузка кадра анимации…"],
  "Animation frame preview failed. Playback stopped.": ["Animasiya kadrı yüklənmədi. Oynatma dayandırıldı.", "Не удалось загрузить кадр анимации. Воспроизведение остановлено."],
  "Play / pause": [
    "Oynat / dayandır",
    "Воспроизведение / пауза"
  ],
  "Delete frame": [
    "Kadrı sil",
    "Удалить кадр"
  ],
  "Duplicate frame": [
    "Kadrın surətini çıxar",
    "Дублировать кадр"
  ],
  "Duplicate asset": [
    "Resursun surətini çıxar",
    "Дублировать ресурс"
  ],
  "Duplicate": [
    "Surətini çıxar",
    "Дублировать"
  ],
  "Delete": [
    "Sil",
    "Удалить"
  ],
  "Rename": [
    "Adını dəyiş",
    "Переименовать"
  ],
  "Quality Lab": [
    "Keyfiyyət yoxlaması",
    "Проверка качества"
  ],
  "Quality lab": [
    "Keyfiyyət yoxlaması",
    "Проверка качества"
  ],
  "Tilemap": [
    "Tayl xəritəsi",
    "Карта тайлов"
  ],
  "Build tilemap": [
    "Tayl xəritəsi qur",
    "Создать карту тайлов"
  ],
  "Paint terrain · right click for background": [
    "Ərazini boya · sağ klik fon üçündür",
    "Рисовать местность · правая кнопка для фона"
  ],
  "Paint tiles · right click for background": [
    "Taylları boya · sağ klik fon üçündür",
    "Рисовать тайлы · правая кнопка для фона"
  ],
  "Selection controls": [
    "Seçim parametrləri",
    "Параметры выделения"
  ],
  "Environment Lab": [
    "Mühit studiyası",
    "Студия окружения"
  ],
  "Generator Lab": [
    "Generator studiyası",
    "Студия генерации"
  ],
  "More generators": [
    "Digər generatorlar",
    "Другие генераторы"
  ],
  "Remix asset": [
    "Resursu üslublaşdır",
    "Переработать ресурс"
  ],
  "Remix style": [
    "Üslubu dəyiş",
    "Сменить стиль"
  ],
  "Subject": [
    "Obyekt",
    "Объект"
  ],
  "Multi-select": [
    "Çoxlu seçim",
    "Выбрать несколько"
  ],
  "6 styles": [
    "6 üslub",
    "6 стилей"
  ],
  "Width": [
    "En",
    "Ширина"
  ],
  "Height": [
    "Hündürlük",
    "Высота"
  ],
  "Width · px": [
    "En, px",
    "Ширина, пикс."
  ],
  "Height · px": [
    "Hündürlük, px",
    "Высота, пикс."
  ],
  "Seed": [
    "Toxum",
    "Сид"
  ],
  "Random seed": [
    "Təsadüfi toxum",
    "Случайный сид"
  ],
  "Season": [
    "Fəsil",
    "Сезон"
  ],
  "Summer": [
    "Yay",
    "Лето"
  ],
  "Spring": [
    "Yaz",
    "Весна"
  ],
  "Autumn": [
    "Payız",
    "Осень"
  ],
  "Winter": [
    "Qış",
    "Зима"
  ],
  "Light": [
    "Açıq",
    "Светлая"
  ],
  "Lighting": [
    "İşıqlandırma",
    "Освещение"
  ],
  "Left": [
    "Sol",
    "Слева"
  ],
  "Right": [
    "Sağ",
    "Справа"
  ],
  "Mood": [
    "Atmosfer",
    "Настроение"
  ],
  "Day": [
    "Gündüz",
    "День"
  ],
  "Dusk": [
    "Alaqaranlıq",
    "Сумерки"
  ],
  "Frost": [
    "Şaxta",
    "Мороз"
  ],
  "Shadow": [
    "Kölgə",
    "Тень"
  ],
  "Density %": [
    "Sıxlıq, %",
    "Плотность, %"
  ],
  "Detail %": [
    "Detal, %",
    "Детализация, %"
  ],
  "Trunk %": [
    "Gövdə, %",
    "Ствол, %"
  ],
  "Wind %": [
    "Külək, %",
    "Ветер, %"
  ],
  "Pixel resolution": [
    "Piksel ayırdetməsi",
    "Разрешение пикселей"
  ],
  "Details & color": [
    "Detallar və rəng",
    "Детали и цвет"
  ],
  "Accent": [
    "Vurğu rəngi",
    "Цвет акцента"
  ],
  "Custom accent": [
    "Xüsusi vurğu rəngi",
    "Свой цвет акцента"
  ],
  "Compare": [
    "Müqayisə et",
    "Сравнить"
  ],
  "Cycle backdrop": [
    "Fonu dəyiş",
    "Сменить фон"
  ],
  "Generated preview": [
    "Yaradılmış resursun önizləməsi",
    "Предпросмотр ресурса"
  ],
  "Local render": [
    "Lokal render",
    "Локальный рендер"
  ],
  "Code": [
    "Kod",
    "Код"
  ],
  "Copy": [
    "Kopyala",
    "Копировать"
  ],
  "Copied": [
    "Kopyalandı",
    "Скопировано"
  ],
  "Select text below": [
    "Aşağıdakı mətni seçin",
    "Выделите текст ниже"
  ],
  "Asset pack": [
    "Resurs paketi",
    "Набор ресурсов"
  ],
  "Create all 6": [
    "Altısını da yarat",
    "Создать все 6"
  ],
  "Rendering…": [
    "Render edilir…",
    "Рендеринг…"
  ],
  "Check parameters": [
    "Parametrləri yoxlayın",
    "Проверьте параметры"
  ],
  "Check settings": [
    "Parametrləri yoxlayın",
    "Проверьте настройки"
  ],
  "Contact sheet": [
    "Önizləmə vərəqi",
    "Лист предпросмотра"
  ],
  "Select a style to inspect it": [
    "Baxmaq üçün üslub seçin",
    "Выберите стиль для просмотра"
  ],
  "Same seed · 6 styles": [
    "Eyni toxum · 6 üslub",
    "Один сид · 6 стилей"
  ],
  "Includes textures and atlas": [
    "Teksturalar və atlas daxildir",
    "Текстуры и атлас в комплекте"
  ],
  "Draft saved · inspect in Quality Lab": [
    "Qaralama saxlanıldı · keyfiyyəti yoxlayın",
    "Черновик сохранён · проверьте качество"
  ],
  "{count} selected": [
    "{count} seçilib",
    "Выбрано: {count}"
  ],
  "Create {count}": [
    "{count} resurs yarat",
    "Создать {count}"
  ],
  "{count} editable layers · {format}": [
    "{count} redaktə edilən qat · {format}",
    "Слоёв для редактирования: {count} · {format}"
  ],
  "Pixel art": [
    "Piksel sənəti",
    "Пиксель-арт"
  ],
  "Flat vector": [
    "Yastı vektor",
    "Плоский вектор"
  ],
  "Cartoon": [
    "Cizgi üslubu",
    "Мультяшный"
  ],
  "Watercolor": [
    "Akvarel",
    "Акварель"
  ],
  "Pen & ink": [
    "Qələm və mürəkkəb",
    "Перо и тушь"
  ],
  "Neon": [
    "Neon",
    "Неон"
  ],
  "Wild Oak": [
    "Yabanı palıd",
    "Дикий дуб"
  ],
  "Mountain Pine": [
    "Dağ şamı",
    "Горная сосна"
  ],
  "Cherry Blossom": [
    "Albalı çiçəyi",
    "Цветущая вишня"
  ],
  "Island Palm": [
    "Ada palması",
    "Островная пальма"
  ],
  "Berry Bush": [
    "Giləmeyvə kolu",
    "Ягодный куст"
  ],
  "Fly Agaric": [
    "Milçəkqıran",
    "Мухомор"
  ],
  "Wildflowers": [
    "Çöl çiçəkləri",
    "Полевые цветы"
  ],
  "Meadow Grass": [
    "Çəmən otu",
    "Луговая трава"
  ],
  "Mossy Rocks": [
    "Mamırlı qayalar",
    "Камни со мхом"
  ],
  "Desert Cactus": [
    "Səhra kaktusu",
    "Пустынный кактус"
  ],
  "Cloud": [
    "Bulud",
    "Облако"
  ],
  "Forest Cottage": [
    "Meşə evi",
    "Лесной домик"
  ],
  "Watchtower": [
    "Gözətçi qülləsi",
    "Сторожевая башня"
  ],
  "Wooden Fence": [
    "Taxta hasar",
    "Деревянный забор"
  ],
  "Brass Lantern": [
    "Bürünc fənər",
    "Латунный фонарь"
  ],
  "Treasure Chest": [
    "Xəzinə sandığı",
    "Сундук с сокровищами"
  ],
  "Elixir": [
    "İksir",
    "Эликсир"
  ],
  "Crystal Cluster": [
    "Kristal topası",
    "Группа кристаллов"
  ],
  "Nature": [
    "Təbiət",
    "Природа"
  ],
  "Architecture": [
    "Memarlıq",
    "Архитектура"
  ],
  "Effects": [
    "Effektlər",
    "Эффекты"
  ],
  "Props": [
    "Dekor",
    "Реквизит"
  ],
  "Characters": [
    "Personajlar",
    "Персонажи"
  ],
  "Terrain": [
    "Ərazi",
    "Ландшафт"
  ],
  "Items": [
    "Əşyalar",
    "Предметы"
  ],
  "": [
    null,
    null
  ],
  "Export Center": [
    "İxrac mərkəzi",
    "Центр экспорта"
  ],
  "PNG · current frame": [
    "PNG · cari kadr",
    "PNG · текущий кадр"
  ],
  "SVG · vector paths and embedded raster layers": [
    "SVG · vektor konturları və raster qatlar",
    "SVG · векторные контуры и растровые слои"
  ],
  "Sprite sheet · PNG + JSON": [
    "Sprayt vərəqi · PNG + JSON",
    "Таблица спрайтов · PNG + JSON"
  ],
  "Individual frames · ZIP": [
    "Ayrı kadrlar · ZIP",
    "Отдельные кадры · ZIP"
  ],
  "Animated GIF": [
    "Animasiyalı GIF",
    "Анимированный GIF"
  ],
  "Animated PNG": [
    "Animasiyalı PNG",
    "Анимированный PNG"
  ],
  "Metadata · JSON": [
    "Metaməlumat · JSON",
    "Метаданные · JSON"
  ],
  "Project atlas · PNG + JSON": [
    "Layihə atlası · PNG + JSON",
    "Атлас проекта · PNG + JSON"
  ],
  "Phaser · atlas and loader": [
    "Phaser · atlas və yükləyici",
    "Phaser · атлас и загрузчик"
  ],
  "Godot 4 · SpriteFrames loader": [
    "Godot 4 · SpriteFrames yükləyicisi",
    "Godot 4 · загрузчик SpriteFrames"
  ],
  "Project pack · ZIP": [
    "Layihə paketi · ZIP",
    "Пакет проекта · ZIP"
  ],
  "Approved assets · ZIP": [
    "Təsdiqli resurslar · ZIP",
    "Утверждённые ресурсы · ZIP"
  ],
  "Select an asset first": [
    "Əvvəlcə resurs seçin",
    "Сначала выберите ресурс"
  ],
  "Open an asset first": [
    "Əvvəlcə resurs açın",
    "Сначала откройте ресурс"
  ],
  "Export created": [
    "İxrac hazırdır",
    "Экспорт готов"
  ],
  "Format": [
    "Format",
    "Формат"
  ],
  "Nearest-neighbor scale": [
    "Ən yaxın qonşu miqyası",
    "Масштаб ближайшим соседом"
  ],
  "Columns · 0 for auto": [
    "Sütunlar · avtomatik üçün 0",
    "Столбцы · 0 для авто"
  ],
  "Padding": [
    "Boşluq",
    "Отступ"
  ],
  "Extrusion": [
    "Kənar piksellərin uzadılması",
    "Расширение краёв"
  ],
  "Trim transparent margins": [
    "Şəffaf kənarları kəs",
    "Обрезать прозрачные поля"
  ],
  "Asset properties": [
    "Resurs xüsusiyyətləri",
    "Свойства ресурса"
  ],
  "Edit asset properties": [
    "Resurs xüsusiyyətlərini dəyiş",
    "Изменить свойства ресурса"
  ],
  "Edit properties": [
    "Xüsusiyyətləri dəyiş",
    "Изменить свойства"
  ],
  "Asset name": [
    "Resurs adı",
    "Имя ресурса"
  ],
  "Asset ID": [
    "Resurs ID-si",
    "ID ресурса"
  ],
  "Category": [
    "Kateqoriya",
    "Категория"
  ],
  "Name": [
    "Ad",
    "Имя"
  ],
  "Description": [
    "Təsvir",
    "Описание"
  ],
  "License": [
    "Lisenziya",
    "Лицензия"
  ],
  "Perspective": [
    "Perspektiv",
    "Перспектива"
  ],
  "Review status": [
    "Baxış vəziyyəti",
    "Статус проверки"
  ],
  "Tags · comma separated": [
    "Teqlər · vergüllə ayırın",
    "Теги · через запятую"
  ],
  "Pixel scale": [
    "Piksel miqyası",
    "Масштаб пикселя"
  ],
  "World scale": [
    "Dünya miqyası",
    "Масштаб мира"
  ],
  "Tile size": [
    "Tayl ölçüsü",
    "Размер тайла"
  ],
  "Resize canvas": [
    "Kətanın ölçüsünü dəyiş",
    "Изменить размер холста"
  ],
  "Resize": [
    "Ölçünü dəyiş",
    "Изменить размер"
  ],
  "All layers and frames use nearest-neighbor scaling.": [
    "Bütün qat və kadrlar ən yaxın qonşu üsulu ilə miqyaslanır.",
    "Все слои и кадры масштабируются методом ближайшего соседа."
  ],
  "Color adjustments": [
    "Rəng düzəlişləri",
    "Коррекция цвета"
  ],
  "Adjust colors": [
    "Rəngləri tənzimlə",
    "Настроить цвета"
  ],
  "Hue °": [
    "Rəng tonu, °",
    "Цветовой тон, °"
  ],
  "Brightness": [
    "Parlaqlıq",
    "Яркость"
  ],
  "Saturation %": [
    "Doyğunluq, %",
    "Насыщенность, %"
  ],
  "Contrast %": [
    "Kontrast, %",
    "Контраст, %"
  ],
  "Apply to asset": [
    "Resursa tətbiq et",
    "Применить к ресурсу"
  ],
  "Correction options": [
    "Düzəliş seçimləri",
    "Параметры коррекции"
  ],
  "Map colors to the active palette": [
    "Rəngləri aktiv palitraya uyğunlaşdır",
    "Сопоставить цвета с активной палитрой"
  ],
  "Remove isolated pixels": [
    "Tək pikselləri sil",
    "Удалить одиночные пиксели"
  ],
  "Choose a correction first": [
    "Əvvəlcə düzəliş seçin",
    "Сначала выберите коррекцию"
  ],
  "Check the preview after correction. Intentional single-pixel details can be lost.": [
    "Düzəlişdən sonra önizləməni yoxlayın. Tək piksellik detallar itə bilər.",
    "Проверьте результат после коррекции. Одиночные пиксели в деталях могут исчезнуть."
  ],
  "Run corrections": [
    "Düzəlişləri icra et",
    "Запустить коррекцию"
  ],
  "Technical checks": [
    "Texniki yoxlamalar",
    "Технические проверки"
  ],
  "Visual review": [
    "Vizual baxış",
    "Визуальная проверка"
  ],
  "Detailed report": [
    "Ətraflı hesabat",
    "Подробный отчёт"
  ],
  "Approve and lock": [
    "Təsdiqlə və kilidlə",
    "Утвердить и заблокировать"
  ],
  "Revoke approval": [
    "Təsdiqi geri götür",
    "Отозвать утверждение"
  ],
  "Visually inspect the asset before approving. Approval locks this version.": [
    "Təsdiqdən əvvəl resursa baxın. Təsdiq bu versiyanı kilidləyir.",
    "Осмотрите ресурс перед утверждением. Утверждённая версия блокируется."
  ],
  "Revoking approval allows further changes.": [
    "Təsdiqi geri götürdükdə yenidən redaktə etmək olur.",
    "После отзыва утверждения редактирование снова доступно."
  ],
  "Delete asset": [
    "Resursu sil",
    "Удалить ресурс"
  ],
  "Generate asset": [
    "Resurs yarat",
    "Создать ресурс"
  ],
  "Import PNG": [
    "PNG idxal et",
    "Импорт PNG"
  ],
  "Animation, tiles and textures": [
    "Animasiya, tayllar və teksturalar",
    "Анимация, тайлы и текстуры"
  ],
  "Create animation loop": [
    "Animasiya dövrü yarat",
    "Создать цикл анимации"
  ],
  "Motion layer": [
    "Hərəkət qatı",
    "Слой движения"
  ],
  "Motion": [
    "Hərəkət",
    "Движение"
  ],
  "Frames": [
    "Kadrlar",
    "Кадры"
  ],
  "FPS": [
    "Kadr/san",
    "Кадр/с"
  ],
  "Travel · px": [
    "Yerdəyişmə, px",
    "Смещение, пикс."
  ],
  "This replaces the timeline. Other layers keep their base pixels.": [
    "Zaman xətti yenidən qurulur. Digər qatların əsas pikselləri saxlanılır.",
    "Шкала времени будет заменена. Базовые пиксели остальных слоёв сохранятся."
  ],
  "Frame range & FPS": [
    "Kadr aralığı və sürəti",
    "Диапазон кадров и частота"
  ],
  "Frame range": [
    "Kadr aralığı",
    "Диапазон кадров"
  ],
  "First frame": [
    "İlk kadr",
    "Первый кадр"
  ],
  "Last frame": [
    "Son kadr",
    "Последний кадр"
  ],
  "Animation tag": [
    "Animasiya teqi",
    "Тег анимации"
  ],
  "Frames per second": [
    "Saniyədə kadr",
    "Кадров в секунду"
  ],
  "Reverse the selected frames": [
    "Kadr sırasını tərsinə çevir",
    "Развернуть порядок кадров"
  ],
  "Insert base frame": [
    "Əsas kadrı əlavə et",
    "Вставить базовый кадр"
  ],
  "Copy previous cel": [
    "Əvvəlki qat kadrını kopyala",
    "Копировать предыдущую ячейку"
  ],
  "Blank cel": [
    "Qat kadrını boşalt",
    "Очистить ячейку"
  ],
  "Restore base cel": [
    "Qatın əsas kadrını bərpa et",
    "Восстановить базовую ячейку"
  ],
  "Update frames": [
    "Kadrları yenilə",
    "Обновить кадры"
  ],
  "Duration · milliseconds": [
    "Müddət, millisaniyə",
    "Длительность, мс"
  ],
  "Tag": [
    "Teq",
    "Тег"
  ],
  "Event": [
    "Hadisə",
    "Событие"
  ],
  "Layer keyframe": [
    "Qatın açar kadrı",
    "Ключевой кадр слоя"
  ],
  "Offset X": [
    "X yerdəyişməsi",
    "Смещение X"
  ],
  "Offset Y": [
    "Y yerdəyişməsi",
    "Смещение Y"
  ],
  "Target frame": [
    "Hədəf kadr",
    "Целевой кадр"
  ],
  "Interpolation": [
    "İnterpolyasiya",
    "Интерполяция"
  ],
  "Set keyframe": [
    "Açar kadrı təyin et",
    "Задать ключевой кадр"
  ],
  "Choose a later target to interpolate from the current position. The other tracks remain fixed.": [
    "Cari mövqedən keçid üçün sonrakı kadrı seçin. Digər cığırlar sabit qalır.",
    "Выберите более поздний кадр для перехода из текущего положения. Остальные дорожки останутся неподвижны."
  ],
  "Slice sprite sheet": [
    "Sprayt vərəqini böl",
    "Нарезать таблицу спрайтов"
  ],
  "Slice sheet": [
    "Vərəqi böl",
    "Нарезать таблицу"
  ],
  "Extract frames": [
    "Kadrları çıxar",
    "Извлечь кадры"
  ],
  "No regular transparent gutters detected. Enter a cell size.": [
    "Bərabər şəffaf aralıq tapılmadı. Xana ölçüsünü daxil edin.",
    "Равномерные прозрачные промежутки не найдены. Введите размер ячейки."
  ],
  "Detected {columns} × {rows} cells from transparent gutters. Check cell size before extracting.": [
    "Şəffaf aralıqlara görə {columns} × {rows} xana tapıldı. Kəsməzdən əvvəl ölçünü yoxlayın.",
    "По прозрачным промежуткам найдено {columns} × {rows} ячеек. Проверьте размер перед нарезкой."
  ],
  "Commands": [
    "Əmrlər",
    "Команды"
  ],
  "Search": [
    "Axtar",
    "Поиск"
  ],
  "Keyboard shortcuts": [
    "Klaviatura qısayolları",
    "Горячие клавиши"
  ],
  "Generator": [
    "Generator",
    "Генератор"
  ],
  "Tree · procedural": [
    "Ağac · prosedur",
    "Дерево · процедурное"
  ],
  "Cottage · procedural": [
    "Ev · prosedur",
    "Домик · процедурный"
  ],
  "Character · woodland traveler": [
    "Personaj · meşə səyyahı",
    "Персонаж · лесной путник"
  ],
  "Particles · loop": [
    "Zərrəciklər · dövr",
    "Частицы · цикл"
  ],
  "Seamless material": [
    "Tikişsiz material",
    "Бесшовный материал"
  ],
  "Autotile atlas": [
    "Avtotayl atlası",
    "Атлас автотайлов"
  ],
  "Species": [
    "Növ",
    "Вид"
  ],
  "Leaf density %": [
    "Yarpaq sıxlığı, %",
    "Плотность листвы, %"
  ],
  "Trunk height %": [
    "Gövdə hündürlüyü, %",
    "Высота ствола, %"
  ],
  "Material": [
    "Material",
    "Материал"
  ],
  "Mask set": [
    "Maska dəsti",
    "Набор масок"
  ],
  "Foreground": [
    "Ön plan",
    "Передний план"
  ],
  "Background": [
    "Fon",
    "Фон"
  ],
  "Variants": [
    "Variantlar",
    "Варианты"
  ],
  "Hue range °": [
    "Ton aralığı, °",
    "Диапазон тона, °"
  ],
  "Scale": [
    "Miqyas",
    "Масштаб"
  ],
  "Hood": [
    "Başlıq",
    "Капюшон"
  ],
  "Scarf": [
    "Şərf",
    "Шарф"
  ],
  "Skin": [
    "Dəri",
    "Кожа"
  ],
  "Effect": [
    "Effekt",
    "Эффект"
  ],
  "Count": [
    "Say",
    "Количество"
  ],
  "Builds a house with editable roof, window, wall and garden layers.": [
    "Damı, pəncərələri, divarları və bağı ayrı qatlardan ibarət ev yaradır.",
    "Создаёт дом с отдельными слоями крыши, окон, стен и сада."
  ],
  "Generated locally · ready for review": [
    "Lokal yaradılıb · baxışa hazırdır",
    "Создано локально · готово к проверке"
  ],
  "Created with local generator": [
    "Lokal generatorla yaradılıb",
    "Создано локальным генератором"
  ],
  "Create map": [
    "Xəritəni yarat",
    "Создать карту"
  ],
  "Create scene": [
    "Səhnə yarat",
    "Создать сцену"
  ],
  "Scene name": [
    "Səhnə adı",
    "Имя сцены"
  ],
  "Columns": [
    "Sütunlar",
    "Столбцы"
  ],
  "Rows": [
    "Sətirlər",
    "Строки"
  ],
  "River width %": [
    "Çay eni, %",
    "Ширина реки, %"
  ],
  "Vegetation %": [
    "Bitki örtüyü, %",
    "Растительность, %"
  ],
  "Map · 1 foreground, 0 background": [
    "Xəritə · 1 ön plan, 0 fon",
    "Карта · 1 передний план, 0 фон"
  ],
  "Each row must have the same length. Use the map brush to repaint and update adjacent tiles.": [
    "Sətirlər eyni uzunluqda olmalıdır. Taylları və qonşularını yeniləmək üçün xəritə fırçasından istifadə edin.",
    "Все строки должны быть одинаковой длины. Кисть карты обновляет выбранные и соседние тайлы."
  ],
  "Compose a layered environment using nature sprites from this project. Drag library assets onto the resulting scene to place more objects.": [
    "Layihədəki təbiət resursları ilə qatlı mühit qurun. Daha çox obyekt əlavə etmək üçün kitabxanadan səhnəyə sürükləyin.",
    "Создайте многослойную сцену из природных спрайтов проекта. Дополнительные объекты перетащите из библиотеки на сцену."
  ],
  "Brush": [
    "Fırça",
    "Кисть"
  ],
  "Preset": [
    "Hazır parametr",
    "Набор настроек"
  ],
  "Diameter · px": [
    "Diametr, px",
    "Диаметр, пикс."
  ],
  "Spacing": [
    "Addım",
    "Интервал"
  ],
  "Hardness %": [
    "Sərtlik, %",
    "Жёсткость, %"
  ],
  "Texture": [
    "Tekstura",
    "Текстура"
  ],
  "Radial copies": [
    "Radial nüsxələr",
    "Радиальные копии"
  ],
  "Round tip": [
    "Dairəvi uc",
    "Круглый кончик"
  ],
  "Use brush": [
    "Fırçanı seç",
    "Выбрать кисть"
  ],
  "Magic wand": [
    "Sehrli çubuq",
    "Волшебная палочка"
  ],
  "Select foreground color": [
    "Ön plan rəngini seç",
    "Выделить основной цвет"
  ],
  "Grow, shrink or feather": [
    "Genişləndir, daralt və ya yumşalt",
    "Расширить, сузить или растушевать"
  ],
  "Refine selection": [
    "Seçimi dəqiqləşdir",
    "Уточнить выделение"
  ],
  "Invert": [
    "Tərsinə çevir",
    "Инвертировать"
  ],
  "Clear pixels": [
    "Pikselləri sil",
    "Очистить пиксели"
  ],
  "Deselect": [
    "Seçimi ləğv et",
    "Снять выделение"
  ],
  "Clear selection": [
    "Seçimi ləğv et",
    "Снять выделение"
  ],
  "Operation": [
    "Əməliyyat",
    "Операция"
  ],
  "Radius · px": [
    "Radius, px",
    "Радиус, пикс."
  ],
  "Mask from selection": [
    "Seçimdən maska yarat",
    "Создать маску из выделения"
  ],
  "Remove mask": [
    "Maskanı sil",
    "Удалить маску"
  ],
  "Flip horizontal": [
    "Üfüqi çevir",
    "Отразить по горизонтали"
  ],
  "Rotate layer": [
    "Qatı fırlat",
    "Повернуть слой"
  ],
  "Rotate": [
    "Fırlat",
    "Повернуть"
  ],
  "Angle · degrees": [
    "Bucaq, dərəcə",
    "Угол, градусы"
  ],
  "Pixels outside the canvas will be clipped.": [
    "Kətandan kənardakı piksellər kəsiləcək.",
    "Пиксели за пределами холста будут обрезаны."
  ],
  "Merge down": [
    "Aşağı qatla birləşdir",
    "Объединить с нижним слоем"
  ],
  "Vector paths": [
    "Vektor konturları",
    "Векторные контуры"
  ],
  "Paths": [
    "Konturlar",
    "Контуры"
  ],
  "Apply paths": [
    "Konturları tətbiq et",
    "Применить контуры"
  ],
  "Replace the selected vector layer": [
    "Seçilmiş vektor qatını əvəz et",
    "Заменить выбранный векторный слой"
  ],
  "Edit paths in canvas coordinates. SVG export preserves the curves.": [
    "Konturları kətan koordinatları ilə redaktə edin. SVG ixracı əyriləri saxlayır.",
    "Редактируйте контуры в координатах холста. Экспорт SVG сохраняет кривые."
  ],
  "Dither alternates the foreground and background colors. X swaps them. Radial copies rotate around the layer center.": [
    "Dithering ön plan və fon rənglərini növbələyir. X rənglərin yerini dəyişir. Radial nüsxələr qatın mərkəzi ətrafında fırlanır.",
    "Дизеринг чередует основной и фоновый цвета. Клавиша X меняет их местами. Радиальные копии вращаются вокруг центра слоя."
  ],
  "Profile name": [
    "Profil adı",
    "Имя профиля"
  ],
  "Default local renderer": [
    "Standart lokal renderer",
    "Локальный рендерер по умолчанию"
  ],
  "Atmosphere": [
    "Atmosfer",
    "Атмосфера"
  ],
  "Lighting direction": [
    "İşıq istiqaməti",
    "Направление света"
  ],
  "Shading": [
    "Kölgələmə",
    "Затенение"
  ],
  "Palette · hex codes": [
    "Palitra · HEX kodları",
    "Палитра · HEX-коды"
  ],
  "Constrain generated colors and brush ink": [
    "Yaranan rəngləri və fırçanı palitra ilə məhdudlaşdır",
    "Ограничить цвета генерации и кисти палитрой"
  ],
  "Save profile": [
    "Profili saxla",
    "Сохранить профиль"
  ],
  "Portable style profile": ["Daşına bilən üslub profili", "Переносимый профиль стиля"],
  "Choose style profile JSON": ["Üslub profilinin JSON faylını seç", "Выберите JSON профиля стиля"],
  "Move palette, scale, light, outline and material ramps between projects. Existing art, references and linked styles stay unchanged.": ["Palitranı, miqyası, işığı, konturu və material tonlarını layihələr arasında köçür. Mövcud rəsmlər, istinadlar və bağlı üslublar dəyişmir.", "Переносите палитру, масштаб, свет, контур и градации материалов между проектами. Рисунки, референсы и связанные стили не меняются."],
  "Export style profile": ["Üslub profilini ixrac et", "Экспортировать профиль стиля"],
  "Apply reviewed profile": ["Yoxlanmış profili tətbiq et", "Применить проверенный профиль"],
  "Choose a valid SpriteForge style profile file.": ["Düzgün SpriteForge üslub profili faylını seç.", "Выберите действительный файл профиля стиля SpriteForge."],
  "This profile does not change the project style": ["Bu profil layihənin üslubunu dəyişmir.", "Этот профиль не меняет стиль проекта."],
  "Review the changes below. Applying the profile is one undoable action.": ["Aşağıdakı dəyişiklikləri yoxla. Profili bir əməliyyatla tətbiq edib geri ala bilərsən.", "Проверьте изменения ниже. Профиль применяется одним отменяемым действием."],
  "Current style": ["Cari üslub", "Текущий стиль"],
  "Proposed style": ["Təklif edilən üslub", "Предлагаемый стиль"],
  "Material ramps": ["Material tonları", "Градации материалов"],
  "Default material ramps": ["Standart material tonları", "Стандартные градации материалов"],
  "Outline width": ["Kontur qalınlığı", "Ширина контура"],
  "Secondary style": ["İkinci üslub", "Дополнительный стиль"],
  "{count} colors": ["{count} rəng", "Цветов: {count}"],
  "Save palette JSON": [
    "Palitranı JSON kimi saxla",
    "Сохранить палитру в JSON"
  ],
  "Extract from asset": [
    "Resursdan çıxar",
    "Извлечь из ресурса"
  ],
  "Extract palette": [
    "Palitranı çıxar",
    "Извлечь палитру"
  ],
  "Map to palette": [
    "Palitraya uyğunlaşdır",
    "Сопоставить с палитрой"
  ],
  "Use palette": [
    "Palitranı istifadə et",
    "Использовать палитру"
  ],
  "Asset has no visible pixels": [
    "Resursda görünən piksel yoxdur",
    "В ресурсе нет видимых пикселей"
  ],
  "Replace the active palette and keep this asset as a style reference.": [
    "Aktiv palitranı əvəz et və resursu üslub istinadı kimi saxla.",
    "Замените активную палитру и сохраните ресурс как референс стиля."
  ],
  "Tool registry": [
    "Alət reyestri",
    "Реестр инструментов"
  ],
  "MCP tool registry": [
    "MCP alət reyestri",
    "Реестр инструментов MCP"
  ],
  "Tool": [
    "Alət",
    "Инструмент"
  ],
  "JSON arguments": [
    "JSON arqumentləri",
    "Аргументы JSON"
  ],
  "Schema and example": [
    "Sxem və nümunə",
    "Схема и пример"
  ],
  "Run tool": [
    "Aləti icra et",
    "Запустить инструмент"
  ],
  "Tool calls": [
    "Alət çağırışları",
    "Вызовы инструментов"
  ],
  "Workflow Builder": [
    "İş axını qurucusu",
    "Конструктор процессов"
  ],
  "Run workflow": [
    "İş axınını icra et",
    "Запустить процесс"
  ],
  "Run batch": [
    "Toplu əməliyyatı icra et",
    "Выполнить пакет"
  ],
  "Run an atomic transaction. $last refers to the previous asset.": [
    "Atomik tranzaksiyanı icra edin. $last əvvəlki resursu bildirir.",
    "Выполните атомарную транзакцию. $last ссылается на предыдущий ресурс."
  ],
  "Image providers": [
    "Şəkil provayderləri",
    "Поставщики изображений"
  ],
  "Not configured": [
    "Quraşdırılmayıb",
    "Не настроено"
  ],
  "Provider": [
    "Provayder",
    "Поставщик"
  ],
  "Image prompt": [
    "Şəkil təsviri",
    "Запрос изображения"
  ],
  "Send current PNG as reference": [
    "Cari PNG-ni istinad kimi göndər",
    "Отправить текущий PNG как референс"
  ],
  "Mask from current selection": [
    "Cari seçimdən maska yarat",
    "Маска из текущего выделения"
  ],
  "Remove solid border and trim": [
    "Bircins çərçivəni sil və kəs",
    "Удалить однотонную рамку и обрезать"
  ],
  "Map to active palette": [
    "Aktiv palitraya uyğunlaşdır",
    "Сопоставить с активной палитрой"
  ],
  "Send request": [
    "Sorğu göndər",
    "Отправить запрос"
  ],
  "Draft ready for visual review": [
    "Qaralama vizual baxışa hazırdır",
    "Черновик готов к визуальной проверке"
  ],
  "Art guides": [
    "Rəsm bələdçiləri",
    "Руководства по рисованию"
  ],
  "Supported prompts": [
    "Dəstəklənən sorğular",
    "Поддерживаемые запросы"
  ],
  "Open Generator Lab": [
    "Generator studiyasını aç",
    "Открыть студию генерации"
  ],
  "Randomize seed each time": [
    "Hər dəfə təsadüfi toxum seç",
    "Каждый раз выбирать случайный сид"
  ],
  "Name snapshot": [
    "Anlıq görüntüyə ad ver",
    "Назвать снимок"
  ],
  "Snapshot name": [
    "Anlıq görüntünün adı",
    "Имя снимка"
  ],
  "Snapshot": [
    "Anlıq görüntü",
    "Снимок"
  ],
  "Current": [
    "Cari",
    "Текущий"
  ],
  "Compare and restore": [
    "Müqayisə et və bərpa et",
    "Сравнить и восстановить"
  ],
  "Restore revision": [
    "Versiyanı bərpa et",
    "Восстановить версию"
  ],
  "Restore project": [
    "Layihəni bərpa et",
    "Восстановить проект"
  ],
  "Untitled": [
    "Adsız",
    "Без названия"
  ],
  "Language": [
    "Dil",
    "Язык"
  ],
  "Interface language": [
    "İnterfeys dili",
    "Язык интерфейса"
  ],
  "Appearance": [
    "Görünüş",
    "Оформление"
  ],
  "Dark": [
    "Tünd",
    "Тёмная"
  ],
  "System": [
    "Sistem",
    "Системная"
  ],
  "Preferences": [
    "Seçimlər",
    "Параметры"
  ],
  "Editor": [
    "Redaktor",
    "Редактор"
  ],
  "Shortcuts": [
    "Qısayollar",
    "Горячие клавиши"
  ],
  "Help": [
    "Kömək",
    "Справка"
  ],
  "Quick start": [
    "İşə başlama",
    "Быстрый старт"
  ],
  "Show pixel grid on startup": [
    "Başlanğıcda piksel torunu göstər",
    "Показывать пиксельную сетку при запуске"
  ],
  "Snap to tile grid on startup": [
    "Başlanğıcda tayl toruna hizala",
    "Привязывать к тайлам при запуске"
  ],
  "Use checkerboard for transparency": [
    "Şəffaflığı damalı fonda göstər",
    "Показывать прозрачность на шахматном фоне"
  ],
  "Theme": [
    "Mövzu",
    "Тема"
  ],
  "Reset preferences": [
    "Seçimləri sıfırla",
    "Сбросить параметры"
  ],
  "Save settings": [
    "Parametrləri saxla",
    "Сохранить настройки"
  ],
  "Settings saved": [
    "Parametrlər saxlanıldı",
    "Настройки сохранены"
  ],
  "Preferences reset": [
    "Seçimlər sıfırlandı",
    "Параметры сброшены"
  ],
  "Language and appearance are saved in this browser.": [
    "Dil və görünüş bu brauzerdə saxlanılır.",
    "Язык и оформление сохраняются в этом браузере."
  ],
  "These defaults apply when the editor opens. Use the canvas toolbar to change them for the current session.": [
    "Bu seçimlər redaktor açıldıqda tətbiq edilir. Cari sessiyada onları kətan panelindən dəyişin.",
    "Эти параметры действуют при открытии редактора. В текущем сеансе их можно изменить на панели холста."
  ],
  "Project data": [
    "Layihə məlumatları",
    "Данные проекта"
  ],
  "Active project": [
    "Aktiv layihə",
    "Активный проект"
  ],
  "Export project backup": [
    "Layihə paketini ixrac et",
    "Экспортировать пакет проекта"
  ],
  "The export includes asset images and metadata. The SQLite database holds the full editing history.": [
    "İxraca resurs təsvirləri və metaməlumat daxildir. Tam redaktə tarixçəsi SQLite bazasında saxlanılır.",
    "Экспорт включает изображения и метаданные ресурсов. Полная история правок хранится в базе SQLite."
  ],
  "Open export center": [
    "İxrac mərkəzini aç",
    "Открыть центр экспорта"
  ],
  "Search shortcuts…": [
    "Qısayolları axtar…",
    "Поиск сочетаний…"
  ],
  "No matching shortcuts": [
    "Uyğun qısayol tapılmadı",
    "Подходящих сочетаний нет"
  ],
  "Keyboard shortcut": [
    "Klaviatura qısayolu",
    "Сочетание клавиш"
  ],
  "New to Spriteforge?": [
    "Spriteforge ilə ilk dəfə işləyirsiniz?",
    "Впервые в Spriteforge?"
  ],
  "Start with the bundled Woodland Tales project or generate a test asset to learn the editor.": [
    "Redaktoru öyrənmək üçün Woodland Tales layihəsini açın və ya sınaq resursu yaradın.",
    "Откройте встроенный проект Woodland Tales или создайте пробный ресурс, чтобы освоить редактор."
  ],
  "Create and compare": [
    "Yarat və müqayisə et",
    "Создание и сравнение"
  ],
  "Open Create, choose a subject, and use Compare to preview six styles with the same seed. Generate saves an editable asset. ZIP exports the preview as a pack.": [
    "Yarat menyusunda obyekt seçin və eyni toxumla altı üsluba baxmaq üçün Müqayisə et düyməsini basın. Yarat resursu saxlayır, ZIP isə paketi ixrac edir.",
    "В разделе «Создать» выберите объект и нажмите «Сравнить», чтобы увидеть шесть стилей с одним сидом. «Создать» сохранит редактируемый ресурс, ZIP экспортирует пакет."
  ],
  "Draw on layers": [
    "Qatlarda çək",
    "Рисование по слоям"
  ],
  "Select an asset in the library. Choose or add a layer, then use Pencil or Eraser on the canvas. The eye toggles visibility and the lock protects a layer.": [
    "Kitabxanada resurs seçin. Qat seçin və ya əlavə edin. Kətanda karandaş və ya pozandan istifadə edin. Göz görünüşü dəyişir, kilid qatı qoruyur.",
    "Выберите ресурс в библиотеке. Выберите или добавьте слой и используйте карандаш или ластик. Значок глаза переключает видимость, а замок защищает слой."
  ],
  "Animate a layer": [
    "Qatı animasiya et",
    "Анимация слоя"
  ],
  "Open Animation, select a layer, and use Loop to add motion. Select a frame and use the diamond button to adjust a keyframe.": [
    "Animasiya bölməsində qat seçin və hərəkət vermək üçün Dövr düyməsini basın. Kadr seçin və açar kadrı dəyişmək üçün romb düyməsini basın.",
    "Откройте «Анимация», выберите слой и добавьте движение кнопкой «Цикл». Выберите кадр и нажмите на ромб, чтобы изменить ключевой кадр."
  ],
  "Review and export": [
    "Yoxla və ixrac et",
    "Проверка и экспорт"
  ],
  "Open Quality Lab from Properties and inspect the image after technical checks. Use Export for a PNG or choose an atlas, animation, or engine pack.": [
    "Xüsusiyyətlərdən keyfiyyət yoxlamasını açın və texniki yoxlamalardan sonra şəklə baxın. İxrac menyusundan PNG, atlas, animasiya və ya oyun mühərriki paketi seçin.",
    "Откройте проверку качества в свойствах и осмотрите изображение после технических проверок. В меню «Экспорт» выберите PNG, атлас, анимацию или пакет для движка."
  ],
  "Work from an MCP client": [
    "MCP klientindən işlə",
    "Работа через клиент MCP"
  ],
  "Start mcp.js with Node.js in your client configuration. Use the tool registry to find operations, inspect schemas, and try example arguments.": [
    "Klient konfiqurasiyasında mcp.js faylını Node.js ilə başladın. Əməliyyatları, sxemləri və nümunə arqumentləri alət reyestrində görün.",
    "Запустите mcp.js через Node.js в конфигурации клиента. В реестре найдите операции, схемы и примеры аргументов."
  ],
  "Open Create": [
    "Yarat bölməsini aç",
    "Открыть генерацию"
  ],
  "Open Studio": [
    "Studiyanı aç",
    "Открыть студию"
  ],
  "Open Animation": [
    "Animasiyanı aç",
    "Открыть анимацию"
  ],
  "Open Quality Lab": [
    "Keyfiyyət yoxlamasını aç",
    "Открыть проверку качества"
  ],
  "Open tool registry": [
    "Alət reyestrini aç",
    "Открыть реестр инструментов"
  ],
  "Back to settings": [
    "Parametrlərə qayıt",
    "Вернуться в настройки"
  ],
  "Canvas": [
    "Kətan",
    "Холст"
  ],
  "General": [
    "Ümumi",
    "Общие"
  ],
  "Data": [
    "Məlumat",
    "Данные"
  ],
  "Playback": [
    "Oynatma",
    "Воспроизведение"
  ],
  "Swap colors": [
    "Rənglərin yerini dəyiş",
    "Поменять цвета местами"
  ],
  "Frame count: {count}": [
    "Kadr sayı: {count}",
    "Кадров: {count}"
  ],
  "{count} × {height} px · {frames} frames · {status}": [
    "{count} × {height} px · {frames} kadr · {status}",
    "{count} × {height} пикс. · кадров: {frames} · {status}"
  ],
  "Language updated": [
    "Dil dəyişdirildi",
    "Язык изменён"
  ],
  "Project conflict": [
    "Layihədə yenilik var. Məlumatı yeniləyib təkrar cəhd edin.",
    "Проект изменился. Обновите данные и повторите попытку."
  ],
  "Network error": [
    "Lokal serverə qoşulmaq mümkün olmadı.",
    "Не удалось подключиться к локальному серверу."
  ],
  "Color variants": [
    "Rəng variantları",
    "Цветовые варианты"
  ],
  "Select a layer": [
    "Qat seçin",
    "Выберите слой"
  ],
  "Delete {name} from this project?": [
    "{name} bu layihədən silinsin?",
    "Удалить «{name}» из проекта?"
  ],
  "Apply {tool} to this project?": [
    "{tool} bu layihəyə tətbiq edilsin?",
    "Применить {tool} к этому проекту?"
  ],
  "Version {version}. Edits apply to this project. Use Map to palette to update existing pixels.": [
    "Versiya {version}. Dəyişikliklər bu layihəyə tətbiq olunur. Mövcud piksellər üçün Palitraya uyğunlaşdır əmrini seçin.",
    "Версия {version}. Правки действуют в этом проекте. Для существующих пикселей используйте сопоставление с палитрой."
  ],
  "Left is current. Right is revision {head} if this asset existed. This restores the entire project.": [
    "Solda cari görünüş var. Resurs həmin vaxt mövcud idisə, sağda {head} versiyası göstərilir. Bütün layihə bərpa olunacaq.",
    "Слева текущая версия. Справа версия {head}, если ресурс уже существовал. Будет восстановлен весь проект."
  ],
  "Fields containing asset names, project names, or tool arguments keep their original values.": [
    "Resurs və layihə adları, eləcə də alət arqumentləri ilkin dəyərlərini saxlayır.",
    "Названия ресурсов и проектов, а также аргументы инструментов сохраняют исходные значения."
  ],
  "The current style profile controls palette locking, material colors and tree lighting.": [
    "Cari üslub profili palitra kilidini, material rənglərini və ağac işığını idarə edir.",
    "Текущий профиль стиля управляет блокировкой палитры, цветами материалов и светом для деревьев."
  ],
  "Use the local prompt router for supported sprites and materials. A connected MCP client can inspect previews and operate every registered tool.": [
    "Dəstəklənən sprayt və materiallar üçün lokal mətn sorğularından istifadə edin. Qoşulmuş MCP klienti önizləmələri oxuya və bütün alətləri işlədə bilər.",
    "Используйте локальные запросы для поддерживаемых спрайтов и материалов. Клиент MCP может просматривать результат и вызывать все инструменты."
  ],
  "Changes from the editor, CLI, REST and MCP will appear here.": [
    "Redaktor, CLI, REST və MCP dəyişiklikləri burada görünəcək.",
    "Здесь отображаются правки из редактора, CLI, REST и MCP."
  ],
  "External generation is off. Choose a model and configure its environment variables before starting Spriteforge. See README.md for setup.": [
    "Xarici generasiya söndürülüb. Spriteforge-u işə salmazdan əvvəl modeli və mühit dəyişənlərini README.md təlimatına uyğun seçin.",
    "Внешняя генерация выключена. Перед запуском выберите модель и настройте переменные среды по README.md."
  ],
  "This sends your prompt, style and any selected image to the chosen provider. Charges may apply. The result is saved as a draft.": [
    "Təsvir, üslub və seçilmiş şəkil provayderə göndərilir. Ödəniş yarana bilər. Nəticə qaralama kimi saxlanılır.",
    "Запрос, стиль и выбранное изображение отправляются поставщику. Возможна оплата. Результат сохранится как черновик."
  ],
  "Try “cartoon cherry tree”, “watercolor cottage”, “neon potion” or “ink mushroom”. Use Create for style previews or More generators for textures and animation. Use “autumn”, “winter”, “brighten”, “darken”, “duplicate” or “animate” alone to edit. No model or API key is needed.": [
    "“cartoon cherry tree”, “watercolor cottage”, “neon potion” və ya “ink mushroom” yazın. Üslublar üçün Yarat, tekstura və animasiya üçün Digər generatorlar bölməsinə baxın. “autumn”, “winter”, “brighten”, “darken”, “duplicate” və “animate” ayrıca redaktə əmrləridir. Lokal iş üçün API açarı lazım deyil.",
    "Попробуйте «cartoon cherry tree», «watercolor cottage», «neon potion» или «ink mushroom». Стили доступны в разделе «Создать», текстуры и анимация — в «Других генераторах». Команды «autumn», «winter», «brighten», «darken», «duplicate» и «animate» меняют текущий ресурс. Для локальной работы ключ API не нужен."
  ],
  "Tree": [
    "Ağac",
    "Дерево"
  ],
  "Autotile": [
    "Avtotayl",
    "Автотайл"
  ],
  "Grow": [
    "Genişləndir",
    "Расширить"
  ],
  "Contract": [
    "Daralt",
    "Сузить"
  ],
  "Feather": [
    "Yumşalt",
    "Растушевать"
  ],
  "Linear": [
    "Xətti",
    "Линейная"
  ],
  "Smooth": [
    "Hamar",
    "Плавная"
  ],
  "Solid": [
    "Bütöv",
    "Сплошная"
  ],
  "Dither": [
    "Dithering",
    "Дизеринг"
  ],
  "Spray": [
    "Püskürtmə",
    "Распыление"
  ],
  "Hatch": [
    "Ştrix",
    "Штриховка"
  ],
  "Pixel": [
    "Piksel",
    "Пиксель"
  ],
  "Round": [
    "Dairəvi",
    "Круглая"
  ],
  "Soft": [
    "Yumşaq",
    "Мягкая"
  ],
  "Dots": [
    "Nöqtələr",
    "Точки"
  ],
  "Idle": [
    "Sakit",
    "Покой"
  ],
  "Walk": [
    "Yerimə",
    "Ходьба"
  ],
  "Still": [
    "Hərəkətsiz",
    "Неподвижно"
  ],
  "Sway": [
    "Yellənmə",
    "Покачивание"
  ],
  "Bob": [
    "Yuxarı-aşağı",
    "Подпрыгивание"
  ],
  "Pulse": [
    "Nəbz",
    "Пульсация"
  ],
  "Oak": [
    "Palıd",
    "Дуб"
  ],
  "Pine": [
    "Şam",
    "Сосна"
  ],
  "Fireflies": [
    "İşıldaquşlar",
    "Светлячки"
  ],
  "Snow": [
    "Qar",
    "Снег"
  ],
  "Rain": [
    "Yağış",
    "Дождь"
  ],
  "Embers": [
    "Köz",
    "Угли"
  ],
  "Grass": [
    "Ot",
    "Трава"
  ],
  "Water": [
    "Su",
    "Вода"
  ],
  "Stone": [
    "Daş",
    "Камень"
  ],
  "Wood": [
    "Taxta",
    "Дерево"
  ],
  "Soil": [
    "Torpaq",
    "Почва"
  ],
  "Sand": [
    "Qum",
    "Песок"
  ],
  "Brick": [
    "Kərpic",
    "Кирпич"
  ],
  "Ice": [
    "Buz",
    "Лёд"
  ],
  "Metal": [
    "Metal",
    "Металл"
  ],
  "Glass": [
    "Şüşə",
    "Стекло"
  ],
  "Fabric": [
    "Parça",
    "Ткань"
  ],
  "Leather": [
    "Dəri",
    "Кожа"
  ],
  "Ceramic": [
    "Keramika",
    "Керамика"
  ],
  "Leaves": [
    "Yarpaqlar",
    "Листья"
  ],
  "Bark": [
    "Qabıq",
    "Кора"
  ],
  "Mud": [
    "Palçıq",
    "Грязь"
  ],
  "Marble": [
    "Mərmər",
    "Мрамор"
  ],
  "Farming": [
    "Əkinçilik",
    "Земледелие"
  ],
  "Interiors": [
    "İnteryerlər",
    "Интерьеры"
  ],
  "Environments": [
    "Mühitlər",
    "Окружения"
  ],
  "Asset Studio": [
    "Resurs studiyası",
    "Студия ресурсов"
  ],
  "Local engine": [
    "Lokal mühərrik",
    "Локальный движок"
  ],
  "{count} tools": [
    "{count} alət",
    "Инструментов: {count}"
  ],
  "No changes yet": [
    "Hələ dəyişiklik yoxdur",
    "Изменений пока нет"
  ],
  "Your asset was not found.": [
    "Resurs tapılmadı.",
    "Ресурс не найден."
  ],
  "Check the entered values.": [
    "Daxil edilmiş dəyərləri yoxlayın.",
    "Проверьте введённые значения."
  ],
  "Unlock the layer first.": [
    "Əvvəlcə qatın kilidini açın.",
    "Сначала разблокируйте слой."
  ],
  "{type} selection": [
    "{type} seçimi",
    "Выделение · {type}"
  ],
  "Review": [
    "Yoxlama",
    "Проверка"
  ],
  "Pixel clusters": [
    "Piksel qrupları",
    "Группы пикселей"
  ],
  "Keep a clear silhouette at 1×. Work in connected clusters.": [
    "Siluet 1× ölçüdə aydın görünsün. Pikselləri birləşən qruplarla çəkin.",
    "Сохраняйте чёткий силуэт в масштабе 1×. Рисуйте связанными группами пикселей."
  ],
  "Limit isolated dots to intentional highlights. Check transparency on dark and light grounds.": [
    "Tək pikselləri məqsədli işıq vurğuları üçün saxlayın. Şəffaflığı tünd və açıq fonda yoxlayın.",
    "Оставляйте одиночные точки для бликов. Проверьте прозрачность на тёмном и светлом фоне."
  ],
  "Check that clusters read at native resolution.": [
    "Piksel qruplarının ilkin ölçüdə seçildiyini yoxlayın.",
    "Проверьте читаемость групп в исходном размере."
  ],
  "Color and materials": [
    "Rəng və materiallar",
    "Цвет и материалы"
  ],
  "Separate light, middle and shadow values.": [
    "Açıq, orta və kölgə tonlarını ayırın.",
    "Разделяйте светлые, средние и теневые тона."
  ],
  "Keep wood grain directional and mortar darker than brick. Match the lighting direction.": [
    "Taxtanın liflərini eyni istiqamətdə çəkin, məhlulu kərpicdən tünd edin. İşıq istiqamətini uyğun saxlayın.",
    "Сохраняйте направление волокон дерева, а швы делайте темнее кирпича. Учитывайте направление света."
  ],
  "Inspect adjacent ranges and compare with the project palette.": [
    "Qonşu ton aralıqlarına baxın və layihə palitrası ilə müqayisə edin.",
    "Сравните соседние тональные диапазоны с палитрой проекта."
  ],
  "Choose one moving region and leave the anchor fixed.": [
    "Hərəkət edəcək sahəni seçin və dayaq nöqtəsini sabit saxlayın.",
    "Выберите движущуюся область и закрепите опорную точку."
  ],
  "Use cyclic offsets and compare both sides of the loop.": [
    "Dövri yerdəyişmələrdən istifadə edin və dövrün əvvəlini sonu ilə müqayisə edin.",
    "Используйте циклические смещения и сравнивайте начало и конец цикла."
  ],
  "Review motion at target speed. Check for base drift and empty frames.": [
    "Hərəkətə hədəf sürətdə baxın. Əsasın sürüşməsini və boş kadrları yoxlayın.",
    "Проверяйте движение на целевой скорости. Следите за смещением основы и пустыми кадрами."
  ],
  "Test inside corners as well as straight transitions.": [
    "Düz keçidlərlə yanaşı daxili küncləri də sınaqdan keçirin.",
    "Проверяйте внутренние углы и прямые переходы."
  ],
  "Use the runtime lookup table with the exported atlas.": [
    "İxrac edilmiş atlasla uyğun baxış cədvəlindən istifadə edin.",
    "Используйте таблицу соответствий вместе с экспортированным атласом."
  ],
  "Check all 256 masks, isolated paths, holes and shared edges.": [
    "256 maskanı, ayrı yolları, deşikləri və ortaq kənarları yoxlayın.",
    "Проверьте все 256 масок, отдельные дорожки, отверстия и общие края."
  ],
  "Delivery": [
    "İxrac",
    "Подготовка к экспорту"
  ],
  "Preserve source bounds and normalized anchors.": [
    "İlkin çərçivəni və normallaşdırılmış dayaq nöqtələrini saxlayın.",
    "Сохраняйте исходные границы и нормализованные опорные точки."
  ],
  "Export original frame names, tags and durations.": [
    "Kadr adlarını, teqləri və müddətləri ixrac edin.",
    "Экспортируйте исходные имена, теги и длительности кадров."
  ],
  "Export reusable asset pack ZIP": ["Resurs paketini ZIP kimi ixrac et", "Экспортировать ZIP пакета ресурсов"],
  "Import reusable asset pack ZIP": ["Resurs paketi ZIP-ni idxal et", "Импортировать ZIP пакета ресурсов"],
  "Reusable asset pack ZIP": ["Resurs paketi ZIP faylı", "ZIP пакета ресурсов"],
  "Select up to {limit} assets to include in the pack.": ["Paketə daxil etmək üçün ən çox {limit} resurs seçin.", "Выберите до {limit} ресурсов для включения в пакет."],
  "Each asset contributes only its first frame. Layers and animation stay in the editable project.": ["Hər resursdan yalnız ilk kadr ixrac olunur. Qatlar və animasiya redaktə edilə bilən layihədə qalır.", "Из каждого ресурса экспортируется только первый кадр. Слои и анимация остаются в редактируемом проекте."],
  "Assets to export": ["İxrac ediləcək resurslar", "Ресурсы для экспорта"],
  "Selected assets: {count}": ["Seçilmiş resurslar: {count}", "Выбрано ресурсов: {count}"],
  "Select between 1 and {limit} assets.": ["1–{limit} arası resurs seçin.", "Выберите от 1 до {limit} ресурсов."],
  "Download pack ZIP": ["Paket ZIP-ni endir", "Скачать ZIP пакета"],
  "Import pack": ["Paketi idxal et", "Импортировать пакет"],
  "Imported assets: {count}": ["İdxal edilmiş resurslar: {count}", "Импортировано ресурсов: {count}"],
  "No assets to export": ["İxrac ediləcək resurs yoxdur", "Нет ресурсов для экспорта"],
  "Choose a reusable asset pack ZIP exported by Spriteforge. Its editable assets are added to this project without replacing existing assets.": ["Spriteforge-dan ixrac edilmiş resurs paketi ZIP-ni seçin. Redaktə edilə bilən resurslar mövcud resursları əvəz etmədən layihəyə əlavə olunur.", "Выберите ZIP пакета, экспортированный из Spriteforge. Его редактируемые ресурсы будут добавлены без замены существующих."],
  "Import directional animation ZIP": ["İstiqamətli animasiya ZIP-ni idxal et", "Импорт ZIP направленной анимации"],
  "Choose the ZIP from Export Center → Directional sprite sheet. Four or eight linked views are restored with their playback metadata.": ["İxrac Mərkəzi → İstiqamətli sprite sheet bölməsindən ZIP-i seçin. Dörd və ya səkkiz bağlı görünüş animasiya məlumatları ilə bərpa olunur.", "Выберите ZIP из Центра экспорта → Направленный спрайт-лист. Четыре или восемь связанных ракурсов восстанавливаются с настройками воспроизведения."],
  "This import is flattened: original layers and skeleton rigs are not included. Use an editable project to keep them.": ["İdxal birləşdirilmiş kadrlar yaradır: orijinal qatlar və skelet quruluşu daxil edilmir. Onları saxlamaq üçün redaktə olunan layihədən istifadə edin.", "При импорте кадры объединяются: исходные слои и скелет не восстанавливаются. Для их сохранения используйте редактируемый проект."],
  "Character name (optional)": ["Personaj adı (istəyə bağlı)", "Имя персонажа (необязательно)"],
  "Directional animation ZIP": ["İstiqamətli animasiya ZIP", "ZIP направленной анимации"],
  "Import directions": ["İstiqamətləri idxal et", "Импортировать ракурсы"],
  "Directional animation ZIP exceeds 18 MB": ["İstiqamətli animasiya ZIP faylı 18 MB həddini keçir", "ZIP направленной анимации превышает 18 МБ"],
  "Could not read directional animation ZIP": ["İstiqamətli animasiya ZIP faylını oxumaq olmadı", "Не удалось прочитать ZIP направленной анимации"],
  "Imported flattened directional animation": ["Birləşdirilmiş istiqamətli animasiya idxal olundu", "Объединённая направленная анимация импортирована"],
  "For a directional sheet larger than 2048 px on either side, use Import directional animation ZIP instead.": ["İstiqamətli sprite sheet-in hər hansı tərəfi 2048 px-dən böyükdürsə, istiqamətli animasiya ZIP idxalından istifadə edin.", "Если одна из сторон направленного спрайт-листа больше 2048 пикселей, используйте импорт ZIP направленной анимации."],
  "Import reusable asset ZIP": ["Təkrar istifadə üçün resurs ZIP-ni idxal et", "Импорт ZIP многоразового ресурса"],
  "Choose a reusable asset ZIP exported by Spriteforge. It opens as a new editable asset in this project without replacing existing assets.": ["Spriteforge-dan ixrac edilmiş resurs ZIP-ni seçin. O, mövcud resursları əvəz etmədən bu layihədə yeni redaktə edilə bilən resurs kimi açılır.", "Выберите ZIP ресурса, экспортированный из Spriteforge. Он откроется как новый редактируемый ресурс в этом проекте без замены существующих."],
  "Reusable asset ZIP": ["Resurs ZIP faylı", "ZIP многоразового ресурса"],
  "Import asset": ["Resursu idxal et", "Импортировать ресурс"],
  "Reusable asset ZIP exceeds 18 MB": ["Resurs ZIP faylı 18 MB limitini aşır", "ZIP ресурса превышает 18 МБ"],
  "Could not read reusable asset ZIP": ["Resurs ZIP faylını oxumaq olmadı", "Не удалось прочитать ZIP ресурса"],
  "Reusable asset imported": ["Resurs idxal edildi", "Ресурс импортирован"],
  "Round-trip the packed regions and inspect extruded borders.": [
    "Atlas sahələrini yenidən idxal edin və uzadılmış kənarlara baxın.",
    "Импортируйте упакованные области обратно и проверьте расширенные края."
  ],
  "Pixel Perfect": ["Dəqiq piksel", "Пиксельная точность"],
  "Pixel Perfect works with an unmasked 1 px solid pencil.": ["Dəqiq piksel rejimi maskasız, 1 piksellik bütöv karandaşla işləyir.", "Пиксельная точность работает со сплошным карандашом 1 пиксель без маски."],
  "Mirror off": ["Güzgüləməni söndür", "Выключить отражение"],
  "Mirror horizontally": ["Üfüqi güzgülə", "Отразить по горизонтали"],
  "Mirror vertically": ["Şaquli güzgülə", "Отразить по вертикали"],
  "Mirror both axes": ["Hər iki ox üzrə güzgülə", "Отразить по обеим осям"],
  "Mirror X axis": ["Güzgüləmə X oxu", "Ось X отражения"],
  "Mirror Y axis": ["Güzgüləmə Y oxu", "Ось Y отражения"],
  "Mirror axes use integer or half-pixel coordinates. Blank uses the layer center.": ["Güzgü oxları tam və ya yarım piksel koordinatlarından istifadə edir. Boş xana qatın mərkəzini bildirir.", "Оси отражения задаются в целых или половинных пикселях. Пустое поле означает центр слоя."],
  "Rig tools": ["Skelet alətləri", "Инструменты скелета"],
  "Rig": ["Skelet", "Скелет"],
  "Root coordinates are canvas pixels. Child offsets are relative to the parent bone.": ["Kökün koordinatları kanvas pikselləridir. Övlad sümüyünün ofseti üst sümüyə nisbətəndir.", "Координаты корня — пиксели холста. Смещение дочерней кости относительно родительской."],
  "Parent rest position: {x}, {y} px": ["Üst sümüyün ilkin mövqeyi: {x}, {y} px", "Исходная позиция родителя: {x}, {y} пк"],
  "Bone rest position: {x}, {y} px": ["Sümüyün ilkin mövqeyi: {x}, {y} px", "Исходная позиция кости: {x}, {y} пк"],
  "Pivot is a source-canvas point. Selecting a different bone suggests its rest position.": ["Pivot mənbə kanvasında nöqtədir. Başqa sümüyü seçdikdə onun ilkin mövqeyi təklif olunur.", "Опора — точка исходного холста. При выборе другой кости предлагается её исходная позиция."],
  "Choose three consecutive bones with nonzero segments. Already driven IK joints are excluded.": ["Sıfır olmayan hissəli üç ardıcıl sümük seçin. Artıq IK ilə idarə olunan oynaqlar istisna edilir.", "Выберите три последовательные кости с ненулевыми сегментами. Уже управляемые IK суставы исключены."],
  "Consecutive bones": ["Ardıcıl sümüklər", "Последовательные кости"],
  "Minimum rotation cannot exceed maximum rotation": ["Minimum dönmə maksimumdan böyük ola bilməz", "Минимальный поворот не может превышать максимальный"],
  "Rename bone": ["Sümüyün adını dəyiş", "Переименовать кость"],
  "Rename IK chain": ["IK zəncirinin adını dəyiş", "Переименовать цепь IK"],
  "New bone ID": ["Yeni sümük ID-si", "Новый ID кости"],
  "New IK chain ID": ["Yeni IK zəncir ID-si", "Новый ID цепи IK"],
  "Renames the ID and all references without changing geometry or artwork.": ["Həndəsə və rəsmi dəyişmədən ID-ni və bütün istinadları yeniləyir.", "Переименовывает ID и все ссылки без изменения геометрии или рисунка."],
  "This character is linked. Renaming requires all views to change together.": ["Bu personajın görünüşləri bağlıdır. Ad dəyişikliyi bütün görünüşlərə eyni anda tətbiq edilməlidir.", "Виды персонажа связаны. Переименование требует одновременного изменения всех видов."],
  "Rename all linked directions together": ["Bütün bağlı istiqamətlərin adını birlikdə dəyiş", "Переименовать все связанные направления вместе"],
  "Rename the complete linked direction set explicitly": ["Bütün bağlı istiqamətlərin adını dəyişməyi açıq seçin", "Явно выберите переименование всего связанного набора направлений"],
  // Documented modular action IDs — animation-only localized display.
  "animation-tag:idle": ["Sakit duruş", "Покой"],
  "animation-tag:walk": ["Yerimə", "Ходьба"],
  "animation-tag:run": ["Qaçış", "Бег"],
  "animation-tag:jump": ["Tullanma", "Прыжок"],
  "animation-tag:sprint": ["Sürətli qaçış", "Спринт"],
  "animation-tag:dodge": ["Yayınma", "Уклонение"],
  "animation-tag:attack": ["Hücum", "Атака"],
  "animation-tag:heavy-attack": ["Güclü hücum", "Тяжёлая атака"],
  "animation-tag:block": ["Müdafiə", "Блок"],
  "animation-tag:hurt": ["Zərbə alma", "Получение урона"],
  "animation-tag:ko": ["Huşunu itirmə", "Нокаут"],
  "animation-tag:death": ["Ölmə", "Смерть"],
  "animation-tag:water": ["Suvarma", "Полив"],
  "animation-tag:equip-axe": ["Baltanı götürmə", "Взять топор"],
  "animation-tag:chop": ["Odun doğrama", "Рубка"],
  "animation-tag:equip-can": ["Su qabını götürmə", "Взять лейку"],
  "animation-tag:till": ["Torpağı belləmə", "Вспашка"],
  "animation-tag:plant": ["Əkmə", "Посадка"],
  "animation-tag:harvest": ["Məhsul yığımı", "Сбор урожая"],
  "animation-tag:mine": ["Mədən qazma", "Добыча руды"],
  "animation-tag:scythe": ["Oraqla biçmə", "Покос"],
  "animation-tag:dig": ["Qazma", "Копание"],
  "animation-tag:fish-cast": ["Qarmağı atma", "Заброс удочки"],
  "animation-tag:fish-wait": ["Balığı gözləmə", "Ожидание клёва"],
  "animation-tag:fish-reel": ["Qarmağı çəkmə", "Подмотка удочки"],
  "animation-tag:pick-up": ["Götürmə", "Поднять предмет"],
  "animation-tag:floor-pickup": ["Yerdən götürmə", "Поднять с пола"],
  "animation-tag:floor-putdown": ["Yerə qoyma", "Положить на пол"],
  "animation-tag:carry-idle": ["Yüklə dayanma", "Стоять с грузом"],
  "animation-tag:carry-walk": ["Yüklə yerimə", "Идти с грузом"],
  "animation-tag:put-down": ["Yerə qoyma", "Положить предмет"],
  "animation-tag:push": ["İtələmə", "Толкать"],
  "animation-tag:pull": ["Çəkmə", "Тянуть"],
  "animation-tag:sit": ["Oturma", "Сесть"],
  "animation-tag:open": ["Açma", "Открыть"],
  "animation-tag:wave": ["Əl yelləmə", "Помахать рукой"],
  "animation-tag:laugh": ["Gülmə", "Смеяться"],
  "animation-tag:cry": ["Ağlama", "Плакать"],
  "animation-tag:talk": ["Danışma", "Разговаривать"],
  "Layered variant transfer": ["Laylı variasiya köçürməsi", "Перенос слоя варианта"],
  "Transfer an authored overlay to matching artwork without flattening layers or animation.": ["Hazır örtük layını uyğun rəsmə lay və animasiyaları birləşdirmədən köçürün.", "Перенесите готовый слой на совпадающий рисунок без сведения слоёв или анимации."],
  "Base asset": ["Əsas asset", "Базовый ассет"],
  "Reviewed donor asset": ["Yoxlanmış donor asset", "Проверенный донорский ассет"],
  "Use a hidden layer of the base": ["Əsas assetin gizli layından istifadə et", "Использовать скрытый слой базы"],
  "This base has no hidden authored layers.": ["Bu əsas assetdə hazırlanmış gizli lay yoxdur.", "В базе нет подготовленных скрытых слоёв."],
  "Use a separate reviewed donor asset or a hidden authored layer of the base asset": ["Ayrıca yoxlanmış donor asseti və ya əsas assetin hazırlanmış gizli layını seçin.", "Выберите отдельный проверенный донор или подготовленный скрытый слой базы."],
  "A hidden base overlay must use its authored frame order": ["Gizli örtük hazırlanmış kadr ardıcıllığı ilə istifadə olunmalıdır.", "Скрытое наложение должно использовать исходный порядок кадров."],
  "Donor overlay layer": ["Donorun örtük layı", "Слой наложения донора"],
  "Variant name": ["Variasiyanın adı", "Имя варианта"],
  "Frame mapping (donor frame numbers, zero-based)": ["Kadr uyğunluğu (donor kadr nömrələri, sıfırdan başlayır)", "Соответствие кадров (индексы кадров донора с нуля)"],
  "Allow one-pixel silhouette growth": ["Siluetin bir piksel genişlənməsinə icazə ver", "Разрешить рост силуэта на один пиксель"],
  "Every base frame must match the donor underneath the overlay exactly.": ["Hər əsas kadr donorun örtük altındakı rəsmilə tam uyğun olmalıdır.", "Каждый базовый кадр должен точно совпадать с рисунком донора под наложением."],
  "Enter every donor frame number separated by commas.": ["Bütün donor kadr nömrələrini vergüllə ayıraraq yazın.", "Введите номера всех кадров донора через запятую."],
  "Before and after, all mapped frames": ["Əvvəl və sonra, bütün uyğun kadrlar", "До и после, все сопоставленные кадры"],
  "Variant saved. Original artwork unchanged.": ["Variasiya saxlanıldı. Orijinal rəsm dəyişmədi.", "Вариант сохранён. Исходный рисунок не изменён."],
  "Add variant to queue": ["Variasiyanı növbəyə əlavə et", "Добавить вариант в очередь"],
  "Before / After": ["Əvvəl / Sonra", "До / После"],
  "Preview queued variants": ["Növbədəki variasiyalara bax", "Проверить варианты в очереди"],
  "Preview includes only queued variants. Add the current mapping to include it.": ["Önizləmə yalnız növbədəki variasiyaları əhatə edir. Cari uyğunluğu daxil etmək üçün onu növbəyə əlavə edin.", "Предпросмотр показывает только очередь. Добавьте текущее соответствие, чтобы включить его."],
  "Queued: {count}/8 variants · {frames}/24 frames · {area}/1000000 pixels": ["Növbədə: {count}/8 variasiya · {frames}/24 kadr · {area}/1000000 piksel", "В очереди: {count}/8 вариантов · {frames}/24 кадров · {area}/1000000 пикселей"],
  "Frame mapping": ["Kadr uyğunluğu", "Соответствие кадров"],
  "Remove variant {number}": ["{number}-ci variasiyanı sil", "Удалить вариант {number}"],
  "Fill in all variant fields.": ["Variasiyanın bütün xanalarını doldurun.", "Заполните все поля варианта."],
  "This variant is already queued.": ["Bu variasiya artıq növbədədir.", "Этот вариант уже в очереди."],
  "Choose at most 8 variants.": ["Ən çox 8 variasiya seçin.", "Выберите не более 8 вариантов."],
  "Split the variant selection: native review is limited to 24 frames and 1 megapixel": ["Variasiya seçimini hissələrə bölün: native yoxlama 24 kadr və 1 meqapiksellə məhduddur.", "Разделите варианты: проверка ограничена 24 кадрами и 1 мегапикселем."],
  "Variant {number}: {entry}": ["Variasiya {number}: {entry}", "Вариант {number}: {entry}"],
  "{count} variants saved. Original artwork unchanged.": ["{count} variasiya saxlanıldı. Orijinal rəsm dəyişmədi.", "Сохранено вариантов: {count}. Исходный рисунок не изменён."],
  "Overlay would extend beyond reviewed silhouette limit": ["Örtük yoxlanmış siluet həddini aşardı.", "Наложение вышло бы за пределы проверенного силуэта."],
  "Donor underlying artwork differs from mapped source frame; author a matching overlay": ["Donorun altındakı rəsm uyğunlaşdırılmış əsas kadrdan fərqlənir; uyğun örtük çəkin.", "Рисунок под слоем донора отличается от сопоставленного исходного кадра."],
  "Explicitly map every target frame to a reviewed donor frame": ["Hər hədəf kadrını yoxlanmış donor kadrı ilə ayrıca uyğunlaşdırın.", "Укажите соответствие каждого целевого кадра проверенному кадру донора."],
  "Mapped donor frame does not exist": ["Uyğunlaşdırılmış donor kadrı mövcud deyil.", "Сопоставленный кадр донора не существует."],
  "Source and donor must share native canvas, anchor, pivot and scale": ["Əsas və donor native kətan, anchor, pivot və miqyas baxımından uyğun olmalıdır.", "Исходник и донор должны иметь одинаковый холст, anchor, pivot и масштаб."],
  "Choose a visible, normal, unmasked, full-opacity donor overlay without offsets": ["Sürüşdürülməmiş, maskasız, görünən, normal rejimli və tam qeyri-şəffaf donor örtüyü seçin.", "Выберите видимый обычный слой донора без маски и смещения с полной непрозрачностью."],
  "Donor overlay must be topmost on every mapped frame": ["Hər uyğunlaşdırılmış kadrda donor örtüyü ən üst lay olmalıdır.", "Слой донора должен быть верхним во всех сопоставленных кадрах."],
  "Donor overlay cel must have normal opacity and zero offset": ["Donor örtük cel-i normal qeyri-şəffaflığa və sıfır sürüşməyə malik olmalıdır.", "Целевой кадр слоя донора должен иметь нормальную непрозрачность и нулевое смещение."],
  "Overlay uses a color outside the project palette": ["Örtük layihə palitrasından kənar rəng istifadə edir.", "Наложение использует цвет вне палитры проекта."],
  "Overlay intersects a protected region": ["Örtük qorunan sahə ilə kəsişir.", "Наложение пересекает защищённую область."],
  "Overlay does not change any target frame": ["Örtük heç bir hədəf kadrını dəyişmir.", "Наложение не изменяет ни одного целевого кадра."],
  "Overlay does not reproduce reviewed donor composite": ["Örtük yoxlanmış donor kompozisiyasını təkrarlamır.", "Наложение не воспроизводит проверенную композицию донора."],
  "Variant transfer requires binary-alpha composites": ["Variasiya köçürməsi ikili alfa kompozisiyaları tələb edir.", "Для переноса варианта необходима композиция с бинарным альфа-каналом."],
  "Use a separate reviewed donor asset": ["Ayrıca yoxlanmış donor asset istifadə edin.", "Используйте отдельный проверенный донорский ассет."],
  "Choose standalone raster artwork up to 256 px per side (no rigs, maps, linked geometry or attachments)": ["Hər tərəfi 256 px-ə qədər olan müstəqil rastr rəsmini seçin (riq, xəritə, bağlı həndəsə və əlavələr olmadan).", "Выберите отдельный растровый рисунок до 256 пикселей на сторону без рига, карт, связанной геометрии и вложений."]
}
