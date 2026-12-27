# Məqsədli MCP kəşf auditi

Baza 8326359, ayrı work/quality-mcp-discovery. Həqiqi compact lean
MCP stdio söhbətində seçim qorunması və material tonlarının
dəyişdirilməsi məqsədləri düzgün alətə çatmırdı. Yeni alət yaradılmadı:
yalnız artıq mövcud search-intents.js dəqiq EN/AZ ifadə siyahısı
genişləndirildi, ümumi qeyri-dəqiq uyğunluq, schema və invocation
dəyişdirilmədi.

| Sorğu | Əvvəl | Sonra | JSON response B əvvəl→sonra |
| --- | --- | --- | ---: |
| protect selected region | palette.map_layers (write), yanlış əməliyyat | protected_regions.save (write), preview/list (read) | 1124→1358 |
| protect selected pixels | 8 nəticə, save yoxdur | eyni 3 məqsədli alət | 5111→1358 |
| seçilən sahəni qoru | 0 | eyni 3 məqsədli alət | 438→1358 |
| change material tones | reference_style.preview tək | iki preview/read, iki reviewed apply/write | 1218→2984 |
| material tonlarını dəyiş | 0 | eyni 4 məqsədli alət | 438→2984 |

Qoruma named metadata write-dır, artwork rəngini dəyişdirmir.
Material ümumi sorğusunda iki preview əvvəl gəlir: reference_style
2–6 ayrılmış lay, material_ramp cari seçim üçün. Hər ikisinin apply
əməliyyatı preview fingerprint və project version tələb edir. Cari
seçimdə tonal redaktə üçün ayrıca dar ifadə yalnız material_ramp cütünü
tapır. Kəşf özü heç bir yazı icra etmir.

13 baseline sorğu real MCP ilə ölçülüb: müqayisədə 8 digər exact
ID, unrelated və distractor sorğularında result sırası/effect və
serialized response ölçüsü eyni qaldı. 19 compact startup aləti
dəyişmədi; effect/namespace/pagination, describe required fields,
local Engine ilə structured parity, persistent project state
dəyişikliyi olmaması yoxlandı. Məqsədli cavabların ümumi ölçüsü
3100 B-dan aşağıdır. Bu ifadə qaydası universal semantic inference
deyil, daha geniş qeyri-müəyyən sorğular üçün əvvəlki davranış qalır.

Dəlil tests/quality-mcp-discovery.test.js və
tests/fixtures/quality-mcp-discovery-8326359.json (actual pre-change).
Yeni stdio testi 1/1; mövcud registry-discovery-budget,
workflow-discovery-independent, workflow-task-discovery testləri
də ayrıca eyni run-da keçirilib. Main/push/release/version dəyişikliyi
yoxdur; yekun inteqrasiya reqressiyası gözlənilir.
