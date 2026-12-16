import express from "express";
import { 
    createTransaction, 
    getTransactions,
    getTransactionById
} from "../controllers/TransactionController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import requireRole from "../middleware/roleMiddleware.js";

const router = express.Router();

// Admin dan kasir sama-sama boleh checkout dan melihat riwayat transaksi
router.use(authMiddleware, requireRole("admin", "kasir"));

router.get('/', getTransactions);          // Mengambil riwayat transaksi
router.get('/:id', getTransactionById);    // Mengambil transaksi tertentu berdasarkan ID
router.post('/', createTransaction);       // Melakukan checkout kasir / transaksi baru

export default router;
