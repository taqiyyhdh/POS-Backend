// Muat isi .env DI SINI, bukan hanya di index.js.
// Alasannya: dengan ES Module, semua `import` dijalankan lebih dulu sebelum
// kode di index.js (termasuk dotenv.config()). File ini di-import oleh model,
// jadi tanpa baris ini process.env.DB_* masih kosong saat koneksi dibuat.
import "dotenv/config";
import { Sequelize } from "sequelize";

const { DB_NAME, DB_USER, DB_PASSWORD, DB_HOST } = process.env;

if (!DB_NAME || !DB_USER) {
    throw new Error(
        "DB_NAME dan DB_USER belum diisi di file .env backend (lihat contoh di .env.example)"
    );
}

const db = new Sequelize(DB_NAME, DB_USER, DB_PASSWORD || "", {
    host: DB_HOST || "localhost",
    dialect: "mysql"
});

export default db;
