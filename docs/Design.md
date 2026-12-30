# Kontrast sözleşmesi

Tasarım kimliği ve token değerleri kökteki `DESIGN.md`'dedir. Burada yalnız ölçüm durur.

Renk bu projede bilgi taşır (güven ve öncelik), bu yüzden okunabilirliği bir tercih değil kısıttır. Bir rengin işaret
hâli (sütun, çizgi, kare) ile metin hâli (`-text`) ayrı tokendır: işaret eşiği 3:1, metin eşiği 4,5:1. Rampanın anlamı
değişmez; eşik tonla değil açıklıkla tutturulur.

## Ölçüm (2026-12-30)

Zeminler: taban `#0f1113`, en açık yüzey (diyalog) `#1b1f23`. İşaretler taban üzerinde, metin iki zeminde de eşiği geçer.

| Token | Taban | Diyalog | Eşik |
|---|---|---|---|
| `confidence-unknown` | 3,39 | 2,97 | 3 |
| `confidence-observed` | 3,47 | 3,04 | 3 |
| `confidence-reported` | 5,05 | 4,42 | 3 |
| `confidence-supported` | 5,92 | 5,19 | 3 |
| `confidence-corroborated` | 7,37 | 6,45 | 3 |
| `confidence-high_confidence` | 10,26 | 8,99 | 3 |
| `confidence-contradicted` | 4,01 | 3,51 | 3 |
| `priority-info` | 4,16 | 3,65 | 3 |
| `priority-low` | 4,64 | 4,07 | 3 |
| `priority-medium` | 5,17 | 4,53 | 3 |
| `priority-high` | 5,07 | 4,44 | 3 |
| `priority-critical` | 4,55 | 3,99 | 3 |
| `confidence-unknown-text` | 5,38 | 4,71 | 4,5 |
| `confidence-observed-text` | 5,31 | 4,65 | 4,5 |
| `confidence-reported-text` | 5,31 | 4,65 | 4,5 |
| `confidence-supported-text` | 5,92 | 5,19 | 4,5 |
| `confidence-corroborated-text` | 7,37 | 6,45 | 4,5 |
| `confidence-high_confidence-text` | 10,26 | 8,99 | 4,5 |
| `confidence-contradicted-text` | 5,36 | 4,70 | 4,5 |
| `priority-info-text` | 6,62 | 5,80 | 4,5 |
| `priority-low-text` | 6,71 | 5,88 | 4,5 |
| `priority-medium-text` | 6,78 | 5,94 | 4,5 |
| `priority-high-text` | 6,72 | 5,89 | 4,5 |
| `priority-critical-text` | 6,44 | 5,64 | 4,5 |

`frontend/src/app/globals.css` içindeki bir renk değişince tablo yeniden ölçülür; değer elle tahmin edilmez.
