// Membuat akun ADMIN langsung dari terminal.
//
// Cara pakai (dari folder Kelompok2-Backend):
//   npm run buat-admin
//
// Kapan dipakai?
// - Admin pertama: API /api/users hanya bisa dipakai admin yang sudah login,
//   jadi admin pertama tidak bisa dibuat lewat aplikasi.
// - Darurat: semua password admin terlupa.
// Untuk menambah user sehari-hari, pakai menu "Kelola User" di aplikasi.
//
// Kenapa tidak INSERT manual di phpMyAdmin? Password harus disimpan sebagai
// hash bcrypt. Password teks biasa yang diketik di phpMyAdmin tidak akan
// pernah cocok saat login.
//
// Aman: script ini hanya bisa dijalankan oleh orang yang punya akses ke
// terminal komputer/server, bukan lewat internet.
import readline from "node:readline";
import bcrypt from "bcryptjs";
import db from "../config/database.js";
import User from "../models/User.js";

const PASSWORD_MINIMAL = 8;

// Matikan log SQL Sequelize supaya tampilan terminal bersih
db.options.logging = false;

// Baca input baris demi baris secara berurutan.
// Cara ini tetap benar walaupun input dikirim sekaligus (mis. lewat pipe).
const rl = readline.createInterface({ input: process.stdin });
const barisInput = rl[Symbol.asyncIterator]();

const tanya = async (label) => {
  process.stdout.write(label);
  const { value, done } = await barisInput.next();
  return done ? "" : value.trim();
};

const gagal = (pesan) => {
  console.error(`\n✖ ${pesan}`);
  process.exitCode = 1;
};

try {
  console.log("=== Buat akun admin PoSify ===");
  console.log(`(Database: ${db.getDatabaseName()})\n`);

  const name = await tanya("Nama lengkap : ");
  const username = await tanya("Username     : ");
  const password = await tanya(`Password     (min. ${PASSWORD_MINIMAL} karakter): `);

  if (!name || !username || !password) {
    gagal("Nama, username, dan password wajib diisi.");
  } else if (password.length < PASSWORD_MINIMAL) {
    gagal(`Password minimal ${PASSWORD_MINIMAL} karakter.`);
  } else {
    // Buat tabel users kalau belum ada (database yang benar-benar baru)
    await User.sync();

    const sudahAda = await User.findOne({ where: { username } });

    if (sudahAda) {
      gagal(
        `Username "${username}" sudah dipakai. Pakai username lain, ` +
          "atau ubah password akun itu lewat menu Kelola User."
      );
    } else {
      // Hash password, sama seperti saat membuat user lewat aplikasi
      const hashedPassword = await bcrypt.hash(password, 10);

      await User.create({
        name,
        username,
        password: hashedPassword,
        role: "admin",
      });

      console.log(`\n✔ Admin "${username}" berhasil dibuat. Silakan login di aplikasi.`);
    }
  }
} catch (error) {
  gagal(`Gagal membuat admin: ${error.message}`);
} finally {
  rl.close();
  await db.close();
}
