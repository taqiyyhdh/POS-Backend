import { Op } from "sequelize";
import fs from "fs";
import path from "path";
import Product from "../models/ProductModel.js";
import Category from "../models/CategoryModel.js";
import { kirimError, ValidasiError } from "../utils/kirimError.js";

// Helper untuk menghapus file foto fisik di folder uploads
const hapusFile = (namaFile) => {
    if (!namaFile) return;
    const filePath = path.join("uploads", namaFile);
    if (fs.existsSync(filePath)) {
        fs.unlink(filePath, () => {});
    }
};

// Batas kolom INTEGER di MySQL
const INT_MAKS = 2147483647;

// Ubah nilai dari form menjadi bilangan bulat.
// Data dari FormData selalu berupa teks ("15000"), jadi dicek dengan pola
// angka. Hasilnya null kalau bukan bilangan bulat ("abc", "1.5", "") atau
// terlalu besar untuk kolom database.
const angkaBulat = (nilai) => {
    const teks = String(nilai ?? "").trim();
    if (!/^-?\d+$/.test(teks)) return null;
    const angka = Number(teks);
    return Math.abs(angka) <= INT_MAKS ? angka : null;
};

const diisi = (nilai) => nilai !== undefined && nilai !== null && String(nilai).trim() !== "";

// Kumpulkan id kategori beserta seluruh turunannya (subkategori, sub-subkategori).
// Produk disimpan di subkategori, jadi filter "Sembako" harus ikut mencari
// di Beras, Gula, dst. Diambil lapis demi lapis sampai tidak ada anak lagi.
const idKategoriDanTurunan = async (idAwal) => {
    const semua = [idAwal];
    let lapisan = [idAwal];

    while (lapisan.length > 0) {
        const anak = await Category.findAll({
            where: { parent_id: lapisan },
            attributes: ['id'],
            raw: true,
        });
        // Penjaga: abaikan id yang sudah terkumpul agar tidak berputar terus
        lapisan = anak.map((c) => c.id).filter((id) => !semua.includes(id));
        semua.push(...lapisan);
    }

    return semua;
};

// Baca dan validasi field produk dari body request.
// - Tambah produk (wajibSemua = true): semua field wajib ada.
// - Edit produk (wajibSemua = false): field yang kosong/tidak dikirim
//   dilewati, jadi nilai lamanya tetap dipakai.
// Kalau ada yang salah, lempar ValidasiError -> dijawab 400 oleh kirimError.
const bacaDataProduk = async (body, wajibSemua) => {
    const data = {};

    if (diisi(body.product_name)) {
        data.product_name = String(body.product_name).trim();
    } else if (wajibSemua) {
        throw new ValidasiError("Nama produk wajib diisi");
    }

    const aturanAngka = [
        // [field, label, nilai minimal]
        ["purchase_price", "Harga beli", 1],
        ["selling_price", "Harga jual", 1],
        ["stock", "Stok", 0],
    ];

    for (const [field, label, minimal] of aturanAngka) {
        if (!diisi(body[field])) {
            if (wajibSemua) throw new ValidasiError(`${label} wajib diisi`);
            continue;
        }

        const angka = angkaBulat(body[field]);
        if (angka === null || angka < minimal) {
            throw new ValidasiError(
                minimal === 0
                    ? `${label} harus bilangan bulat 0 atau lebih`
                    : `${label} harus bilangan bulat lebih dari 0`
            );
        }
        data[field] = angka;
    }

    if (diisi(body.category_id)) {
        const id = angkaBulat(body.category_id);
        const kategori = id && id > 0 ? await Category.findByPk(id) : null;
        if (!kategori) throw new ValidasiError("Kategori tidak ditemukan");
        data.category_id = id;
    } else if (wajibSemua) {
        throw new ValidasiError("Kategori wajib dipilih");
    }

    return data;
};

// READ (Semua produk + Search + Filter Kategori + Pagination + Sorting)
export const getProducts = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 5, 1), 50);
        const offset = (page - 1) * limit;

        const { search, category_id, sort = "id", order = "DESC" } = req.query;

        let filterCondition = {};
        // ?category_id=9 -> produk di kategori 9 dan semua subkategorinya.
        if (diisi(category_id)) {
            const idKategori = angkaBulat(category_id);
            if (idKategori === null || idKategori < 1) {
                throw new ValidasiError("category_id harus bilangan bulat lebih dari 0");
            }
            filterCondition.category_id = { [Op.in]: await idKategoriDanTurunan(idKategori) };
        }
        if (search) {
            filterCondition.product_name = { [Op.like]: `%${search}%` };
        }
        // ?max_stock=5 -> hanya produk dengan stok <= 5 (untuk "Stok Menipis").
        // Dashboard cukup membaca pagination.totalItems tanpa mengunduh semua produk.
        if (diisi(req.query.max_stock)) {
            const maxStock = angkaBulat(req.query.max_stock);
            if (maxStock === null || maxStock < 0) {
                throw new ValidasiError("max_stock harus bilangan bulat 0 atau lebih");
            }
            filterCondition.stock = { [Op.lte]: maxStock };
        }

        const { count, rows } = await Product.findAndCountAll({
            where: filterCondition,
            include: [
                {
                    model: Category,
                    as: 'category',
                    attributes: ['id', 'category_name', 'parent_id']
                }
            ],
            order: [[sort, order.toUpperCase()]],
            limit,
            offset,
        });

        res.status(200).json({
            success: true,
            message: "Berhasil mengambil data produk",
            data: rows,
            pagination: {
                page,
                limit,
                totalItems: count,
                totalPages: Math.ceil(count / limit),
            }
        });
    } catch (error) {
        return kirimError(res, error, "Gagal mengambil produk");
    }
};

// READ (Berdasarkan ID)
export const getProductById = async (req, res) => {
    try {
        const product = await Product.findByPk(req.params.id, {
            include: [{ model: Category, as: 'category', attributes: ['id', 'category_name', 'parent_id'] }]
        });
        if (!product) return res.status(404).json({ success: false, message: "Produk tidak ditemukan" });
        res.status(200).json({ success: true, message: "Berhasil mengambil detail produk", data: product });
    } catch (error) {
        return kirimError(res, error, "Gagal mengambil detail produk");
    }
};

// CREATE (Tambah Produk dengan dukungan gambar)
export const createProduct = async (req, res) => {
    const image = req.file ? req.file.filename : null;
    try {
        // Kalau tidak valid, ValidasiError dilempar -> catch menghapus foto
        // yang terlanjur ter-upload, lalu kirimError menjawab 400.
        const dataProduk = await bacaDataProduk(req.body || {}, true);

        const newProduct = await Product.create({ ...dataProduk, image });

        res.status(201).json({ success: true, message: "Produk berhasil ditambahkan", data: newProduct });
    } catch (error) {
        hapusFile(image);
        return kirimError(res, error, "Gagal menambahkan produk");
    }
};

// UPDATE (Edit Produk dengan dukungan gambar)
export const updateProduct = async (req, res) => {
    const imageBaru = req.file ? req.file.filename : null;
    try {
        const product = await Product.findByPk(req.params.id);
        if (!product) {
            hapusFile(imageBaru);
            return res.status(404).json({ success: false, message: "Produk tidak ditemukan" });
        }

        // Hanya field yang diisi yang divalidasi & diubah; sisanya tetap.
        const dataProduk = await bacaDataProduk(req.body || {}, false);
        const imageLama = product.image;
        const image = imageBaru || imageLama; // Menentukan gambar yang akan dipakai

        await Product.update(
            { ...dataProduk, image },
            { where: { id: req.params.id } }
        );

        // Jika ada gambar baru, hapus gambar lama dari folder uploads
        if (imageBaru) {
            hapusFile(imageLama);
        }

        res.status(200).json({ success: true, message: "Produk berhasil diperbarui" });
    } catch (error) {
        hapusFile(imageBaru);
        return kirimError(res, error, "Gagal memperbarui produk");
    }
};

// DELETE (Hapus Produk)
export const deleteProduct = async (req, res) => {
    try {
        const product = await Product.findByPk(req.params.id);
        if (!product) return res.status(404).json({ success: false, message: "Produk tidak ditemukan" });

        const image = product.image;
        await Product.destroy({ where: { id: req.params.id } });
        
        hapusFile(image);

        res.status(200).json({ success: true, message: "Produk berhasil dihapus" });
    } catch (error) {
        return kirimError(res, error, "Gagal menghapus produk");
    }
};