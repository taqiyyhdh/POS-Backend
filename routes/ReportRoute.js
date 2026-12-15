import express from "express";
import { getFinancialReport } from "../controllers/ReportController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import requireRole from "../middleware/roleMiddleware.js";

const router = express.Router();

// Laporan keuangan hanya untuk admin.
// Catatan: router ini dipasang di "/api", jadi middleware ditaruh per rute
// (bukan router.use) agar tidak ikut berlaku ke rute /api lain.
router.get('/reports/financial', authMiddleware, requireRole("admin"), getFinancialReport);

export default router;
