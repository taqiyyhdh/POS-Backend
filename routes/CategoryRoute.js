import express from "express";
import { 
    getCategories, 
    createCategory, 
    updateCategory, 
    deleteCategory 
} from "../controllers/CategoryController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import requireRole from "../middleware/roleMiddleware.js";

const router = express.Router();

// Semua endpoint kategori wajib login
router.use(authMiddleware);

// Kasir juga butuh daftar kategori untuk filter di halaman POS
router.get('/', requireRole("admin", "kasir"), getCategories);   // Mengambil semua kategori bertingkat

// Mengubah data kategori hanya untuk admin
router.post('/', requireRole("admin"), createCategory);          // Menambah kategori baru
router.put('/:id', requireRole("admin"), updateCategory);        // Mengubah kategori berdasarkan ID
router.delete('/:id', requireRole("admin"), deleteCategory);     // Menghapus kategori berdasarkan ID

export default router;
