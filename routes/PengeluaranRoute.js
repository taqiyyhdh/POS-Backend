//Kelompok2-Backend\routes\PengeluaranRoute.js
import express from "express";

import {
  getPengeluaran,
  getPengeluaranById,
  createPengeluaran,
  updatePengeluaran,
  deletePengeluaran,
  getLaporanPengeluaran,
} from "../controllers/PengeluaranController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import requireRole from "../middleware/roleMiddleware.js";

const router = express.Router();

// Data pengeluaran (uang keluar) hanya untuk admin
router.use(authMiddleware, requireRole("admin"));

// Route laporan harus diletakkan sebelum /:id
router.get("/laporan", getLaporanPengeluaran);
router.get("/", getPengeluaran);
router.get("/:id", getPengeluaranById);
router.post("/", createPengeluaran);
router.put("/:id", updatePengeluaran);
router.delete("/:id", deletePengeluaran);

export default router;
