# AniStream

AniStream is a browser-only application built with HTML, CSS, and JavaScript.

## Menjalankan aplikasi

Buka `index.html` langsung di browser. Jika browser membatasi penyimpanan untuk file lokal, jalankan folder ini menggunakan ekstensi server statis di editor. Tidak perlu Node.js, database, atau konfigurasi server.

## Publikasi GitHub Pages

Terbitkan `index.html`, `apps.js`, `style.css`, dan seluruh folder `assets` bersama-sama. Folder `assets` harus berada sejajar dengan `index.html` pada sumber publikasi Pages. Jika Pages menerbitkan folder `docs`, salin semua file tersebut beserta `assets` ke dalam `docs`.

Pastikan aset berikut ikut diunggah dengan nama dan kapitalisasi yang sama:

- `assets/anistream-icon.png` dan `assets/anistream-logo.png`
- `assets/yourname.jpg`
- `assets/tenki-no-ko.png`
- `assets/koe-no-katachi.png`

Banner koleksi saat ini menggunakan gambar poster yang sama, jadi tidak memerlukan file banner terpisah.

## Data dan batasan

- Katalog bawaan berisi Kimi no Nawa, Tenki no Ko, dan Koe no Katachi; admin dapat menambah atau menghapus anime melalui dashboard.
- Poster Tenki no Ko dan Koe no Katachi menggunakan gambar lokal di folder `assets`.
- Katalog bawaan menampilkan trailer resmi YouTube; pemutaran trailer memerlukan koneksi internet.
- Katalog, profil lokal, bookmark, riwayat tontonan, komentar, laporan, dan keluhan tersimpan di `localStorage` browser.
- Data hanya tersedia pada browser dan perangkat tempat data dibuat. Hapus data situs/browser akan menghapus data aplikasi.
- Saat pertama kali memilih **Mode Admin Lokal**, buat password minimal 10 karakter dan konfirmasikan. Login admin berikutnya memerlukan password tersebut; sesi admin tidak dipulihkan setelah halaman dimuat ulang. Password disimpan sebagai hash lokal, tetapi mode admin tetap bukan autentikasi aman karena aplikasi dan datanya berada di browser.
- Poster unggahan disimpan sebagai data lokal di browser; gunakan gambar kecil (maksimal 1 MB) agar tidak memenuhi kuota penyimpanan.
- Episode menggunakan tautan video atau embed. File video tidak diunggah atau disimpan oleh aplikasi.
- Sumber video dan tautan poster dari luar tetap memerlukan koneksi internet.
