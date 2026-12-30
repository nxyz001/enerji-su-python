# Shared farm model folder

Bu klasör, 2D çiftlik oyununun ortak asset kaynağıdır. Asset’ler kullanım amacına göre ayrılmıştır:

| Klasör | İçerik |
|---|---|
| `characters` | Fox farmer NPC sprite |
| `props` | Tavuk, domuz ve inek sprite sheet |
| `tiles` | Çim, toprak, ekili tarla, tahta, çit, gölet, taş ve bina karo sheet’i |
| `resources` | Kaya, taş, kütük, ananas, karpuz, kazma ve diğer kaynak ikonları |
| `ui` | Kahverengi/bej panel, buton, inventory slot ve hareket/savaş ikonları |

## Kaynak ve lisans notu

- `characters/`, `props/` ve `tiles/`: Cozy Farm Top-Down Pack free sampler. Kaynak README’sine göre CC0 ve ticari kullanıma açık; atıf zorunlu değil.
- `ui/` ve `resources/`: Cozy World UI Basic Pack. Paket klasöründeki `License.txt` boş olduğu için bu asset’lerin lisans kapsamı doğrulanmış kabul edilmemelidir. Projede kaynak klasöründeki kopyalar korunuyor; yayınlamadan önce paket sahibinin lisansını netleştir.

## Stil kuralları

- 2D piksel art, güçlü koyu kontur ve sınırlı sıcak palet.
- 32/64 px grid mantığı; karakter ve hayvanlar aynı piksel ölçeğinde tutulmalı.
- Harita için `sampler_tiles.png`, canlılar için `sampler_props.png` ve `farmer_fox_npc.png` kullanılmalı.
- UI’da aynı kahverengi/bej panel ailesi ve ikon konturu korunmalı.
