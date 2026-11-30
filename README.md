# IT Asset Tracker — QR Label & Web Scanner

Aplikasi web pencatatan aset IT: daftar aset (CSV + localStorage), generator label QR/Barcode, dan scanner kamera. QR/barcode **hanya menyimpan `asset_id`**, sehingga data user/lokasi/spek bisa berubah tanpa mencetak ulang label.

Stack: **HTML, Tailwind CSS (CDN), JavaScript ES modules**. Tidak perlu build step.

## Cara menjalankan

Karena scanner kamera membutuhkan konteks aman (dan modul ES), jalankan lewat server lokal — jangan buka `index.html` langsung sebagai `file://`.

```bash
# Node (npx) — paling mudah di Windows
npx --yes serve .

# atau Python, jika sudah terpasang
py -m http.server 8080
```

Buka alamat yang ditampilkan di terminal, biasanya [http://localhost:3000](http://localhost:3000) atau [http://localhost:8080](http://localhost:8080).

Tidak ada `npm install` wajib. QR, barcode, dan scanner memakai file lokal di folder `vendor/` (tidak tergantung CDN). Tailwind tetap dari CDN untuk styling.

Kamera hanya aktif setelah tombol **Mulai kamera** ditekan dan izin browser diberikan. Buka aplikasi lewat `http://localhost`, bukan `file://`.

## Format `asset_id`

`52G-IT-{KATEGORI}-{NOMOR}`

| Kode | Kategori |
|------|----------|
| LPT | Laptop |
| PC | PC |
| MON | Monitor |
| PRT | Printer |
| NET | Networking |
| PER | Periferal |

Contoh: `52G-IT-LPT-001`

Saat menambah aset baru, ID disarankan otomatis dari kategori.

## Data contoh

Saat pertama kali dibuka, 12 perangkat sample dimuat dan disimpan ke `localStorage` (`it-asset-tracker:v1`). Refresh tidak menghapus perubahan. Import CSV bisa menggabungkan (update by `asset_id`) atau mengganti seluruh data.

Kolom CSV:

`asset_id,category,brand_model,serial_number,specs,assigned_user,department,location,status,backup_status,last_checked,notes`

## Halaman

1. **Daftar Aset** — ringkasan, pencarian, filter, CRUD, import/export CSV.
2. **Label Generator** — pilih aset, QR atau barcode CODE128, cetak/Save as PDF (navigasi disembunyikan).
3. **Scanner** — kamera belakang (jika ada), pilih kamera, fallback ketik `asset_id`, kartu detail + update cepat.

## Pengembangan lanjutan

Logika data ada di `js/store.js`. Untuk Google Sheets / REST API / database, ganti `loadAssets` / `saveAssets` tanpa mengubah UI.
