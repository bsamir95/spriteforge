# Reference Studio — istiqamətləndirilmiş seçim və çoxhissəli qatlar

## Nə dəyişir?

Mövcud tək hissə, çoxnişanlı seçim, lasso, rəng filtri, qoruma, material
palitrası və ixrac alətləri qorunur. Yeni mexanizmlər ümumi semantik model deyil.

1. **Eksperimental rəng seçimi:** istənilən və istənməyən piksellər
   göstərilir; proqram rəng yaxınlığı və əlaqəlilik üzrə maska təklif edir.
   Qorunan, görünməyən, şəffaf/yarımşəffaf və digər qatla örtüşən piksellər
   təklifə daxil edilmir. Qeyri-müəyyənlikdə təklifdən imtina mümkündür.
2. **Çoxhissəli ayırma:** Suggest material areas bölməsində ayrı təklifləri
   əl ilə yoxla və 2–6 adlı hissəyə qrupla. Bütün hissələri eyni
   önizləmədə gör, sonra bir redaktə olunan nüsxə saxla. Təyin edilməyən
   piksellər qalan qatda saxlanır. Bu, material tanıma deyil.
3. **Əl ilə seçimləri toplamaq:** seçilmiş maskaları yadda saxla, növbəti
   hissəni kətanda lasso və ya fırça ilə seç, son dəfə birlikdə önizlə.
   Maskalar yalnız brauzer sessiyasında saxlanır; mənbə şəkil dəyişəndə
   köhnə qaralama rədd olunur. Hazır qatlı nüsxə isə layihədə saxlanır.

## Müstəqil qiymətləndirmə

Sadə iki pilot propda rənglə seçim 47 və 30 əl düzəlişi tələb
edən nəticəni 0-a endirdi. Lakin radius bir pilotda dəyişdirildiyi üçün
bunlar öyrədilmiş və ya əvvəlcədən görülməmiş nümunələr deyil.

Əvvəlcədən dondurulmuş iki fərqli orijinal 40×40 prop:

| Referans | Köhnə məhdud seçim | Eksperimental yeni seçim |
|---|---|---|
| Distillə aparatı (425 istənilən piksel) | 183 düzgün, 14 artıq | 13 düzgün, 0 artıq; iki hissədə imtina |
| Manqal: qab, kömür, tutacaq (426 istənilən piksel) | 266 düzgün, 0 artıq | 107 düzgün, 0 artıq; tutacaq imtina |

Bu nəticə ümumi avtomatik seqmentasiya üçün qəbul meyarını keçmir. İkinci
yerli rəng keçidi yanaşması da bu iki sınaqda fayda vermədi və birləşdirilmədi.
Rəng yaxınlığı materialın mənasını müəyyən etmir. Əsas yol hələ də
istinad edilmiş seçim, lasso/fırça düzəlişi və təhlükəsiz maska təsdiqidir.

Distillə aparatında təmiz region ID-lərinin bir əməliyyatda ayrılması
333/775 görünən pikseli dörd qata qoydu, 442 piksellik qalıq saxlandı.
Paylaşılan mürəkkəb konturu və oxşar taxta/pirinç rəngləri ayrıca əl maskası
tələb edir. Orijinal PNG və kompozit piksel səviyyəsində qorunmalıdır.

API-lər yalnız istifadəçinin seçdiyi hissələrlə işləyir və heç bir xarici
model çağırmır. Bu mərhələ perspektiv çevirməsi, semantik tanıma və tam
Reference Studio Pro deyil.

Əl ilə nəzərdən keçirilmiş 13 düzbucaqlı əməliyyatı (5 qazan, 5 boru,
2 şüşə, 1 birləşdirici) eyni dondurulmuş distillə aparatında 425/425
pikseli dəqiq ayırdı. 350 qalıq piksel, o cümlədən 23 qorunan piksel
toxunulmaz qaldı. Hər qatın RGBA baytları, görünən kompozit, ayrıca
SQLite açılışı və bir Undo yoxlanıldı. Bu 13 əl əməliyyatıdır, avtomatik
seqmentasiya və ya insan sürəti ölçməsi deyil.

Təkrar: `node --test tests/reference-holdout-manual.test.js`.
İki dondurulmuş mənbə və maskalar tests/fixtures/reference-holdout-*
qovluqlarında saxlanır.
