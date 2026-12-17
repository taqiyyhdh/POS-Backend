# PoSify — Backend

REST API untuk **PoSify**, aplikasi kasir (POS) berbasis web untuk toko dan UMKM. Dibangun dengan Express, Sequelize, dan MySQL.

Gambaran aplikasi, fitur, dan screenshot ada di repo frontend: [taqiyyhdh/POS-Frontend](https://github.com/taqiyyhdh/POS-Frontend).

## Teknologi

Node.js, Express 5, Sequelize 6, MySQL 8, JSON Web Token (login), bcryptjs (hash password), Multer (upload foto produk), express-rate-limit (batas percobaan login).

## Instalasi

### Prasyarat

- Node.js 20.19+ atau 22.12+
- MySQL 8 (misalnya lewat Laragon atau XAMPP)

### 1. Pasang dependensi

```bash
git clone https://github.com/taqiyyhdh/POS-Backend.git
cd POS-Backend
npm install
```

### 2. Buat file `.env`

Salin [`.env.example`](.env.example) menjadi `.env`, lalu sesuaikan isinya:

```bash
cp .env.example .env
```

| Variabel | Keterangan | Contoh |
|---|---|---|
| `PORT` | Port server backend | `3000` |
| `DB_HOST`, `DB_USER`, `DB_PASSWORD` | Koneksi MySQL | `localhost`, `root`, *(kosong)* |
| `DB_NAME` | Nama database | `db_konter` |
| `JWT_SECRET` | Kunci untuk menandatangani token login. **Wajib** string acak minimal 32 karakter | lihat perintah di bawah |
| `JWT_EXPIRES_IN` | Lama token login berlaku | `1d`, `8h` |
| `CORS_ORIGIN` | Alamat frontend yang boleh memanggil API | `http://localhost:5173` |

Membuat `JWT_SECRET` acak:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Buat database kosong

```sql
CREATE DATABASE db_toko;
```

Tabel tidak perlu dibuat manual. Saat backend dijalankan, Sequelize membuat semua tabel yang belum ada secara otomatis.

### 4. Jalankan server

```bash
npm run dev
```

Server berjalan di `http://localhost:3000`. Membuka alamat itu di browser akan menampilkan `{"message":"API POSify aktif"}`.

### 5. Buat akun admin pertama

```bash
npm run buat-admin
```

Isi nama, username, dan password (minimal 8 karakter). Setelah itu login di aplikasi dengan akun tersebut. User lain (admin atau kasir) ditambahkan lewat menu **Kelola User** di aplikasi.

> Jangan menambah user langsung lewat phpMyAdmin. Password disimpan sebagai hash bcrypt, jadi password teks biasa yang diketik manual tidak akan pernah cocok saat login.

### Data contoh (opsional)

File [`Database-produk-user.md`](Database-produk-user.md) berisi perintah SQL untuk membuat kategori dan produk contoh.

> ⚠️ File itu diawali `DROP DATABASE IF EXISTS db_konter;`, yang **menghapus seluruh isi database** sebelum membuatnya ulang. Jalankan hanya pada database yang masih kosong atau memang boleh dihapus.

## Skrip

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server dengan nodemon (restart otomatis saat kode berubah) |
| `npm start` | Menjalankan server tanpa nodemon |
| `npm run buat-admin` | Membuat akun admin dari terminal |

## Endpoint API

Semua endpoint diawali `/api`. Kecuali login, setiap request wajib membawa token dari hasil login:

```
Authorization: Bearer <token>
```

Role yang dikenal hanya `admin` dan `kasir`.

### Auth

| Metode | Endpoint | Akses | Keterangan |
|---|---|---|---|
| POST | `/api/auth/login` | Publik | Body `{ "username", "password" }`, mengembalikan token. Maksimal 5 percobaan per 15 menit |

### Produk

| Metode | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/products` | Admin, Kasir | Daftar produk dengan pagination (parameter di bawah) |
| GET | `/api/products/:id` | Admin, Kasir | Detail produk |
| POST | `/api/products` | Admin | Tambah produk (`multipart/form-data`) |
| PATCH | `/api/products/:id` | Admin | Ubah produk; field yang tidak dikirim tetap |
| DELETE | `/api/products/:id` | Admin | Hapus produk |

Parameter query `GET /api/products`:

| Parameter | Keterangan |
|---|---|
| `page`, `limit` | Halaman dan jumlah per halaman (`limit` maksimal 50, bawaan 5) |
| `search` | Cari berdasarkan nama produk |
| `category_id` | Produk di kategori ini **beserta semua subkategorinya** |
| `max_stock` | Hanya produk dengan stok ≤ nilai ini (untuk "stok menipis") |
| `sort`, `order` | Kolom pengurutan dan arah (`ASC` / `DESC`, bawaan `id DESC`) |

Field form produk: `product_name`, `purchase_price`, `selling_price`, `stock`, `category_id`, dan `image` (foto JPG, PNG, atau WEBP, maksimal 2 MB).

### Kategori produk

| Metode | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/categories` | Admin, Kasir | Semua kategori dalam bentuk bertingkat (3 tingkat) |
| POST | `/api/categories` | Admin | Tambah kategori (`category_name`, `parent_id` opsional) |
| PUT | `/api/categories/:id` | Admin | Ubah kategori |
| DELETE | `/api/categories/:id` | Admin | Hapus kategori |

### Transaksi

| Metode | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/transactions` | Admin, Kasir | Riwayat transaksi (`page`, `limit`, `search`, `payment_method`) |
| GET | `/api/transactions/:id` | Admin, Kasir | Detail transaksi |
| POST | `/api/transactions` | Admin, Kasir | Checkout: stok divalidasi dan dikurangi otomatis |

### Laporan

| Metode | Endpoint | Akses | Keterangan |
|---|---|---|---|
| GET | `/api/reports/financial` | Admin | Laporan penjualan (`start_date`, `end_date`, `user_id`) |
| GET | `/api/pengeluaran/laporan` | Admin | Laporan uang keluar (`tanggal_mulai`, `tanggal_akhir`) |

### Uang keluar (pengeluaran)

| Metode | Endpoint | Akses |
|---|---|---|
| GET, POST | `/api/pengeluaran` | Admin |
| GET, PUT, DELETE | `/api/pengeluaran/:id` | Admin |
| GET, POST | `/api/pengeluaran/kategori` | Admin |
| GET, PUT, DELETE | `/api/pengeluaran/kategori/:id` | Admin |

### User

| Metode | Endpoint | Akses |
|---|---|---|
| GET, POST | `/api/users` | Admin |
| GET, PUT, DELETE | `/api/users/:id` | Admin |

## Catatan

- **Foto produk** disimpan sebagai file di folder `uploads/` (bukan di database). Folder ini tidak ikut ke git, kecuali beberapa gambar bawaan yang dipakai aplikasi. Kalau proyek dan database dipindah ke komputer lain, salin juga folder `uploads/` secara manual.
- **CORS:** hanya alamat di `CORS_ORIGIN` yang boleh memanggil API. Kalau frontend dijalankan di alamat lain, sesuaikan nilai ini.

## Tim

PoSify awalnya dibuat sebagai proyek **Kelompok 2** oleh:

- Frandy Pratama
- Nugi Tri Darma
- Taqiyyah Adha

Repo ini adalah fork yang dilanjutkan dan dikembangkan oleh **Taqiyyah Adha**.
