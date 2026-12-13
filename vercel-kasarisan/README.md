# KasArisan — Versi Vercel + Neon Postgres

Proyek mandiri ini terpisah sepenuhnya dari proyek Firebase sehingga proyek Firebase utama tetap utuh dan tidak berubah.

## Fitur Utama
- **Database PostgreSQL (Neon / Vercel Storage)** melalui Vercel Serverless Functions (`/api/*`)
- **Login Username & Password** dengan pendaftaran anggota dan persetujuan Admin (hash `scrypt` di server + cookie `HttpOnly`)
- **Admin Utama Otomatis**: Akun pertama yang mendaftar bisa langsung mengklaim status Admin Utama satu kali
- **Portal Admin & Anggota**: Ledger, Matriks Mulang-Naro (dengan filter anggota), Pengingat WhatsApp, Surat Undangan PDF/JPG, Manajemen Anggota, dan Admin Akses

## Cara Deploy ke Vercel dengan Database Vercel

1. **Upload folder `vercel-kasarisan` ke GitHub** (sebagai repository baru atau sebagai subfolder di repo Anda).
2. **Import di Vercel**:
   - Buka [vercel.com/new](https://vercel.com/new) dan pilih repository tersebut.
   - Jika memakai subfolder, atur **Root Directory** ke `vercel-kasarisan`.
3. **Hubungkan Database Postgres di Vercel**:
   - Buka tab **Storage** (atau **Marketplace**) pada proyek Vercel Anda → pilih **Neon** (Postgres) → klik **Create / Connect**.
   - Environment variable `DATABASE_URL` akan otomatis ditambahkan ke proyek Vercel.
4. **Tambahkan `SESSION_SECRET`**:
   - Buka **Settings → Environment Variables** di proyek Vercel.
   - Tambahkan `SESSION_SECRET` dengan string acak panjang (minimal 32 karakter).
5. **Deploy**:
   - Klik **Deploy** (atau **Redeploy** setelah environment variable terpasang).
   - Tabel database (`users`, `arisan_state`, `member_ledgers`) akan dibuat otomatis pada permintaan API pertama, atau Anda juga bisa menjalankan isi `schema.sql` langsung melalui Neon SQL Editor.
6. **Buat Akun Admin Utama**:
   - Buka aplikasi yang sudah live → pilih tab **Daftar Akun** → buat akun pertama → klik **Jadikan Akun Ini Admin Utama**.
