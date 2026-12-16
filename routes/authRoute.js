import express from "express";
import { rateLimit } from "express-rate-limit";
import { login } from "../controllers/authController.js";

const router = express.Router();

// Batasi percobaan login yang GAGAL agar password tidak bisa ditebak
// berulang-ulang (brute force).
// - Maksimal 5 kali gagal per 15 menit dari satu alamat IP.
// - Login yang berhasil tidak dihitung (skipSuccessfulRequests).
// - Setelah batas tercapai, server menjawab 429 (Too Many Requests).
// Catatan: hitungan disimpan di memori server, jadi akan ter-reset
// setiap kali server dijalankan ulang.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    message: "Terlalu banyak percobaan login. Coba lagi dalam 15 menit.",
  },
});

router.post("/login", loginLimiter, login);

export default router;
