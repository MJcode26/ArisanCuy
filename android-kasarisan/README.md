# KasArisan Android (Kotlin + Jetpack Compose)

Project Android Studio native dengan model data, aturan **Mulang-Naro**, dan seluruh fitur yang sama dengan aplikasi web **KasArisan**:

- **Pencatatan Bulanan**: Tuan Rumah otomatis tidak masuk daftar setoran; Kas Anggota, Kas Tuan Rumah, dan Biaya Admin Tuan Rumah dipotong langsung dari dana setoran terkumpul.
- **Anggota CRUD**: Tambah, edit, aktif/nonaktifkan, atur urutan giliran, dan hapus anggota beserta nomor WhatsApp.
- **Matriks Mulang-Naro**: Perhitungan otomatis hutang-piutang antar anggota (`Mulang wajib bayar sesuai Naro`).
- **Pengingat WhatsApp**: Kirim tagihan personal ke setiap anggota penyetor, ringkasan penerimaan Tuan Rumah, dan broadcast grup.
- **Surat Undangan Resmi**: Edit tuan rumah, hari, tanggal, pukul, tempat, dan acara dengan penomoran surat otomatis serta ekspor JPG/PDF.
- **Rekap PDF & JPG + Daftar Periode**: List periode (pilih, tambah, edit, hapus), render gambar JPG & dokumen PDF secara native (`Canvas` + `PdfDocument`), dan bagikan langsung file JPG ke WhatsApp Tuan Rumah via `FileProvider`.
- **Google Sheets API**: Sinkronisasi laporan periode ke Google Sheets menggunakan REST API v4.

## Cara Membuka & Build APK di Android Studio
1. Buka folder `android-kasarisan/` di **Android Studio (Ladybug / terbaru)** dengan JDK 17.
2. Tunggu Gradle Sync selesai.
3. Hubungkan HP Android (USB Debugging) atau jalankan Emulator, lalu klik **Run** (`Shift + F10`) atau **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
