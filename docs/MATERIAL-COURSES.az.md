# Material course: tikili səthində tikiş detallarının çəkilməsi

`draw.material_courses` yeni bina yaratmır, mövcud rastr qatını seçilmiş əsas rənglər üzərindən redaktə edir. Əvvəl siluet, işıq və kölgə əl ilə çəkilir. Sonra üfüqi daş sıraları və ya şaquli taxta tikişləri üçün material sahəsini seçmək olar.

- `baseColors`: yalnız dəyişdirilməsi istənilən rənglər. Digər rənglər (kontur, kölgə, çərçivə) qalır.
- `joint`, istəyə görə `highlight`: tikişin tünd rəngi və qısa işıq pikselləri. Rənglər palitra kilidinə tam uyğun olmalıdır.
- `axis`: horizontal və ya vertical. `course` və `length`: sıraların eni və tikişlərarası məsafə.
- `jointJitter`: 0–2 piksel sıra ofseti; `seed`: deterministik qısa işıqlar/ofset.
- `phaseX/Y`: dünya/kətan koordinatında müstəqil faza. `light`: upper-left və upper-right.
- Qismən şəffaf seçim/rəng pikselləri, 4-qonşulu kənar və deşiklər, qorunan sahələr redaktə edilmir. Kontur və rəngləri avtomatik tanımır.
- Tək əməliyyat, tək Undo; SDK, CLI, REST və MCP-də eyni nüvə. GUI-də əvvəl sahəni seçin, sonra Xüsusiyyətlər → Piksel effektləri → Material tikişləri. Dəqiq əsas rəngi seçin, layihə palitrasından tikiş və işıq rəngi müəyyənləşdirin, önizləməni yoxlayın. Önizləmə layihəyə yazmır; versiya və yoxlama tokeni dəyişsə, tətbiq yenidən önizləmə tələb edir.
- Statik, görünən, kətanla hizalanan maskasız 256×256-a qədər rastr qatları nəzərdə tutulub. Animasiya, izometrik perspektiv və əyri material tikişləri daxil deyil.

Məsələn:
```json
{
  "assetId": "wall",
  "layerId": "ink",
  "baseColors": ["#9c7652"],
  "joint": "#705137",
  "highlight": "#bd9569",
  "axis": "horizontal",
  "course": 7,
  "length": 14,
  "jointJitter": 1,
  "seed": 42
}
```

İki qeyri-identik seçilmiş səth üzərində sınaqda deterministik, palitraya uyğun nəticə və əvvəlki kompozisiyanın seçilməmiş piksellərinin tam saxlanılması təsdiqlənib. Bu, materialın bədii keyfiyyəti üçün avtomatik zəmanət deyil; tikiş sıxlığı və kontrastı real ölçüdə ayrıca yoxlanmalıdır.
