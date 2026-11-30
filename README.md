# IT Asset Tracker (mode lokal)

Aplikasi **offline** untuk inventaris aset IT. Data tidak dikirim ke internet: tidak ada CDN, tidak ada API cloud, server hanya mendengarkan `127.0.0.1`.

QR/barcode **hanya berisi `asset_id`** (contoh `52G-IT-LPT-001`). Nama user, lokasi, dan spesifikasi tetap di komputer ini.

## Keamanan data

- Jalankan hanya di PC kantor yang menyimpan data.
- Server terikat `127.0.0.1` — HP/komputer lain di jaringan **tidak** bisa membuka aplikasi.
- Browser memblokir akses jika dibuka selain localhost.
- Data tersimpan di `localStorage` browser pada PC ini. Cadangkan lewat **Export CSV**.

## Cara menjalankan

Jangan klik `index.html` langsung. Gunakan:

1. Double-click `start-local.bat`, atau  
2. `node server.mjs`

Lalu buka **http://127.0.0.1:8787**

Butuh [Node.js](https://nodejs.org). Tidak ada `npm install`.

## Scan tanpa menu Kamera

1. Biarkan aplikasi tetap terbuka (halaman Daftar Aset sudah cukup).
2. Arahkan **scanner barcode USB** (mode keyboard) ke label.
3. Data aset tampil otomatis.

Kolom “Scan barcode USB” di atas halaman juga menerima ketikan ID + Enter.

Menu **Kamera** hanya cadangan jika tidak ada scanner USB.

## Format `asset_id`

`52G-IT-{KATEGORI}-{NOMOR}` — LPT, PC, MON, PRT, NET, PER.

## CSV

Import menerima CSV apa pun (koma, titik koma Excel, tab). Tabel menyesuaikan **semua kolom** di file. Saat import, pilih kolom mana yang jadi ID unik (untuk QR/scan). Baris tanpa ID dilewati.

Export mengikuti kolom yang sedang tampil.
