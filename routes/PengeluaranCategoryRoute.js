//Kelompok2-Backend\routes\PengeluaranCategoryRoute.js
import express from "express";

import {
  getKategori,
  getKategoriById,
  createKategori,
  updateKategori,
  deleteKategori,
} from "../controllers/PengeluaranCategoryController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import requireRole from "../middleware/roleMiddleware.js";

const router = express.Router();

// Kategori pengeluaran hanya untuk admin
router.use(authMiddleware, requireRole("admin"));

router.get("/", getKategori);
router.get("/:id", getKategoriById);
router.post("/", createKategori);
router.put("/:id", updateKategori);
router.delete("/:id", deleteKategori);

export default router;
