# OsintLab

Tek analistlik, yerelde çalışan açık kaynak istihbarat (OSINT) masası. Kaynakları tarar, topladığını olduğu gibi saklar,
ondan çıkan iddiayı kanıtıyla birlikte tartar. Üç ilke: önce kanıt, geçmiş değişmez, karar insanda.

![Terfi kuyruğu: sinyale göre sıralı haberler, seçilen gözlem ve terfi edilirse alacağı puan](docs/ekranlar/kuyruk.png)

![Soruşturma: kaynaklar, puanlarıyla olgular ve hipotezler](docs/ekranlar/sorusturma.png)

Her iddianın puanı bir cetvelde durur ve hesabı açılır: kaynağın güvenilirliği 0,40, bağımsızlık 0,25, kanıt 0,20,
doğrulama 0,15. Tek kaynak en çok 0,40 alır; 0,45 eşiği ancak ikinci bir bağımsız kaynakla ya da kanıtla geçilir.
Puanın yanındaki çubuk dört gümüş tonuyla hangi dayanaktan geldiğini gösterir; boş kalan kısım eksiktir, renk yalnız çelişkide çıkar.

| | |
|---|---|
| ![Masa: toplanan gözlemlerin nereye gittiği ve iddiaların güven dağılımı](docs/ekranlar/masa.png) | ![Doğrulama: iki iddia bağlanırsa puanlarının ne olacağı](docs/ekranlar/dogrulama.png) |
| ![Graf: bir kaydın bağları, en güvenilir ilişki üstte](docs/ekranlar/graf.png) | ![Rakip hipotezler matrisi: en az tutarsız hipotez solda](docs/ekranlar/matris.png) |

Ekran görüntüleri `scripts/demo_veri.py` ve `scripts/demo_yogun.py` ile üretilen kurgusal veriyi gösterir; kişi, kurum ve olayların hepsi uydurmadır.

## İş akışı

Yan menü analistin iş sırasıdır.

| Durak | Ne yapılır |
|---|---|
| Masa | Bugün neye bakılacağı: kısa liste, izlenenlerdeki değişiklikler, iddiaların güven dağılımı |
| Topla | RSS, web sayfası ve herkese açık Telegram kanalı; zamanlanmış tarama. Yalnız izin listesindeki siteler, robots.txt'e uyarak |
| Tart | Aynı haber tek satırda gruplanır, sinyale göre sıralanır, gerekçesi yazar. Gözlemi iddiaya çevirmek ya da elemek senin kararın |
| Doğrula | İki kaynak aynı şeyi mi söylüyor, çelişiyor mu; kanıt kasası (PDF, OCR, EXIF) ve kaynak sayfanın arşiv kopyası |
| Çöz | Varlıklar, olaylar, graf; metinden çıkan alan adı, IP, CVE, özet ve ATT&CK teknikleri |
| Dosyala | Soru, kapsam, hipotez, rakip hipotezler matrisi, sonuç; TLP damgalı HTML/Markdown rapor |
| Araçlar | 25 zenginleştirme modülü, 713 dış aracın rehberi, arama sorgusu ve gölgeden saat hesabı |

Kapsam dışı: kişi hedefli gözetim. Kullanıcı adı ve telefon gibi kişi göstergeleri bilerek çıkarılmaz.

## Yapı

FastAPI ve gömülü KùzuDB (backend), Next.js (arayüz). Veri tek klasörde durur, kayıtlar ayrıca Obsidian kasası olarak
yazılır. Puanlama, sıralama ve öneriler deterministiktir, dil modeli çağrılmaz.

Ayrıntı: `docs/Final-Dokuman.md` (kararlar ve mimari), `docs/Roadmap.md` (36 faz), `docs/arayuz-islev-envanteri.md` (arayüzün işlevleri),
`docs/Terim-Sozlugu.md` (ekrandaki dil), `docs/denetim-2026-12-30.md` (son denetim).

## Çalıştırma

```powershell
.\start.ps1                     # backend (8420) + frontend (3000)
.\start.ps1 -Stop               # ikisini de kapat
.\start.ps1 -Reload             # backend --reload (yalnız hata ayıklarken: gömülü KùzuDB bağlantısını yeniler)
.\start.ps1 -InstallAutostart   # backend'i oturum açılışında pencere açmadan başlat (isteğe bağlı)
```

- Arayüz http://localhost:3000, API dokümanı http://127.0.0.1:8420/docs, Obsidian kasası `data/vault/`.
- Zamanlanmış taramalar yalnız backend açıkken çalışır; kapalıyken kaçırılan tur ilk açılışta yapılır.
- Portlar sabit: frontend `NEXT_PUBLIC_API_BASE`, CORS ve oturum sonu kasa senkronu 8420'ye bağlı.
- Arayüz portu: varsayılan 3000. Başka bir uygulama 3000'i tutuyorsa `.\start.ps1 -WebPort 3001`.
  Backend tarayıcıdan okuma (CORS) ve yazma (CSRF) iznini aynı listeden verir: varsayılan
  `localhost:3000` / `127.0.0.1:3000`, `OSINTLAB_FRONTEND_PORT=3001` (virgülle birden fazla) bu
  porta yalnızca `localhost` ve `127.0.0.1` origin'ini ekler; başka bir site için izin açmaz, geçersiz
  değerde backend açılmaz. `start.ps1 -WebPort` değişkeni kendisi verir; backend autostart ile zaten
  ayaktaysa ve portu tanımıyorsa uyarır (`.\start.ps1 -InstallAutostart -WebPort 3001` görevi o portla kurar).
- İlk kurulum: `cd backend; py -3.12 -m venv .venv; .venv\Scripts\pip install -r requirements-dev.txt`,
  `cd frontend; npm install`.

## Demo verisi

Gerçek veriye dokunmadan denemek için ayrı bir veri kökü aç:

```powershell
$env:OSINTLAB_DATA_DIR = "$env:TEMP\osintlab-demo"; $env:OSINTLAB_SCHEDULER = "0"; $env:OSINTLAB_FRONTEND_PORT = "4146"
cd backend; .venv\Scripts\python -m uvicorn app.main:app --port 4145
# ikinci pencerede
backend\.venv\Scripts\python scripts\demo_veri.py http://127.0.0.1:4145
cd frontend; $env:NEXT_PUBLIC_API_BASE = "http://127.0.0.1:4145"; npx next dev -p 4146
```

## Test

```powershell
cd backend; .venv\Scripts\python -m pytest       # testler kendi geçici veri kökünde, gerçek data/'ya dokunmaz
cd frontend; npx tsc --noEmit; npm run lint; npm run build
```

CI (`.github/workflows/ci.yml`) her push'ta backend testlerini, ruff'ı ve frontend tip/lint/derlemesini koşar.

Veri (`data/`) ve gizli ayarlar git'e girmez.
