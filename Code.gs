/**
 * ============================================================
 * SISTEM PENDAFTARAN KURSUS — Google Apps Script Backend
 * ============================================================
 * CARA DEPLOY:
 * 1. Buka Google Apps Script (script.google.com)
 * 2. Tempel seluruh kode ini
 * 3. Ganti SPREADSHEET_ID dengan ID Google Sheets kamu
 * 4. Klik Deploy > New Deployment > Web App
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 5. Salin URL deployment → tempel ke CONFIG.scriptUrl di HTML
 * ============================================================
 */

// ============================================================
// KONFIGURASI — WAJIB DIISI
// ============================================================
const SPREADSHEET_ID = 'YOUR_GOOGLE_SHEET_ID_HERE'; // Ganti ini!
const ADMIN_EMAIL    = 'admin@emailkamu.com';         // Email admin penerima notifikasi
const BRAND_NAME     = 'AkademiPro';                  // Nama brand/klien
const PORTAL_URL     = 'https://your-domain.com/belajar.html'; // URL portal belajar

// ============================================================
// NAMA SHEET (tab) — sesuaikan jika perlu
// ============================================================
const SHEETS = {
  PENDAFTAR : 'Pendaftar',
  KURSUS    : 'Kursus',
  MATERI    : 'Materi',
  AKSES     : 'Akses'
};

// ============================================================
// ENTRY POINT: GET
// ============================================================
function doGet(e) {
  const action = e.parameter.action || '';
  
  try {
    if (action === 'getCourses') return jsonResponse(getCourses());
    if (action === 'getAll')     return jsonResponse(getAllData());
    if (action === 'checkAccess') {
      const email = e.parameter.email || '';
      const token = e.parameter.token || '';
      return jsonResponse(checkAccess(email, token));
    }
  } catch(err) {
    return jsonResponse({ error: err.message });
  }

  return jsonResponse({ status: 'ok', brand: BRAND_NAME });
}

// ============================================================
// ENTRY POINT: POST
// ============================================================
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents);
    const action = data.action || '';

    if (action === 'register')       return jsonResponse(handleRegister(data));
    if (action === 'updateStatus')   return jsonResponse(handleUpdateStatus(data));
    if (action === 'updateProgress') return jsonResponse(handleUpdateProgress(data));

  } catch(err) {
    return jsonResponse({ error: err.message });
  }

  return jsonResponse({ error: 'Unknown action' });
}

// ============================================================
// HANDLER: REGISTRASI PENDAFTAR
// ============================================================
function handleRegister(data) {
  const ss    = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEETS.PENDAFTAR);

  // Pastikan header ada
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      'ID Pendaftaran','Timestamp','Nama','Email','WhatsApp','Kota',
      'Kursus ID','Kursus Nama','Pekerjaan','Sumber','Tujuan',
      'Total Bayar','Catatan Pembayaran','Status','Token Akses',
      'Tanggal Verifikasi','File Bukti'
    ]);
  }

  const token = generateToken();
  const id    = data.nomorPendaftaran || 'REG-' + Date.now();
  const row   = [
    id,
    data.timestamp || new Date().toLocaleString('id-ID'),
    data.nama, data.email, data.wa, data.kota,
    data.kursus, data.kursus, // id dan nama kursus (bisa dipisah)
    data.pekerjaan || '', data.sumber || '', data.tujuan || '',
    data.totalBayar || '', data.catatan || '',
    'pending',   // Status awal
    token,       // Token akses (aktif setelah verified)
    '',          // Tanggal verifikasi
    ''           // Link file bukti
  ];

  sheet.appendRow(row);

  // Simpan bukti transfer ke Drive jika ada (base64)
  if (data.buktiBase64 && data.buktiNama) {
    try {
      const folder   = getOrCreateFolder('Bukti Transfer - ' + BRAND_NAME);
      const blob     = Utilities.newBlob(
        Utilities.base64Decode(data.buktiBase64.split(',')[1]),
        'image/jpeg',
        id + '_' + data.buktiNama
      );
      const file = folder.createFile(blob);
      const lastRow = sheet.getLastRow();
      sheet.getRange(lastRow, 17).setValue(file.getUrl()); // Kolom 17: File Bukti
    } catch(err) {
      Logger.log('Error saving file: ' + err.message);
    }
  }

  // Kirim email konfirmasi ke pendaftar
  sendEmailToPendaftar(data.email, data.nama, data.kursus, id, data.totalBayar);

  // Kirim notifikasi ke admin
  sendEmailToAdmin(data);

  return { success: true, id: id, message: 'Pendaftaran berhasil disimpan' };
}

// ============================================================
// HANDLER: UPDATE STATUS (VERIFIKASI / TOLAK)
// ============================================================
function handleUpdateStatus(data) {
  const ss    = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEETS.PENDAFTAR);
  const rows  = sheet.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0] === data.id) {
      sheet.getRange(i + 1, 14).setValue(data.status);         // Status
      sheet.getRange(i + 1, 16).setValue(new Date().toLocaleString('id-ID')); // Tgl verifikasi

      if (data.status === 'verified') {
        const token = rows[i][14]; // Token akses
        // Tambahkan ke sheet Akses
        addToAccessSheet(data.email, data.nama, data.kursus || rows[i][7], token);
        // Kirim email akses ke siswa
        sendEmailAkses(data.email, data.nama, data.kursus || rows[i][7], token);
      } else if (data.status === 'rejected') {
        sendEmailDitolak(data.email, data.nama, data.kursus || rows[i][7]);
      }

      return { success: true, status: data.status };
    }
  }

  return { error: 'Data tidak ditemukan' };
}

// ============================================================
// HANDLER: UPDATE PROGRESS BELAJAR
// ============================================================
function handleUpdateProgress(data) {
  const ss    = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEETS.AKSES);
  const rows  = sheet.getDataRange().getValues();

  for (let i = 1; i < rows.length; i++) {
    if (rows[i][0].toLowerCase() === data.email.toLowerCase()) {
      let progressArr = [];
      try { progressArr = JSON.parse(rows[i][5] || '[]'); } catch(e) { progressArr = []; }
      if (!progressArr.includes(data.moduleId)) progressArr.push(data.moduleId);
      sheet.getRange(i + 1, 6).setValue(JSON.stringify(progressArr));
      return { success: true };
    }
  }

  return { error: 'User tidak ditemukan' };
}

// ============================================================
// GET: DATA KURSUS DARI SHEET
// ============================================================
function getCourses() {
  const ss    = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEETS.KURSUS);
  if (!sheet) return { courses: [] };

  const rows = sheet.getDataRange().getValues();
  const courses = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0]) continue;
    courses.push({
      id      : r[0],
      emoji   : r[1] || '📚',
      theme   : r[2] || 't1',
      category: r[3] || 'Kursus',
      title   : r[4],
      desc    : r[5] || '',
      modul   : r[6] || '10 modul',
      akses   : r[7] || '3 bulan',
      harga   : parseInt(r[8]) || 0,
      hargaOri: parseInt(r[9]) || 0
    });
  }
  return { courses };
}

// ============================================================
// GET: SEMUA DATA PENDAFTAR (untuk admin)
// ============================================================
function getAllData() {
  const ss    = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEETS.PENDAFTAR);
  if (!sheet) return { pendaftar: [] };

  const rows = sheet.getDataRange().getValues();
  const pendaftar = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0]) continue;
    pendaftar.push({
      id     : r[0],  tanggal: r[1],
      nama   : r[2],  email  : r[3],
      wa     : r[4],  kota   : r[5],
      kursus : r[7],  tujuan : r[10],
      nominal: r[11], status : r[13],
      sumber : r[9]
    });
  }
  return { pendaftar };
}

// ============================================================
// GET: CEK AKSES SISWA (login portal)
// ============================================================
function checkAccess(email, token) {
  const ss    = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEETS.AKSES);
  if (!sheet) return { valid: false };

  const rows = sheet.getDataRange().getValues();
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r[0].toLowerCase() === email.toLowerCase() && r[3] === token.toUpperCase()) {
      // Cek apakah akses masih berlaku
      const expDate = new Date(r[4]);
      if (expDate < new Date()) return { valid: false, reason: 'expired' };

      let progressArr = [];
      try { progressArr = JSON.parse(r[5] || '[]'); } catch(e) {}

      return {
        valid: true,
        user : {
          nama    : r[1],
          email   : r[0],
          kursus  : r[2],
          expDate : expDate.toLocaleDateString('id-ID', { day:'numeric', month:'long', year:'numeric' }),
          progress: progressArr
        }
      };
    }
  }

  return { valid: false };
}

// ============================================================
// HELPER: TAMBAH KE SHEET AKSES
// ============================================================
function addToAccessSheet(email, nama, kursus, token) {
  const ss    = SpreadsheetApp.openById(SPREADSHEET_ID);
  const sheet = ss.getSheetByName(SHEETS.AKSES);

  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Email','Nama','Kursus','Token','Tanggal Kadaluarsa','Progress Modul','Tanggal Dibuat']);
  }

  // Akses 3 bulan default (bisa dikustomisasi per kursus)
  const expDate = new Date();
  expDate.setMonth(expDate.getMonth() + 3);

  sheet.appendRow([
    email, nama, kursus, token,
    expDate.toLocaleDateString('id-ID'),
    '[]', // Progress kosong
    new Date().toLocaleString('id-ID')
  ]);
}

// ============================================================
// EMAIL TEMPLATES
// ============================================================

function sendEmailToPendaftar(email, nama, kursus, id, totalBayar) {
  const subject = `✅ Pendaftaran ${BRAND_NAME} Diterima — ${id}`;
  const body = `
Halo ${nama},

Terima kasih telah mendaftar di ${BRAND_NAME}! 🎉

Detail pendaftaranmu:
• Nomor Pendaftaran : ${id}
• Kursus            : ${kursus}
• Total Bayar       : ${totalBayar}
• Status            : Menunggu Verifikasi

Tim kami akan memverifikasi pembayaranmu dalam 1×24 jam kerja.
Setelah diverifikasi, kamu akan mendapat email berisi link dan token untuk mengakses materi kursus.

Pertanyaan? Balas email ini atau hubungi WhatsApp kami.

Salam,
Tim ${BRAND_NAME}
  `;
  GmailApp.sendEmail(email, subject, body);
}

function sendEmailToAdmin(data) {
  const subject = `🔔 Pendaftar Baru: ${data.nama} — ${data.kursus}`;
  const body = `
Ada pendaftar baru yang perlu diverifikasi!

Nama     : ${data.nama}
Email    : ${data.email}
WhatsApp : ${data.wa}
Kursus   : ${data.kursus}
Bayar    : ${data.totalBayar}
No. Daftar: ${data.nomorPendaftaran}

Buka dashboard admin untuk verifikasi pembayaran.
  `;
  GmailApp.sendEmail(ADMIN_EMAIL, subject, body);
}

function sendEmailAkses(email, nama, kursus, token) {
  const subject = `🎓 Akses Kursus ${kursus} Sudah Aktif!`;
  const body = `
Halo ${nama},

Pembayaranmu sudah diverifikasi! Selamat bergabung di ${BRAND_NAME} 🎉

Gunakan kredensial berikut untuk masuk ke portal belajar:

  Email  : ${email}
  Token  : ${token}
  Portal : ${PORTAL_URL}

Jaga kerahasiaan token ini — jangan dibagikan ke siapapun.

Selamat belajar! Kami siap mendukungmu.

Salam,
Tim ${BRAND_NAME}
  `;
  GmailApp.sendEmail(email, subject, body);
}

function sendEmailDitolak(email, nama, kursus) {
  const subject = `ℹ️ Update Pendaftaran ${kursus} — ${BRAND_NAME}`;
  const body = `
Halo ${nama},

Kami sudah meninjau bukti pembayaranmu, namun ada kendala yang perlu diselesaikan.

Kemungkinan penyebab:
• Nominal transfer tidak sesuai (termasuk kode unik)
• Bukti transfer tidak terbaca dengan jelas
• Transfer ke rekening yang salah

Silakan hubungi kami via:
• Balas email ini, atau
• WhatsApp: (nomor WA admin)

Kami siap membantu menyelesaikan masalah ini.

Salam,
Tim ${BRAND_NAME}
  `;
  GmailApp.sendEmail(email, subject, body);
}

// ============================================================
// UTILS
// ============================================================

function generateToken() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let token = '';
  for (let i = 0; i < 12; i++) {
    if (i > 0 && i % 4 === 0) token += '-';
    token += chars[Math.floor(Math.random() * chars.length)];
  }
  return token; // contoh: ABCD-EFGH-IJKL
}

function getOrCreateFolder(name) {
  const folders = DriveApp.getFoldersByName(name);
  return folders.hasNext() ? folders.next() : DriveApp.createFolder(name);
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// ============================================================
// SETUP AWAL — Jalankan sekali untuk buat struktur Sheets
// ============================================================
function setupSpreadsheet() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);

  // Sheet Pendaftar
  let sh = ss.getSheetByName(SHEETS.PENDAFTAR) || ss.insertSheet(SHEETS.PENDAFTAR);
  if (sh.getLastRow() === 0) {
    sh.appendRow(['ID','Timestamp','Nama','Email','WhatsApp','Kota','Kursus ID','Kursus Nama','Pekerjaan','Sumber','Tujuan','Total Bayar','Catatan','Status','Token','Tgl Verifikasi','File Bukti']);
    sh.getRange(1,1,1,17).setFontWeight('bold').setBackground('#1a6b4a').setFontColor('#ffffff');
  }

  // Sheet Kursus
  sh = ss.getSheetByName(SHEETS.KURSUS) || ss.insertSheet(SHEETS.KURSUS);
  if (sh.getLastRow() === 0) {
    sh.appendRow(['ID','Emoji','Theme','Kategori','Judul','Deskripsi','Jumlah Modul','Lama Akses','Harga (Rp)','Harga Asli (Rp)']);
    sh.getRange(1,1,1,10).setFontWeight('bold').setBackground('#1a6b4a').setFontColor('#ffffff');
    // Data contoh
    sh.appendRow(['C001','🎨','t1','Design','UI/UX Design Bootcamp','Kuasai Figma dari nol hingga mahir','10 modul','3 bulan',299000,499000]);
    sh.appendRow(['C002','📣','t2','Marketing','Digital Marketing Pro','SEO, Ads, dan strategi konten','8 modul','3 bulan',249000,399000]);
    sh.appendRow(['C003','📊','t3','Data','Data Analytics dengan Python','Analisis data dan visualisasi','12 modul','6 bulan',399000,699000]);
  }

  // Sheet Materi
  sh = ss.getSheetByName(SHEETS.MATERI) || ss.insertSheet(SHEETS.MATERI);
  if (sh.getLastRow() === 0) {
    sh.appendRow(['Kursus ID','Modul No','Judul Modul','Section','Durasi','URL Video (YouTube Embed)','URL PDF','Teks Konten','Terkunci']);
    sh.getRange(1,1,1,9).setFontWeight('bold').setBackground('#1a6b4a').setFontColor('#ffffff');
    // Contoh data materi
    sh.appendRow(['C001',1,'Pengantar UI/UX Design','Dasar-Dasar','24 min','https://www.youtube.com/embed/VIDEO_ID_1','https://drive.google.com/file/PDF_ID_1','Teks modul 1...','FALSE']);
    sh.appendRow(['C001',2,'Design Thinking','Dasar-Dasar','31 min','https://www.youtube.com/embed/VIDEO_ID_2','','','FALSE']);
  }

  // Sheet Akses
  sh = ss.getSheetByName(SHEETS.AKSES) || ss.insertSheet(SHEETS.AKSES);
  if (sh.getLastRow() === 0) {
    sh.appendRow(['Email','Nama','Kursus','Token','Tanggal Kadaluarsa','Progress Modul','Tanggal Dibuat']);
    sh.getRange(1,1,1,7).setFontWeight('bold').setBackground('#1a6b4a').setFontColor('#ffffff');
  }

  SpreadsheetApp.flush();
  Logger.log('Setup selesai! Spreadsheet ID: ' + SPREADSHEET_ID);
  return 'Setup berhasil!';
}
