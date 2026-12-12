**Türkçe** / [English](README.en.md)

# LumaSprite Studio

[![Canlı demo · Vercel](https://img.shields.io/badge/Canl%C4%B1%20demo-Vercel-171717?style=for-the-badge&logo=vercel&logoColor=white)](https://lumasprite-studio.vercel.app)

`main` dalına yapılan her push, Vercel üzerinden mevcut canlı demo adresine otomatik olarak dağıtılır.

[Proje portföyünü aç ↗](https://egemen-portfoy.vercel.app)

**Piksel çiz, kareleri canlandır ve sprite’ını hareketli ışık altında dene.**

LumaSprite Studio, tarayıcıda çalışan bir 2D piksel editörü ve normal harita stüdyosu. Bir sprite’ı katmanlar halinde çizebilir veya PNG olarak içe aktarabilir, kare animasyonu oluşturabilir ve sonuçları oyun projelerinde kullanılabilecek bir atlas paketi olarak dışa aktarabilirsin.

![LumaSprite Studio’da kristal çizimi, zaman çizelgesi ve WebGL2 ışık önizlemesi](docs/screenshots/lumasprite-studio.png)

## Neden yaptık?

Bir piksel animasyonunun çizimden oyun motoruna giden yolunu tek çalışma alanında toplamak istedik. Özellikle küçük sprite’larda bir yüzeyin ışık altında nasıl görüneceğini, her kare için elle normal harita çizmeden denemek istedik. Stüdyo, sprite’ın renk ve saydamlığından bir yükseklik alanı çıkarıyor. Böylece ışık yönünü değiştirirken çizdiğin yüzeyin kabartısını, gölgelerini ve parlak noktalarını anında görebiliyorsun.

## Neler yapabilirsin?

| Alan | Özellikler |
| --- | --- |
| **Piksel editörü** | Kalem, silgi, kova, renk paleti, özel renk, X/Y aynalama ve piksel ızgarası |
| **Katmanlar ve animasyon** | Katman görünürlüğü, boş kare ekleme, kare çoğaltma, kare süreleri, oynatma ve geri al/ileri al |
| **PNG ve normal harita** | PNG’yi seçili kareye yeni katman olarak ekleme, Sobel tabanlı normal üretimi, derinlik, yumuşaklık ve kenar keskinliği ayarları |
| **Işık simülasyonu** | İmleçle hareket eden ışık, ayarlanabilir yükseklik, mesafeye göre ışık azalması, yükseklik alanından gölge ve parlama |
| **Dışa aktarma** | Aynı yerleşimi paylaşan sprite atlası, normal atlası ve kare bilgileri içeren ZIP |

![Aynı kristal sprite’ının renk kodlu teğet uzayı normal haritası](docs/screenshots/lumasprite-normal.png)

## Yerelde çalıştır

Node.js **22.12+** ve npm kullan.

```sh
git clone https://github.com/egemenulutas123-wq/lumasprite-studio.git
cd lumasprite-studio
npm ci
npm run dev
```

Vite’ın terminalde gösterdiği adresi tarayıcıda aç. **Yeni çalışma** ile boş bir sprite oluşturabilir veya örnek kristal animasyonu üzerinden başlayabilirsin. PNG dosyaları ve yeni çalışma alanları en fazla **256 × 256 piksel** olabilir. PNG içe aktarılırken çalışma alanı gerekirse büyür.

| Kısayol | İşlem |
| --- | --- |
| `B` / `E` / `G` | Kalem / silgi / kova |
| `Space` | Animasyonu oynat veya duraklat |
| `Ctrl/Cmd + Z` | Geri al |
| `Ctrl/Cmd + Shift + Z` | İleri al |

## Hangi teknolojileri kullandık?

| Teknoloji | Görevi |
| --- | --- |
| **TypeScript** | Proje durumu, çizim araçları, normal harita hesapları, arayüz olayları ve dışa aktarma |
| **Vite** | Yerel geliştirme sunucusu ve üretim derlemesi |
| **HTML5 Canvas 2D** | Piksel editörü, katman birleştirme, kare küçük resimleri ve PNG kodlama |
| **TypedArray ve ImageData** | RGBA piksel verileri, yükseklik alanı ve normal harita tamponları |
| **WebGL2 ve GLSL ES 3.00** | Renk, normal ve yükseklik dokularından dinamik aydınlatma, gölge ve parlama |
| **Blob, DataView ve CRC-32** | İki PNG ve JSON dosyasını tarayıcıda ZIP olarak paketleme |

## Çizimden atlas paketine

1. Her animasyon karesi, katman başına bir RGBA piksel tamponu tutar. Canvas 2D görünür katmanları sırayla birleştirir.
2. Birleşik kareden parlaklık ve alfa ile yükseklik hesaplanır. Yumuşatma ve kenar keskinliği ayarları bu alanı şekillendirir. Sobel türevleri, teğet uzayı normaline dönüştürülür.
3. WebGL2 renk, normal ve yükseklik dokularını ayrı ayrı örnekler. Fragment shader, ışığa doğru yükseklik alanı boyunca örnek alarak kabartının ışığı kestiği bölgeleri koyulaştırır. Normal ve ışık yönü, aydınlatma ile parlama şiddetini belirler.
4. Dışa aktarma her kareyi aynı boyutta bir atlas hücresine yerleştirir. Sprite ve normal atlasları aynı koordinatları kullanır. Kare koordinatları sol üstten, süreler milisaniye cinsinden ölçülür.

| ZIP içeriği | Açıklama |
| --- | --- |
| `sprite-sheet.png` | Görünür katmanları birleştirilmiş renklendirilmiş kareler |
| `normal-map.png` | Aynı atlas düzeninde, yeşil kanalı yukarı (+Y) işaret eden teğet uzayı normal haritası |
| `frames.json` | Atlas boyutu ve her kare için `index`, `x`, `y`, `width`, `height`, `durationMs` |

## Geliştirme sırasında neyi çözdük?

| Sorun | Çözüm |
| --- | --- |
| İşaretçi iki olay arasında birden fazla piksel atladığında çizgide boşluk oluşabiliyordu. | Son ve mevcut hücre arasını Bresenham adımlarıyla doldurduk. X/Y simetrisini her adıma uyguladık. |
| Hızlı oynat/duraklat sırasında önceki animasyon geri çağrısı sırada kalabiliyordu. | Her animasyon isteğinin kimliğini saklayıp duraklatırken iptal ettik. Kare seçiminde özgün kare süresini kullandık. |
| Işığı oynatınca görüntünün değiştiğini görmek, gölge ve parlamanın ayrı ayrı çalıştığını göstermiyordu. | Chrome’da WebGL2 piksel verisini okuduk. Bir testte gölge hesabı açık ve kapalı shader çıktılarını karşılaştırdık. Ayrı bir testte parlama değerinin görüntü enerjisini artırdığını ölçtük. |
| İndirilen ZIP’in açılması, iki PNG’nin doğru kareye hizalandığını tek başına göstermiyordu. | CRC değerlerini doğruladık, iki PNG’yi tarayıcıda yeniden açtık, saydamlıklarını karşılaştırdık ve içe aktarılan bir pikseli JSON koordinatlarıyla atlas içinde bulduk. |

## Proje yapısı

```text
lumasprite-studio/
├── docs/screenshots/   # Canlı ışık ve normal harita ekran görüntüleri
├── src/
│   ├── main.ts         # Editör, giriş olayları, zaman çizelgesi ve geçmiş
│   ├── project.ts      # Kareler, katmanlar, piksel işlemleri ve örnek sprite
│   ├── normal.ts       # Yükseklik alanı, yumuşatma ve Sobel türevi
│   ├── lighting.ts     # Vertex/fragment shader, dokular ve WebGL2 çizimi
│   ├── export.ts       # Sprite atlası, normal atlası, JSON ve ZIP
│   └── style.css       # Arayüz ve ekran boyutuna göre yerleşim
├── tests/browser.mjs  # Chrome üzerinden uçtan uca testler
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
└── vite.config.ts
```

## Derleme ve test

```sh
npm run build
npm run test:browser
```

Tarayıcı testi, üretim derlemesini yerel bir sunucudan açar ve geçici bir Chrome profili kullanır. Chrome farklı konumdaysa `CHROME_PATH` ortam değişkenini ayarla. Testler, WebGL2 gölge ve parlamayı, Sobel ayarlarını, çizim araçlarını ve geçmişi, oynatmayı, PNG içe aktarmayı, ZIP içeriğini ve dar ekran yerleşimini kapsar.
