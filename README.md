# Ev Enerji & Su Rehberi (Python + FastAPI + SQLite)

Tek bir hane (Türkiye) için elektrik (`kWh`) ve su (`m³`) tüketimini izleyen, kademeli ve çok zamanlı tarifelere göre açıklanabilir fatura tahmini hesaplayan, fiziksel birim dönüşümleri sunan, cihaz analizi, tasarruf senaryoları ve etkileşimli dünya haritası üzerinden bölge kıyaslaması yapan yerel Python web uygulaması.

## Özellikler

- **Genel Bakış**: Seçili ayın elektrik ve su tüketimi, tahmini ve gerçekleşen fatura ayrımı, önceki dönem (MoM) ve geçen yılın aynı ayı (YoY) farkları, fatura hesap dökümü ve belirsizlik notları, fiziksel birim dönüşümleri (`1 kWh = 3,6 MJ`, `1 m³ = 1000 L`), hedef takibi, cihaz/bekleme yükü dağılım çubuğu ve ayrı tüketim grafikleri.
- **Sayaç & Faturalar**: Sayaç ilk/son okuma veya doğrudan `kWh`/`m³` girişi, dönem tarih aralığı, gerçekleşen fatura ve son ödeme tarihi, kayıt düzenleme/silme ve anlık doğrulama.
- **Fiyat & Tarifeler**: Tek zamanlı, kademeli ve çok zamanlı tarife oluşturma/düzenleme, sabit ücret ve kullanıcı tanımlı vergi/ek ücret kalemleri, geçerlilik tarih aralığı (süresi dolmuş tarife uyarısı), kaynak bağlantısı doğrulaması ve aktif ev tarifesi seçimi.
- **Bölge Kıyasla**: Tıklanabilir Türkçe dünya haritası (D3 + Natural Earth), şehir koordinat işaretçileri, ülke/şehir arama, verisi olmayan ülkeler için dürüst uyarı, farklı para birimlerinde kur olmadan kıyaslama yapmama ve para birimi gruplaması.
- **Cihazlarım**: Elektrik (`W / 1000 × saat × gün`) ve su (`Litre × kullanım / 1000`) cihazları ekleme/düzenleme, sürekli açık (Always-On) işaretleme, cihaz başına yaklaşık maliyet ve sayaç ölçümüyle zorla eşitlemeden fark analizi.
- **Oyunlar & Yeşil Vadi** (`static/eco_arcade.js`): Güneşli Vadi Çiftliği (izometrik çiftlik — `static/ciftlik-diyari/`, çizim katmanı `iso.js`) ve Mikro Bricks (`static/games.js`, 15 bölüm, can sistemi ve güçlendirmeler). Oyunlarda kazanılan her 300 EP bahçeye bir ağaç diker (`TREE_EP` / `TREE_PROMISE`, `eco_arcade.js` başı); ağaç sayısı harcanan EP'den etkilenmez.
- **Fatura Ödeme (demo)**: Evim kartındaki "💳 Faturayı Öde" düğmesi. Tutarı sunucu hesaplar (gerçek fatura girildiyse o, yoksa tahmin), 10 EP = 1 TL indirim (en fazla %20), kart Luhn ile doğrulanır, yalnızca son 4 hane makbuza yazılır, gerçek para çekilmez. API: `GET /api/bills/quote?month_key=YYYY-AA`, `POST /api/bills/pay`. Deneme kartı 4242 4242 4242 4242; sonu 0002 olan kart reddedilir.
- **Tasarruf Oyunu**: 60fps yumuşak animasyonlu sayaçlarla yüzde değişim simülasyonu, aylık ve yıllık (×12) tasarruf hesabı ve kademe geçiş bildirimi.
- **Veri Saklama ve Yedekleme**: Veriler yerel `enerji_su.db` SQLite dosyasında saklanır (`ENERJI_SU_DB` ile özelleştirilebilir). JSON dışa/içe aktarma ve CSV dışa aktarma desteklenir.

## Kurulum ve Çalıştırma

```bash
pip install -r requirements.txt
uvicorn app:app --reload
```

Veya Windows'ta doğrudan `baslat.bat` dosyasına çift tıklayabilirsiniz.
Tarayıcıda `http://127.0.0.1:8000` adresini açın.

## Testleri Çalıştırma

```bash
python -m unittest discover -s tests -v
```

## Proje Yapısı

- `app.py`: FastAPI web sunucusu ve REST API uç noktaları
- `calculations.py`: Arayüz ve veritabanından bağımsız saf hesaplama motoru
- `database.py`: SQLite kalıcı depolama katmanı ve açık işaretli demo verisi
- `templates/index.html`: Ana HTML iskeleti
- `static/styles.css`: Sıcak Kağıt & Orman Yeşili tasarım sistemi ve animasyonlar
- `static/app.js`: 6 ekranın etkileşimli arayüz mantığı
- `tests/test_calculations.py`: Birim ve API entegrasyon testleri
