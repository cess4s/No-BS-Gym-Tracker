# GymTracker (Offline Android Antrenman Takip Uygulaması)

GymLog tarzı koyu temalı, tamamen internetsiz (SQLite) çalışan kişisel antrenman takip uygulaması.

## Özellikler
- **Egzersiz Kütüphanesi:** Kas grubuna göre filtreleme, yeni egzersiz ekleme, düzenleme ve silme.
- **Sıralı Workout Şablonları:** Egzersiz sırasını yukarı/aşağı belirleme, egzersiz başına varsayılan set sayısı (varsayılan **3 set**, isteğe göre ayarlanabilir).
- **Canlı veya Geçmiş Tarihli Giriş:** Bugün için canlı modda veya takvimden seçtiğin herhangi bir geçmiş tarih için antrenman girişi.
- **Set Bazlı Ağırlık, Tekrar & 4 Seviyeli RIR:**
  - `Kolay` (4+ RIR)
  - `Orta` (2-3 RIR)
  - `Zor` (1 RIR)
  - `Tükeniş` (0 RIR)
- **Dinlenme Sayacı (Canlı Mod):** Set tamamlandığında otomatik **2:00** başlar; **+30sn / -30sn / 2:00 / Atla** kontrolleri ve arka plan bildirimi/titreşimi.
- **İstatistikler:** Egzersiz bazlı Maksimum Ağırlık, Tahmini 1RM (Epley) ve Hacim grafiği, PR kartları ve RIR dağılımı.
- **JSON Yedekleme (İçe / Dışa Aktar):** Tüm verilerini tek dokunuşla JSON olarak dışa aktar veya başka cihazdan geri yükle.

---

## Bilgisayarda Çalıştırma (Geliştirme)

1. Bağımlılıkları yükle (kurulu değilse):
   ```bash
   npm install
   ```
2. Geliştirme sunucusunu başlat:
   ```bash
   npx expo start
   ```
   > **Not:** Eğer Play Store'daki güncel **Expo Go** uygulaması SDK 52'den daha yeni bir sürüm isterse, doğrudan aşağıdaki adımla **APK** üretip telefonuna kurabilirsin (APK herhangi bir Expo Go sürümüne bağlı değildir).

---

## Telefon İçin `.apk` Nasıl Üretilir? (Android Studio Gerekmez)

Expo'nun ücretsiz bulut derleme servisi **EAS Build** ile:

1. [expo.dev](https://expo.dev) üzerinden ücretsiz bir hesap aç.
2. Terminalde EAS CLI'ı kur veya `npx` ile çalıştır:
   ```bash
   npm install -g eas-cli
   eas login
   ```
3. İlk kez derleme yaparken projeyi hesabına bağla:
   ```bash
   eas build:configure
   ```
4. APK dosyasını bulutta üret:
   ```bash
   eas build -p android --profile preview
   ```
5. Derleme bitince terminalde ve `expo.dev` panelinde bir **indirme linki / QR kod** çıkacak. Linkten `.apk` dosyasını telefonuna indirip kurabilirsin.
