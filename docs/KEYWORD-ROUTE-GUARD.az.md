# Lokal keyword generator: yanlış marşruta qarşı açıq yoxlama

`asset.create_from_description` mövcud söz-açarı generatorudur, vizual məna tanıyan AI deyil. Məsələn, əvvəlki `weeping willow tree` oak, `stone castle` stone texture, `glass greenhouse` cottage kimi uğurla render edilə bilirdi. Belə bir "uğur" istifadəçinin istədiyi obyektin yaradılması demək deyil.

Agent və istifadəçi indi **opsional** `expectedKind` verə bilər:

```json
{"prompt":"weeping willow tree","expectedKind":"willow","width":64,"height":64}
```

Nəticə `ROUTE_MISMATCH`: expected willow; resolved oak. Asset yaradılmır. Naməlum marşrutda resolved none görünür. Məqsəd səssiz yanlış nəticənin qarşısını almaqdır, mövcud olmayan generator yaratmaq və ya sifarişə uyğun olmayan fallback-u dəyişmək deyil.

```json
{"prompt":"pine tree","expectedKind":"pine","width":64,"height":64}
```

Uyğun marşrut: əvvəlki generator işləyir, cavabda `route` (expectedKind, resolvedKind, method=local-keyword, verified=explicit-assertion-only) əlavə olunur. Bu yalnız verilən route ID ilə faktiki route ID-nin uyğunluğu, bədii keyfiyyət/semantik düzgünlük təsdiqi deyil. `tree` shortcut üçün həqiqi route `oak` və ya `pine`; `grass` materialı üçün `grass-material` route ID-si, illustration üçün `grass`. ID kiçik latın hərfləri, rəqəm və tire ilə yazılır, 1–64 simvol (ilk hərf a–z).

`workflow.generate_asset_pack` daxilində item-ə eyni `expectedKind` əlavə edilə bilər. Bir mismatch olduqda bütün pack transaction rollback edilir. Köhnə çağırışlarda sahə verilməzsə əvvəlki davranış, render, generator resepti və cavab saxlanılır. Reseptdə guard məlumatı saxlanmır. Catalog alətin məhdudiyyətini açıq göstərir.

**Yoxlama:** əvvəlki 26 EN/AZ real prompt pilotu, gözlənilən obyekt ID-si ilə təkrar. İngilis fence uyğun gəldi, 25 mismatch rədd edildi; bunların 13-ü əvvəl uğurla render edilən lakin yanlış obyekt idi. Rədd edilən çağırışlar project revision və piksel/blob vəziyyətini dəyişmədi. Matching guard və köhnə çağırışın PNG/resepti exact; atomic pack rollback; SDK/CLI/compact lean MCP eyni mismatch. Yeni 4/4 fokus test; əvvəlki katalog/pipeline/studio/frozen contract daxil 20/20 regres (26-row test əlavə edilməzdən əvvəl). Yeni alət və ya model yoxdur.
