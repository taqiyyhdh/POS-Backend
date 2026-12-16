import express from "express";
import { 
    getProducts, 
    getProductById, 
    createProduct, 
    updateProduct, 
    deleteProduct 
} from "../controllers/ProductController.js";
import authMiddleware from "../middleware/authMiddleware.js";
import requireRole from "../middleware/roleMiddleware.js";
import { uploadFoto } from "../middleware/uploadMiddleware.js";

const router = express.Router();

router.use(authMiddleware);

// Kasir butuh daftar produk untuk halaman POS
router.get('/', requireRole("admin", "kasir"), getProducts);
router.get('/:id', requireRole("admin", "kasir"), getProductById);

// requireRole dipasang SEBELUM uploadFoto, supaya file dari user yang
// tidak berhak ditolak dulu dan tidak sempat tersimpan ke folder uploads/
router.post('/', requireRole("admin"), uploadFoto, createProduct);
router.patch('/:id', requireRole("admin"), uploadFoto, updateProduct);
router.delete('/:id', requireRole("admin"), deleteProduct);

export default router;
