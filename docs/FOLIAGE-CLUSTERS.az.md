# Yarpaq topaları

`draw.foliage_clusters` seçilmiş rastr sahəsində yarpaq topalarının işıq, orta ton və kölgə detallarını çəkir. Yeni ağac və ya kol silueti yaratmır, materialı avtomatik tanımır. Əvvəl böyük yarpaq kütləsini çəkin; sonra sahəni seçib yalnız dəyişdirilməli əsas rəngləri göstərin.

- `baseColors` – 1–16 dəqiq əsas rəng; digər rənglər dəyişmir.
- `shadow`, `mid`, `highlight` – ayrı, tünddən açığa üç rəngli rampa.
- `size` – topaların 5–20 piksel ölçüsü; `density` – 25–100 sıxlıq; `seed` – deterministik variasiya.
- `light` – upper-left və ya upper-right.
- Seçimli `volume` (0–100, standart 0): hər ayrı, 4-qonşulu seçilmiş əsas rəng kütləsində geniş işıq/kölgə bölgüsü. 0 əvvəlki yerli yarpaq topaları üsulunu tam saxlayır; 70 alder və juniper sınağında daha sakit kölgə bölgüsü verdi, lakin əl ilə çəkilmiş budaq və iynəyarpaq qatlarını əvəz etmir.
- Yarı-şəffaf piksellər, seçim kənarı/deşiklər (4-qonşulu), qorunan piksellər və digər rənglər dəyişdirilmir. Palitra kilidinə dəqiq əməl olunur.
- Statik, normal qarışdırılan, 100% opacity-li, hizalanmış rastr qatları (maksimum 256×256) üçündür. Animasiya və əyri səhnə proyeksiyası daxil deyil.
- Eyni əməliyyat SDK, CLI, REST və MCP-də; `workflow.preview` ilə yoxlayıb `workflow.batch` ilə bir əməliyyat kimi tətbiq etmək olar. Bir Undo əvvəlki vəziyyəti bərpa edir.

Məsələn:
```json
{"assetId":"tree","layerId":"canopy","baseColors":["#3e6548"],"shadow":"#305441","mid":"#58804d","highlight":"#79a15a","size":11,"density":70,"seed":42,"light":"upper-left"}
```

Bu, kiçik yarpaq rəng qruplarının çəkilməsini sürətləndirən alətdir. Böyük siluet, perspektiv, material və makro işıq bölgüsü rəssamın qərarı olaraq qalır. Nəticəni 1× ölçüdə yoxlayın.
