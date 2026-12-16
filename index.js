import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import CategoryRoute from "./routes/CategoryRoute.js";
import ProductRoute from "./routes/ProductRoute.js";
import TransactionRoute from "./routes/TransactionRoute.js";
import ReportRoute from "./routes/ReportRoute.js";
import db from "./config/database.js";
import "./models/User.js";
import authRoute from "./routes/authRoute.js";
import userRoute from "./routes/userRoute.js";
import PengeluaranRoute from "./routes/PengeluaranRoute.js";
import PengeluaranCategory from "./routes/PengeluaranCategoryRoute.js";
import "./models/PengeluaranCategoryModel.js";
import "./models/PengeluaranModel.js";


dotenv.config();

const app = express();

const PORT = process.env.PORT || 3000;

// Konfigurasi __dirname untuk ES Module
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(
  cors({
    // Alamat frontend yang boleh memanggil API ini (atur di .env saat deploy)
    origin: process.env.CORS_ORIGIN || "http://localhost:5173",

  })
);

app.use(express.json());

// DAFTARKAN FOLDER UPLOADS AGAR BISA DIAKSES PUBLIK
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ROOT
app.get("/", (req, res) => {
  res.json({
    message: "API POSify aktif",
  });
});

// ROUTES
app.use("/api/auth", authRoute);
app.use("/api/users", userRoute);
app.use('/api/categories', CategoryRoute); // Ubah dari 'category' menjadi 'categories'
app.use('/api/products', ProductRoute);   // Ubah dari 'product' menjadi 'products'
app.use('/api/transactions', TransactionRoute); // Daftarkan rute transaksi kasir
app.use('/api', ReportRoute);
app.use("/api/pengeluaran/kategori", PengeluaranCategory);
app.use("/api/pengeluaran", PengeluaranRoute);

// PENANGANAN ERROR TERAKHIR ("meja layanan pelanggan")
// Menangkap error yang tidak sampai ke controller, misalnya JSON rusak,
// gzip rusak, atau data terlalu besar saat dibaca express.json().
// Tanpa ini, Express mengirim halaman error bawaan berisi stack trace
// (alamat folder di server dan nama paket yang dipakai).
// Wajib dipasang SETELAH semua rute dan wajib punya 4 parameter,
// karena dari situlah Express mengenalinya sebagai penangan error.
app.use((err, req, res, next) => {
  // Respons sudah terlanjur dikirim sebagian: serahkan ke Express
  if (res.headersSent) return next(err);

  const status = err.status || err.statusCode || 500;

  // 4xx = kiriman dari browser/pengguna yang salah, bukan error server
  if (status >= 400 && status < 500) {
    const message =
      status === 413
        ? "Data yang dikirim terlalu besar"
        : "Format data request tidak valid";
    return res.status(status).json({ success: false, message });
  }

  // Error lain: detail lengkap hanya di log server
  console.error("Error tidak tertangani:", err);
  return res.status(500).json({
    success: false,
    message: "Terjadi kesalahan pada server",
  });
});

// DATABASE
try {
  await db.authenticate();

  console.log("Database berhasil terhubung");

  await db.sync();

  console.log("Database berhasil disinkronkan");

  // SERVER
  app.listen(PORT, () => {
    console.log(
      `Server POSify berjalan di http://localhost:${PORT}`
    );
  });
} catch (error) {
  console.error(
    "Gagal menjalankan server:",
    error
  );
}
