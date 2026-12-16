import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import User from "../models/User.js";

// Catatan keamanan:
// Jangan pernah menulis req.body, password, atau data user (termasuk hash
// password) ke log. Log server bisa dibaca orang lain (teman satu server,
// layanan hosting, file log yang ter-upload), jadi isinya harus aman.

export const login = async (req, res) => {
  try {
    // ==========================================
    // AMBIL & VALIDASI DATA LOGIN
    // ==========================================

    const { username, password } = req.body || {};

    if (
      typeof username !== "string" ||
      typeof password !== "string" ||
      !username.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Username dan password wajib diisi",
      });
    }

    // ==========================================
    // CARI USER BERDASARKAN USERNAME
    // ==========================================

    const user = await User.findOne({
      where: {
        username: username.trim(),
      },
    });

    // ==========================================
    // CEK PASSWORD MENGGUNAKAN BCRYPT.COMPARE
    // ==========================================

    // Pesan sengaja dibuat sama untuk "user tidak ada" dan "password salah",
    // supaya penyerang tidak bisa menebak username mana yang terdaftar.
    const isPasswordValid = user
      ? await bcrypt.compare(password, user.password)
      : false;

    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Username atau password salah",
      });
    }

    // ==========================================
    // TENTUKAN ROLE FRONTEND
    // ==========================================

    const databaseRole = String(user.role)
      .trim()
      .toLowerCase();

    let frontendRole = null;

    // ADMIN / OWNER
    if (
      databaseRole === "owner" ||
      databaseRole === "admin"
    ) {
      frontendRole = "admin";
    }

    // KASIR (sebelumnya "user")
    if (
      databaseRole === "kasir" ||
      databaseRole === "user" // (Opsional: jaga-jaga kalau masih ada data lama)
    ) {
      frontendRole = "kasir";
    }

    // ==========================================
    // ROLE TIDAK DIKENALI
    // ==========================================

    if (!frontendRole) {
      // Aman dicatat: hanya id dan nama role, tanpa data rahasia
      console.warn(
        `Login ditolak: user id ${user.id} punya role tidak dikenali "${databaseRole}"`
      );

      return res.status(403).json({
        message: `Role "${databaseRole}" tidak dikenali`,
      });
    }

    // ==========================================
    // CEK JWT SECRET
    // ==========================================

    if (!process.env.JWT_SECRET) {
      console.error("JWT_SECRET tidak ditemukan di .env");

      return res.status(500).json({
        message:
          "Konfigurasi JWT_SECRET belum tersedia di server",
      });
    }

    // ==========================================
    // BUAT JWT
    // ==========================================

    const token = jwt.sign(
      {
        id: user.id,
        name: user.name,
        username: user.username,
        role: databaseRole,
        frontendRole: frontendRole,
      },
      process.env.JWT_SECRET,
      {
        // Lama token berlaku, contoh: "1d" (1 hari), "8h" (8 jam)
        expiresIn: process.env.JWT_EXPIRES_IN || "1d",
      }
    );

    // ==========================================
    // RESPONSE LOGIN BERHASIL
    // ==========================================

    return res.status(200).json({
      message: "Login berhasil",
      token,
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        role: databaseRole,
        frontendRole: frontendRole,
      },
    });

  } catch (error) {
    // Detail error cukup dicatat di server (tidak berisi password)
    console.error("LOGIN ERROR:", error);

    return res.status(500).json({
      message:
        "Terjadi kesalahan pada server",
    });
  }
};
