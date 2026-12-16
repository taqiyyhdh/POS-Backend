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
