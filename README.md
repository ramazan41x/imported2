# TRON Wallet Manager 🚀

Modern ve profesyonel TRON HD cüzdan yönetim uygulaması. BIP39 ve BIP44 standartlarını kullanarak hierarchical deterministic (HD) cüzdanlar oluşturun, yönetin ve transfer işlemleri yapın.

## ✨ Özellikler

### 🔐 Cüzdan Yönetimi
- 🎲 **Rastgele Cüzdan Oluşturma**: 12 kelimelik mnemonic ile yeni cüzdan
- 📥 **Cüzdan İçe Aktarma**: Mevcut mnemonic ile cüzdan geri yükleme
- 🔐 **HD Wallet Desteği**: BIP44 standardına uygun sınırsız alt cüzdan
- 🔑 **Private Key Erişimi**: Her alt cüzdanın private key'ine erişim
- 📄 **Pagination**: 10'ar cüzdan ile sayfalama

### 💰 Bakiye Yönetimi
- 💎 **TRX Bakiyesi**: Gerçek zamanlı TRX bakiye gösterimi
- 💵 **USDT Bakiyesi**: TRC20 USDT bakiye takibi
- 📊 **Tablo Görünümü**: Tüm cüzdanları tek ekranda görün
- 🔄 **Otomatik Güncelleme**: Her işlemden sonra bakiye güncelleme

### 🚀 Transfer İşlemleri
- ⚡ **Tekli Transfer**: Bir cüzdandan istediğiniz adrese TRX/USDT gönder
- 📤 **Toplu Transfer**: Birden fazla cüzdandan tek adrese toplama
- 📥 **Toplu Bölme**: Bir cüzdandan birden fazla cüzdana dağıtım
- 💡 **Eşit/Özel Dağıtım**: Bakiyeyi eşit böl veya özel miktar belirle
- 📈 **Transfer Önizleme**: İşlem öncesi detaylı önizleme

### 🎨 Kullanıcı Deneyimi
- 🎨 **Modern UI**: Tailwind CSS ile responsive tasarım
- 🌓 **Dark Mode**: Otomatik karanlık mod desteği
- 📋 **QR Kod**: Her adres için QR kod oluşturma
- 🔍 **Kolay Kopyalama**: Tek tıkla adres, private key kopyalama
- ⚡ **Hızlı ve Güvenli**: Client-side işlemler

## 🛠️ Teknolojiler

- **Next.js 14** - React framework
- **TypeScript** - Type-safe development
- **Tailwind CSS** - Modern styling
- **TronWeb** - TRON blockchain etkileşimi
- **BIP39** - Mnemonic kod üretimi
- **BIP32** - Hierarchical deterministic wallets

## 🚀 Kurulum

### 1. Bağımlılıkları Yükleyin

```bash
npm install
# veya
yarn install
# veya
pnpm install
```

### 2. Geliştirme Sunucusunu Başlatın

```bash
npm run dev
# veya
yarn dev
# veya
pnpm dev
```

Tarayıcınızda [http://localhost:3000](http://localhost:3000) adresini açın.

## 📦 Vercel'e Deploy

### Yöntem 1: Vercel CLI

```bash
# Vercel CLI'yi yükleyin
npm i -g vercel

# Deploy edin
vercel
```

### Yöntem 2: GitHub ile Otomatik Deploy

1. Projeyi GitHub'a pushlayın:
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/KULLANICI_ADINIZ/REPO_ADINIZ.git
git push -u origin main
```

2. [Vercel Dashboard](https://vercel.com/dashboard)'a gidin
3. "Import Project" butonuna tıklayın
4. GitHub reponuzu seçin
5. Deploy butonuna tıklayın

Vercel otomatik olarak:
- Next.js projesini algılayacak
- Build ayarlarını yapacak
- Production URL'i oluşturacak
- Her git push'ta otomatik deploy edecek

## 🔒 Güvenlik Uyarıları

⚠️ **ÖNEMLİ GÜVENLİK NOTU**:

- Bu uygulama **eğitim amaçlıdır**
- Tüm işlemler client-side'da gerçekleşir (tarayıcıda)
- Mnemonic ve private key'leriniz **asla** sunucuya gönderilmez
- Ancak tarayıcı uzantıları ve kötü amaçlı yazılımlar bu bilgilere erişebilir
- Büyük miktarda kripto para için **hardware wallet** kullanın
- Mnemonic kelimelerinizi **güvenli bir yerde** saklayın
- Private key'lerinizi **asla kimseyle paylaşmayın**

## 📱 Kullanım

### 1️⃣ Cüzdan Oluşturma

**Yeni Cüzdan:**
1. "Rastgele Cüzdan Oluştur" butonuna tıklayın
2. Mnemonic kelimelerinizi **güvenli bir yere kaydedin**
3. Alt cüzdanlar otomatik olarak görüntülenir

**Mevcut Cüzdan:**
1. 12 kelimelik mnemonic'i girin
2. "Cüzdanı İçe Aktar" butonuna tıklayın
3. Tüm alt cüzdanlar yüklenir

### 2️⃣ Bakiye Görüntüleme

- Ana cüzdan bakiyesi üstte görünür
- Alt cüzdanlar tabloda listelenir
- Her cüzdan için TRX ve USDT bakiyesi gösterilir
- Sayfalama ile 10'ar cüzdan görüntülenir

### 3️⃣ Transfer İşlemleri

**Tekli Transfer:**
1. Cüzdan satırındaki uçak ikonuna tıklayın
2. TRX veya USDT seçin
3. Alıcı adresini ve miktarı girin
4. "Transfer Et" butonuna tıklayın

**Toplu Transfer (Toplama):**
1. "Toplu Transfer" butonuna tıklayın
2. Cüzdanları checkbox ile seçin
3. Toplama adresini girin
4. Minimum bakiye belirleyin
5. Transfer edin

**Toplu Bölme (Dağıtım):**
1. "Toplu Bölme" butonuna tıklayın
2. Kaynak cüzdan seçin
3. Hedef cüzdanları seçin
4. Eşit bölme veya özel miktar seçin
5. Dağıt butonuna tıklayın

### 4️⃣ Private Key Erişimi

- Her cüzdanın private key'i path altında görünür
- Yanındaki kopyala butonuyla kopyalayın
- Private key ile cüzdanı başka uygulamalarda kullanabilirsiniz

## 🏗️ Proje Yapısı

```
tron-wallet-manager/
├── app/
│   ├── globals.css          # Global stiller
│   ├── layout.tsx           # Root layout
│   └── page.tsx             # Ana sayfa
├── utils/
│   └── tronWallet.ts        # Cüzdan işlemleri
├── public/                  # Statik dosyalar
├── package.json
├── tsconfig.json
├── tailwind.config.js
└── next.config.js
```

## 🤝 Katkıda Bulunma

1. Fork edin
2. Feature branch oluşturun (`git checkout -b feature/amazing-feature`)
3. Commit edin (`git commit -m 'Add some amazing feature'`)
4. Push edin (`git push origin feature/amazing-feature`)
5. Pull Request açın

## 📄 Lisans

Bu proje eğitim amaçlıdır ve MIT lisansı altındadır.

## 🔗 Faydalı Linkler

- [TRON Documentation](https://developers.tron.network/)
- [TronWeb GitHub](https://github.com/tronprotocol/tronweb)
- [BIP39 Specification](https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki)
- [BIP44 Specification](https://github.com/bitcoin/bips/blob/master/bip-0044.mediawiki)
- [Next.js Documentation](https://nextjs.org/docs)

## 💬 Destek

Sorularınız veya önerileriniz için issue açabilirsiniz.

---

⭐ Beğendiyseniz yıldız vermeyi unutmayın!

