# LuxiDev Apps Converter

Konversi link website menjadi aplikasi Android **WebView** profesional.

## Fitur
- Form: **Nama App**, **Logo**, **URL website** (+ splash logo & musik opsional)
- APK WebView dengan **minSdk 22 (Android 5.1.1)** hingga **targetSdk 34**
- Splash: logo fade-in + musik MP3, setelah musik selesai otomatis buka website
- UI web tema **cyber security biru** dengan background 3D dinamis
- Tombol **CONVERT APK** → build → **auto download** file `.apk`

## Requirements
- Node.js 18+
- Android SDK (`ANDROID_HOME`) dengan:
  - `platforms;android-34`
  - `build-tools;34.0.0`
- Java 17+ (untuk Gradle)

## Menjalankan
```bash
npm install
export ANDROID_HOME=/path/to/android-sdk
npm start
```
Buka `http://localhost:3080`

## Struktur
- `server/` — API convert & download
- `public/` — frontend
- `assets/` — logo default & musik splash default
- `android-template/` — template project Android WebView

## Catatan
Build APK membutuhkan Android SDK di mesin/host. Set `ANDROID_HOME` sebelum `npm start`.
