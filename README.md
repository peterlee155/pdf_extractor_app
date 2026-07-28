# 📄 PDF Extractor Pro+

> **Extract text, page previews, real-time search, export JSON & AI summaries — 100% Client-Side Web & Native Android App.**

![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![TailwindCSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor_Android-119EFF?style=for-the-badge&logo=capacitor&logoColor=white)
![Android](https://img.shields.io/badge/Android_APK-3DDC84?style=for-the-badge&logo=android&logoColor=white)

---

## ✨ Features

- **🚀 Client-Side Extraction**: Fast PDF text extraction with support for documents up to 100MB.
- **🖼️ Page Visual Previews**: Render page thumbnail previews directly in the browser/app.
- **📊 Document Analytics**: Live counters for Total Pages, Character Count, and Word Count.
- **📑 Custom Page Ranges**: Extract specific pages or range ranges (e.g. `all`, `1-5`, `1,3,7`).
- **🔍 Text Search & Highlight**: Live keyword searching with match counter and yellow highlights.
- **📦 Flexible Export Options**: Export extracted data as plain `.txt` or structured `.json` with metadata.
- **🧠 AI Summarization**: AI summarization powered by HuggingFace Transformers (`DistilBART`) with smart fallback highlights.
- **🌙 Dark / Light Mode**: Sleek glassmorphism UI with dark mode support.
- **📱 Native Android APK**: Built natively into an Android App (`PDF_Extractor_Pro.apk`).

---

## 📱 Pre-Built Android APK

You can download and install the pre-compiled Android APK directly from this repository:

👉 **[Download PDF_Extractor_Pro.apk](./PDF_Extractor_Pro.apk)**

---

## 🛠️ Quick Start (Web App)

### 1. Clone Repository
```bash
git clone https://github.com/peterlee155/pdf_extractor_app.git
cd pdf_extractor_app
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Run Locally
```bash
npm run dev
```
Open `http://localhost:3000` (or `3001`) in your browser.

---

## 🤖 Building the Android App

### 1. Build Web Assets & Sync Capacitor
```bash
npm run build
npx cap sync android
```

### 2. Compile APK (Command Line)
```bash
cd android
./gradlew assembleDebug
```
The compiled APK will be located at: `android/app/build/outputs/apk/debug/app-debug.apk`

---

## 🛠️ Built With

- [PDF.js](https://mozilla.github.io/pdf.js/) - Client-side PDF parsing engine
- [Capacitor](https://capacitorjs.com/) - Cross-platform native runtime
- [Transformers.js](https://huggingface.co/docs/transformers.js) - Machine learning in JavaScript
- [Tailwind CSS](https://tailwindcss.com/) - Modern utility-first CSS framework
- [Vite](https://vitejs.dev/) - Next-generation frontend tooling

---

## 📄 License

This project is licensed under the MIT License.
