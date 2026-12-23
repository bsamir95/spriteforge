# Üçüncü native art pilotu — müstəqil QA

Bütün nümunələr SpriteForge vasitəsilə çəkilib. Referans pikseli və xarici şəkil daxil edilməyib. Plain qəsdən bir qədər sadələşdirilmiş səthdir; brush nəticəsi müəllifin seçilmiş səth maskasına tətbiq edilir. Bu, tam obyektin avtomatik generasiyası deyil. Eyni canvas, nearest-neighbor 1× və 3×. Vizual bal subyektivdir, texniki test nəticəsi deyil.

| Obyekt | Plain | Brush | Volume70 | Manual V1 | Son |
|---|---:|---:|---:|---:|---:|
| Qızılağac |6.0|6.6|6.9|7.5|7.5|
| Ardıc |5.7|6.3|6.3|7.2|7.2|
| Laylı qaya |6.6|7.2|—|7.5|7.8|
| Alçaq qumdaşı |6.0|6.6|—|6.6|7.2|

Qızılağacın tacındakı əsas kütlələr və kölgə volume70 ilə daha aydın, amma yarpaq işıqları zəifləyir. Ardıcda bu mübadilə vizual artım vermir. Manual qaya çatları, layları və yan səthləri daha fərqli göstərir; brush iri səthləri tez modelləşdirir, amma həddindən artıq düz kölgə sərhədi qalır. Son dörd nümunə arasında heç biri 8.5 hədəfinə çatmayıb.

**Miqyas:** 32px dünya vahidi, görünən hədlər (kölgə daxil): 59×72, 35×34, 50×46, 59×36; əvvəlki ev 82×86 və enliyarpaq 59×71. Ölçü münasibətləri məqsədli cozy üslubunda uyğundur. Səhnə sübutunda iri ağac evlə eyni hündürlük qrupundadır, ardıc balacadır; qaya alçaq/upright fərqi oxunur. Təkrar obyektlər eyni siluet kimi görünür, mövcud torpaq yolu iti bucaqlıdır; bu səhnə yalnız miqyas yoxlamasıdır, premium xəritə deyil.

Dörd editable arxiv bərpa edildi, PNG byte-exact, qat quruluşu, pivot və collision eyni; kölgə söndürüldükdə yalnız 0/255 alpha. Undo və project export/import dəqiqdir. Bütün görünən rənglər 28 rənglik ortaq palitradandır. Brush müqayisələrində alpha/lattice sabitdir.
