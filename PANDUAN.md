# 📦 Paket Sistem Pendaftaran Kursus — White Label
### AkademiPro | Powered by Google Sheets + Apps Script

---

## Isi Paket

| File | Fungsi |
|------|--------|
| `index.html` | Halaman publik: landing page + form pendaftaran siswa |
| `admin.html` | Dashboard admin: verifikasi pembayaran, kelola pendaftar |
| `belajar.html` | Portal materi: siswa login dan akses kursus |
| `Code.gs` | Backend Google Apps Script (server-side logic + email) |

---

## Cara Setup (15–30 Menit)

### Langkah 1 — Siapkan Google Sheets

1. Buka [Google Sheets](https://sheets.google.com) → buat spreadsheet baru
2. Beri nama, contoh: **"Sistem Kursus AkademiPro"**
3. Catat **Spreadsheet ID** dari URL:
   ```
   https://docs.google.com/spreadsheets/d/[INI_ID_NYA]/edit
   ```

---

### Langkah 2 — Setup Google Apps Script

1. Di Spreadsheet, klik **Extensions → Apps Script**
2. Hapus kode default, tempel seluruh isi `Code.gs`
3. Ganti nilai konfigurasi di bagian atas:
   ```javascript
   const SPREADSHEET_ID = 'ID_SPREADSHEET_KAMU';
   const ADMIN_EMAIL    = 'emailkamu@gmail.com';
   const BRAND_NAME     = 'NamaBrandKlien';
   const PORTAL_URL     = 'https://domain-klien.com/belajar.html';
   ```
4. Klik **Run → setupSpreadsheet** (sekali saja) → izinkan akses
5. Cek Spreadsheet — 4 tab (Pendaftar, Kursus, Materi, Akses) sudah terbuat otomatis

---

### Langkah 3 — Deploy sebagai Web App

1. Klik **Deploy → New Deployment**
2. Pilih type: **Web App**
3. Isi pengaturan:
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Klik **Deploy** → **Authorize** → salin **URL Deployment**

---

### Langkah 4 — Konfigurasi File HTML

Buka ketiga file HTML, cari bagian `const CONFIG = {...}` dan isi:

**index.html & admin.html & belajar.html:**
```javascript
const CONFIG = {
  brandName  : "NamaBrandKlien",
  scriptUrl  : "https://script.google.com/macros/s/SCRIPT_ID_KAMU/exec",
  // ... lainnya
};
```

---

### Langkah 5 — Isi Data Kursus

Buka tab **Kursus** di Google Sheets, isi sesuai format:

| ID | Emoji | Theme | Kategori | Judul | Deskripsi | Jumlah Modul | Lama Akses | Harga | Harga Asli |
|----|-------|-------|----------|-------|-----------|--------------|------------|-------|------------|
| C001 | 🎨 | t1 | Design | UI/UX Bootcamp | Deskripsi... | 10 modul | 3 bulan | 299000 | 499000 |

**Pilihan theme:** t1 (hijau), t2 (kuning), t3 (biru), t4 (pink)

---

### Langkah 6 — Isi Materi Kursus

Buka tab **Materi** di Google Sheets:

| Kursus ID | Modul No | Judul | Section | Durasi | URL Video | URL PDF | Teks | Terkunci |
|-----------|----------|-------|---------|--------|-----------|---------|------|----------|
| C001 | 1 | Pengantar | Dasar | 24 min | youtube.com/embed/... | drive.google.com/... | Teks HTML... | FALSE |
| C001 | 2 | Design Thinking | Dasar | 31 min | youtube.com/embed/... | | | FALSE |

**Tip URL Video YouTube:**
```
URL biasa : https://www.youtube.com/watch?v=VIDEO_ID
URL embed : https://www.youtube.com/embed/VIDEO_ID
```

---

### Langkah 7 — Ganti Rekening Bank

Di `index.html`, cari `bankAccounts` dan isi rekening klien:
```javascript
bankAccounts: [
  { bank: "BCA", rekening: "1234 5678 90", atas: "PT Nama Klien" },
  { bank: "Mandiri", rekening: "9876 5432 10", atas: "PT Nama Klien" }
]
```

---

### Langkah 8 — Ganti Password Admin

Di `admin.html`, cari `CONFIG`:
```javascript
adminUsername: "admin",
adminPassword: "GANTI_DENGAN_PASSWORD_KUAT",
```

---

### Langkah 9 — Upload ke Hosting

Upload ketiga file HTML ke hosting klien:
- **cPanel**: File Manager → public_html → upload
- **Netlify/Vercel**: Drag & drop folder
- **GitHub Pages**: Push ke repo

---

## Alur Kerja Sistem

```
Siswa daftar → Isi form → Upload bukti transfer
     ↓
Data masuk ke Google Sheets (tab Pendaftar)
     ↓
Admin dapat notifikasi email
     ↓
Admin buka admin.html → Tinjau bukti → Klik "Verifikasi"
     ↓
Apps Script otomatis:
  ✓ Update status di Sheets
  ✓ Generate token akses unik
  ✓ Tambah ke tab Akses
  ✓ Kirim email ke siswa (berisi token + link portal)
     ↓
Siswa login ke belajar.html dengan email + token
     ↓
Siswa akses materi (video, PDF, teks)
     ↓
Progress tersimpan di Google Sheets
```

---

## Kustomisasi Brand (White Label)

### Ganti Warna Brand
Di setiap file HTML, cari `:root { --brand-primary: ... }` dan ganti:
```css
--brand-primary: #1a6b4a;   /* Warna utama */
--brand-secondary: #2d9668; /* Warna sekunder */
--brand-accent: #f0a500;    /* Warna aksen/highlight */
```

### Ganti Font
Ganti link Google Fonts di `<head>`:
```html
<link href="https://fonts.googleapis.com/css2?family=FONT_PILIHAN&display=swap" rel="stylesheet">
```

### Ganti Nama Brand
Cari `AkademiPro` di semua file dan ganti dengan nama klien.

---

## Fitur yang Sudah Ada

- ✅ Landing page + grid kursus dinamis dari Sheets
- ✅ Form multi-step (4 tahap)
- ✅ Kode unik pembayaran otomatis
- ✅ Upload bukti transfer (simpan ke Google Drive)
- ✅ Notifikasi email otomatis (pendaftar + admin)
- ✅ Dashboard admin dengan filter & search
- ✅ Verifikasi pembayaran 1 klik → kirim email akses
- ✅ Export data ke CSV
- ✅ Login siswa dengan token unik
- ✅ Portal materi: video, PDF, teks
- ✅ Progress tracking per modul
- ✅ Sistem kunci modul (unlock bertahap)
- ✅ Fully white-label (ubah brand, warna, font)

---

## Pertanyaan Umum

**Q: Apakah bisa dipakai untuk banyak klien?**
A: Ya! Cukup duplikat file + buat Spreadsheet baru untuk setiap klien.

**Q: Apakah ada batasan jumlah siswa?**
A: Google Apps Script gratis untuk penggunaan normal (ratusan siswa). Untuk ribuan siswa aktif, pertimbangkan upgrade Google Workspace.

**Q: Bagaimana jika siswa lupa token?**
A: Admin bisa cek di tab Akses di Spreadsheet, atau buat fungsi "kirim ulang token" di admin.html.

**Q: Bisakah integrasi dengan payment gateway?**
A: Bisa dikembangkan lebih lanjut (Midtrans, Xendit, dll). Untuk saat ini sistem menggunakan konfirmasi manual.

---

*Sistem ini dibuat untuk dijual kembali. Sesuaikan harga jual berdasarkan kebutuhan setup dan kustomisasi klien.*
