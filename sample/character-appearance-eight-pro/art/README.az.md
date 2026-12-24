# 16px və 32px Linked8 — aksesuar master sınağı

`node accessory-replay.mjs` əvvəlki native 16×16 və 32×32 yerimə layihələrini yükləyir, bütöv bağlı səkkiz görünüşü duplicate edir və hər görünüşə iki yeni raster lay əlavə edir: **Cap** və **Basket**. Original baş, saç, gövdə və ayaqlar yenidən çəkilmir. Başlıq Head joint-a, səbət hər istiqamətin **fiziki sol əl**-inə uyğun Near/Far hand joint-a bağlanır; alias dəyişəndə anatomik əl dəyişmir. Səbət əlin arxasındadır; uzaq əl təbii olaraq gövdə arxasında qala bilir.

İki ölçüdə ayrı native klaster rəsmi. 32px səbət 5×5; 16px 3×3. İlk səbət əl altında cuff kimi görünürdü, final üçün grip ilə əlaqəsi saxlanaraq aşağı çəkildi. 16px-də çox xırda detallar mümkün deyil; məqsəd real redaktə və perspektivli lay/rig sınağıdır, premium bədii iddia deyil.

- `master-proof.json`: iki master, source/project hash, group mapping, lay adları, frame sayları.
- `accessory-16/32.spriteforge`: editable 18 lay / 16 joint; 40+72 actual kadr.
- `accessory-16/32-directional.zip`: actual Idle/Walk ixracı.
- `accessory-16/32-1x.png` və 4x: original, yalnız cap, yalnız basket və hər ikisi, sıra ilə.
- `accessory-16/32-proof.json`: bütün kadr üçün original hər layın RGBA exact, real solved joints/cadence/anchor original, yeni laylar rigid native translations exact, portable reopen exact; 112 cap görünür, 109 basket görünür, 112 isolated grip contact. 86 görünən grip, 26 occluded/unknown (saxta premium qəbul deyil). 4-connected composite, yeni edge pikseli yoxdur. 
- Master-də hər iki aksesuar default görünür. Variant resepti visibility və mövcud geyim palitrasını ayrı idarə edir.

Head joint və hand joint hərəkətləri dəyişdirilmir. Bu yalnız yerimədə iki aksesuarın bağlı qalmasıdır, alət istifadəsi, IK grasp, animasiya və ya universal automatic equipment generator deyil.
