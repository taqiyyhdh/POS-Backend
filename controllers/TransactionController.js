import { Transaction, TransactionDetail } from "../models/TransactionModel.js";
import Product from "../models/ProductModel.js";
import db from "../config/database.js";
import User from "../models/User.js";
import { Op } from "sequelize";
import { randomUUID } from "node:crypto";
import { kirimError } from "../utils/kirimError.js";
import { tanggalWIBRingkas } from "../utils/waktu.js";

// Proses Transaksi Kasir (Checkout)
export const createTransaction = async (req, res) => {
    const t = await db.transaction(); // Menggunakan transaksi database agar aman (atomic)
    try {
        // Mengubah tangkapan body menjadi payment_method (string) dan paid_amount (angka nominal bayar)
        const { payment_method, paid_amount, items } = req.body;
        // items format: [{ product_id: 1, quantity: 2 }, ...]

        // Kasir diambil dari token login (req.user diisi authMiddleware),
        // BUKAN dari body, supaya tidak bisa dipalsukan atas nama kasir lain.
        const user_id = req.user.id;

        if (!Array.isArray(items) || items.length === 0) {
            await t.rollback();
            return res.status(400).json({ success: false, message: "Keranjang kasir kosong!" });
        }

        // Jumlah harus bilangan bulat positif. Tanpa cek ini, quantity -5
        // justru MENAMBAH stok dan membuat total belanja jadi minus.
        const jumlahTidakValid = items.some(
            (item) => !Number.isInteger(item.quantity) || item.quantity <= 0
        );
        if (jumlahTidakValid) {
            await t.rollback();
            return res.status(400).json({ success: false, message: "Jumlah produk harus bilangan bulat lebih dari 0" });
        }

        // Urutkan berdasarkan product_id agar setiap checkout mengunci baris
        // dengan urutan yang sama. Ini mencegah deadlock (dua transaksi saling
        // menunggu kunci milik yang lain).
        const sortedItems = [...items].sort((a, b) => a.product_id - b.product_id);

        let total_price = 0;
        const detailsData = [];

        // 1. Validasi stok dan hitung total harga
        for (const item of sortedItems) {
            // lock: UPDATE = SELECT ... FOR UPDATE.
            // Baris produk ini dikunci sampai commit/rollback, jadi checkout lain
            // yang membeli produk yang sama harus MENUNGGU, lalu membaca stok
            // yang sudah dikurangi. Tanpa kunci, dua checkout bersamaan bisa
            // sama-sama membaca stok lama dan menjual barang yang sama dua kali.
            const product = await Product.findByPk(item.product_id, {
                transaction: t,
                lock: t.LOCK.UPDATE,
            });

            if (!product) {
                await t.rollback();
                return res.status(404).json({ success: false, message: `Produk ID ${item.product_id} tidak ditemukan` });
            }

            if (product.stock < item.quantity) {
                await t.rollback();
                return res.status(400).json({ 
                    success: false, 
                    message: `Stok produk '${product.product_name}' tidak cukup. Sisa stok: ${product.stock}` 
                });
            }

            const subtotal = product.selling_price * item.quantity;
            total_price += subtotal;

            // Kurangi stok produk secara otomatis
            product.stock -= item.quantity;
            await product.save({ transaction: t });

            detailsData.push({
                product_id: product.id,
                selling_price: product.selling_price,
                quantity: item.quantity,
                subtotal: subtotal
            });
        }

        // 2. Tentukan nominal uang bayar berdasarkan metode pembayaran
        // Jika non-tunai (transfer/qris), nominal bayar otomatis dianggap pas (total_price)
        const nominalBayar = payment_method === 'cash' ? Number(paid_amount) : total_price;

        // 3. Validasi pembayaran kasir
        if (nominalBayar < total_price) {
            await t.rollback();
            return res.status(400).json({ success: false, message: "Uang pembayaran kurang dari total belanja!" });
        }

        // 4. Simpan ke tabel utama transactions (Kolom payment menyimpan string metode)
        // invoice_no wajib diisi dan unik, tetapi nomor final butuh id yang baru
        // diberikan database setelah INSERT. Jadi isi dulu dengan nomor sementara acak.
        const newTransaction = await Transaction.create({
            invoice_no: `TMP-${randomUUID()}`,
            total_price,
            paid_amount: nominalBayar,
            payment_method: payment_method || 'cash', // Menyimpan string 'cash', 'transfer', atau 'qris'
            user_id
        }, { transaction: t });

        // 5. Nomor invoice final dari id, contoh: INV-20261216-000123.
        // Dulu memakai Date.now(): dua checkout di milidetik yang sama mendapat
        // nomor kembar dan salah satunya gagal. id auto-increment tidak bisa kembar.
        // Masih di transaksi yang sama, jadi nomor sementara tidak pernah terlihat.
        const invoice_no = `INV-${tanggalWIBRingkas(newTransaction.createdAt)}-${String(newTransaction.id).padStart(6, "0")}`;
        await newTransaction.update({ invoice_no }, { transaction: t });

        // 6. Simpan detail item ke tabel transaction_details
        for (const detail of detailsData) {
            detail.transaction_id = newTransaction.id;
            await TransactionDetail.create(detail, { transaction: t });
        }

        await t.commit(); // Eksekusi permanen ke database

        const change = nominalBayar - total_price; // Hitung kembalian

        res.status(201).json({
            success: true,
            message: "Transaksi kasir berhasil!",
            data: {
                transaction_id: newTransaction.id,
                invoice_no,
                total_price,
                paid_amount: nominalBayar,
                payment_method: payment_method,
                change, 
            }
        });

    } catch (error) {
        await t.rollback();
        return kirimError(res, error, "Gagal memproses transaksi");
    }
};

// Ambil Riwayat Transaksi Kasir dengan Pagination
export const getTransactions = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 10, 1), 50);
        const offset = (page - 1) * limit;

        const { search, payment_method } = req.query;

        let filterCondition = {};
        
        // Perbaikan: Pastikan filter metode pembayaran masuk ke kondisi where database
        if (payment_method && payment_method !== "") {
            filterCondition.payment_method = payment_method;
        }
        if (search) {
            filterCondition.invoice_no = { [Op.like]: `%${search}%` };
        }

        const { count, rows } = await Transaction.findAndCountAll({
            where: filterCondition, // <-- Filter diterapkan di sini
            limit,
            offset,
            distinct: true, // <-- TAMBAHKAN INI AGAR HITUNGAN TOTAL DATA AKURAT
            include: [
                {
                    model: User,
                    as: 'user', 
                    attributes: ['name', 'username']
                },
                {
                    model: TransactionDetail,
                    as: 'details',
                    include: [
                        {
                            model: Product,
                            as: 'product',
                            attributes: ['product_name']
                        }
                    ]
                }
            ],
            order: [['createdAt', 'DESC']]
        });

        res.status(200).json({
            success: true,
            message: "Berhasil mengambil riwayat transaksi",
            data: rows,
            pagination: {
                page,
                limit,
                totalItems: count, // Count akan otomatis menyesuaikan (menjadi 0 jika QRIS kosong)
                totalPages: Math.ceil(count / limit) || 1,
            }
        });
    } catch (error) {
        return kirimError(res, error, "Gagal mengambil riwayat transaksi");
    }
};

// Ambil Detail Transaksi Berdasarkan ID
export const getTransactionById = async (req, res) => {
    try {
        const { id } = req.params;
        const transaction = await Transaction.findByPk(id, {
            include: [
                {
                    model: User,
                    as: 'user',
                    attributes: ['name', 'username']
                },
                {
                    model: TransactionDetail,
                    as: 'details',
                    include: [
                        {
                            model: Product,
                            as: 'product',
                            attributes: ['id', 'product_name', 'selling_price']
                        }
                    ]
                }
            ]
        });

        if (!transaction) {
            return res.status(404).json({ success: false, message: "Transaksi tidak ditemukan" });
        }

        res.status(200).json({
            success: true,
            message: "Berhasil mengambil detail transaksi",
            data: transaction
        });
    } catch (error) {
        return kirimError(res, error, "Gagal mengambil detail transaksi");
    }
};