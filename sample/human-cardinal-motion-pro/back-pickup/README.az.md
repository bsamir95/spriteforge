# Arxa istiqamət — mövcud native qutu animasiyasının birləşdirilməsi

Əvvəlki auditdə `sample/character-native-action-pro/pickup-back/` qovluğunda 7 götürmə və 5 yerə qoyma kadrı aşkarlanıb. Yenidən çəkilməyib və generator yaradılmayıb. Mövcud arxa istiqamət layihəsində 31 kadr və 6 klip qorunmaqla, həmin müəlliflik cels ayrıca editable nüsxəyə köçürülür. Lay adları, 16 native bədən layının tam məlumatı, skelet sümükləri, anchor/pivot və ilk doqquz pozanın native qat/composite pikselləri eynidir; fərqli donor layihəsinin ümumi profilini idxal etmirik.

Təkrar icra: əvvəl `node sample/human-cardinal-motion-pro/front-back/replay.mjs`, daha sonra `node sample/human-cardinal-motion-pro/back-pickup/replay.mjs`. Nəticələr `output/human-cardinal-back-pickup/` qovluğunda. Hər yeni kadrın PNG-si və bütün Godot/Phaser paketləri var. 31×16 əvvəlki və 12×17 yeni lay/composite müqayisəsi dəqiqdir; source arxiv dəyişməyib, portable import/reopen dəqiqdir.

## Vizual məhdudiyyət

Native arxa görüntüdə qutu fiziki olaraq bədənin qarşısındadır, buna görə arxadan bədənin arxasında qismən və ya tam gizlənir. Əl–qutu ayrı lay kontaktı **14/14**, real kompozitdə görünən kontakt isə **5/14**; iki kadrda qutu tam gizlənir. Bu, kameraya yanlış istiqamətdə qutunu önə çəkməklə və ya qeyri-real böyütmə ilə ört-basdır edilməyib. 4× real nəticədə hərəkətin məqsədi zəif oxunur. Buna görə bu istiqaməti gameplay-ready və ya premium kimi qəbul etmirik; ayrıca scene/elevation/soket və məqsədli görünürlük həlli tələb olunur. Carry-idle/walk yeni yaradılmayıb.
