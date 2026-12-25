# Meadow old oak — native editable pilot

Bu, SpriteForge SDK vasitəsilə sıfırdan çəkilmiş orijinal, opt-in ağac formasıdır. `sample/nature-pro/tree.png` dəyişdirilməyib. Yeni preset avtomatik aktivləşdirilmir.

- 64×80, 32px world grid, 1:1 pixelScale/worldScale; əvvəlki palitra, anchor `[0.5,0.875]` və collision `{x:27,y:61,width:11,height:10}` saxlanılıb.
- Beş ayrı redaktə olunan lay: kölgə, gövdə/budaq/köklər, tac silueti və örtüşmə, tac səthləri, yarpaq klasterləri.
- Gövdə sağa açılan aşağı budaqla tacın asimmetrik çiyninə bağlanır. Tacın aşağı qaranlıq sahələri və üst-sol işıq məqsədli pixel cluster-lərlə işlənib; random səs-küy yoxdur.
- İkinci visual pass-də qalın tünd haşiyə azaldılıb, böyük səthlərin sərhədində lokal klasterlər və görünən aşağı budaq əlavə edilib.
- Qara/tünd plum outline pikselləri 294→120; bu rəqəm yalnız texniki ölçüdür, bədii keyfiyyət balı sayılmır. Yeni ağacın opaque pikselləri 2266, əvvəlkinin 2461; bütün görünən rənglər orijinal palette-də, alpha yalnız 0/255.
- Eyni native zəmin parçasında 1× və 4× A/B: solda əvvəlki Meadow broadleaf, sağda yeni Meadow old oak. Proof yalnız iki bərabər ölçülü müqayisə hücrəsidir, tam oyun səhnəsi deyil.
- `recipe.json`: yenidən işlədilə bilən açıq stroke resepti; `old-oak.spriteforge`, `old-oak.sfasset.zip`: real layihə/laylar. PNG preview, arxiv restore, project reopen, ayrı lay render, visibility/Undo və deterministik replay dəqiqdir.
- Candidate SHA256: `091836ccff2ac870f22245b3e4395bd94035263bb811eed7f6831170462f4c3c`.
- Fokus test: `node --test tests/native-quality-tree.test.js` — 2/2.

**Bədii sərhəd:** əvvəlkindən seçilən siluet, daha görünən budaq və yumşaq kənar, amma tacın bəzi kölgə cizgiləri hələ qrafik və lokal işıq səthləri iri hiss olunur; tək forma yeni unseen kateqoriyanın həlli deyil. Bu, yaradıcı pilotdur. Müstəqil real kontekst review-dan sonra yalnız 8,5+ olduqda reward-a buraxıla bilər. Avtomatik generasiya, ML təlimi və premium iddiası yoxdur.
