# IT Asset Tracker (mode lokal)

Aplikasi **offline** untuk inventaris aset IT. Data tidak dikirim ke internet. HP boleh membuka selama **satu WiFi** dengan PC (IP 192.168… / 10…). Internet publik ditolak.

QR/barcode **hanya berisi `asset_id`**. Data lengkap tersimpan di PC (`data/assets.json`).

## Cara menjalankan

1. Double-click `start-local.bat` di **PC**
2. PC: http://127.0.0.1:8787
3. HP: buka alamat **HP** yang tercetak di jendela server, contoh `http://192.168.1.10:8787`

HP dan PC harus WiFi yang sama. Jika HP tidak terhubung, izinkan Node.js di Windows Firewall.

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
