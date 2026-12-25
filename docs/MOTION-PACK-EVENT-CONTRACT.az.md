# Animasiya paketi — hadisə və raster kanalı müqaviləsi

## Real problem

Əvvəl `timeline.preview_motion_pack` yalnız raster asılılığı barədə xəbərdarlıq verirdi. Native sağ personajın (`d4b969d8-c34`) `chop` klipi eyni rig-li neytral nüsxəyə seçilmiş artwork olmadan köçürüləndə 8 kadrın heç birində balta görünmürdü, lakin `chop_wood` hadisəsi saxlanırdı. IK qalıq məsafəsinin sıfıra yaxın olması əşya və kontaktın həqiqətən görünməsi demək deyil.

## Yeni təhlükəsiz müqavilə

- Mövcud iki tool (`timeline.preview_motion_pack`, `timeline.apply_motion_pack`) əlavə **optional** `eventPolicy` qəbul edir: `block` (default) və `strip-affected`.
- Omitted raster kanalları olan klipdə və ya açıq artwork xəritəsi natamam olan klipdə event metadata-sının vizual asılılığı naməlumdur. Preview həmin klipin təsirlənən hadisə occurrence-larını (orijinal kadr, sıra mövqeyi, hadisə) `eventsAtRisk` altında göstərir. `eventReview.blocked` olduqda apply bütövlükdə, heç bir yazı olmadan rədd edilir.
- Müəllif tam uyğun artwork xəritəsini (lazımi hallarda qat sırasını da) seçə, yaxud `eventPolicy:"strip-affected"` seçib yenidən preview keçirə bilər. İkinci halda yalnız təsirlənmiş kliplərin həmin event qeydləri silinir. FK/IK pozası, timing, hold/playback order, source və mövcud target kadrları saxlanır. Qabaqcadan nəzərdən keçirilməmiş etiket və ya policy dəyişməsi stale review token ilə yazıla bilməz.
- Event olmayan pose-only kliplər əvvəlki kimi əlavə oluna bilər. Omitted raster kanalı olmayan, artwork natamamlığı qeyd edilməyən kliplərin mövcud generic event metadata-sı saxlanır. Tam uyğun art köçürməsi event-i və RGBA-nı dəqiq saxlayır. Əvvəllər saxlanmış layihə/kliplər retrospektiv dəyişdirilmir.
- Browser-də `Remove affected events ...` seçimi açıq və standart olaraq söndürülmüşdür. Bloklanmış preview Apply-ni açmır; istifadəçi seçimi dəyişib təzə preview almalıdır. Lean MCP xülasəsində total affected/stripped count və block status; tam occurrence siyahısı structuredContent-dədir.

Bu, **omission evidence** əsasında fail-closed qoruma mexanizmidir. Event adlarından hərəkət semantikası, fiziki dünya kontaktı və ya əşyanın görünməsi avtomatik çıxarılmır; adi tam xəritəli metadata da bədii/oyun fizikasının təsdiqi deyil. Event-lər bütövlükdə klip səviyyəsində ehtiyatlı təsirlənmiş sayılır: hansı vizual obyektin hansı event-ə bağlı olduğunu müəllif ayrıca göstərməyibsə, proqram bunu uydurmur.

## Təkrar yoxlama

`node --test tests/motion-pack-event-contract.test.js tests/motion-pack.test.js tests/motion-artwork.test.js tests/motion-retarget.test.js tests/workflow-discovery-independent.test.js`

Native mənfi sınaq: event-bearing `chop` default bloklanır; stale policy, naməlum policy və dəyişməmiş review token qəbul olunmur. Açıq strip ilə native 8 kadrın skeleti və vaxtı eyni, balta alpha-sı sıfır və event yoxdur. Tam layer pair + effective order köçürüləndə bütün native RGBA və `chop_wood` metadata-sı donor ilə eyni qalır; Godot/Phaser atlas və metadata yoxlanır. Köhnə layihə, əvvəlki target kadrı və donor source faylı dəyişmir. Eyni müqavilə generic event adlarına və təkrarlanan hold occurrence-larına aiddir.
