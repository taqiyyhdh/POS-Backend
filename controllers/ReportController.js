import { Transaction, TransactionDetail } from "../models/TransactionModel.js";
import Product from "../models/ProductModel.js";
import User from "../models/User.js";
import { Op } from "sequelize";
import { kirimError, ValidasiError } from "../utils/kirimError.js";
import { tanggalValid, awalHariWIB, akhirHariWIB } from "../utils/waktu.js";

// Laporan Keuangan & Penjualan dengan Filterisasi
export const getFinancialReport = async (req, res) => {
    try {
        const { start_date, end_date, user_id } = req.query;

        // Kondisi filter
        let whereCondition = {};

        // 1. Filter Rentang Tanggal (Format: YYYY-MM-DD, dibaca sebagai hari WIB)
        for (const [nama, nilai] of [["start_date", start_date], ["end_date", end_date]]) {
            if (nilai && !tanggalValid(nilai)) {
                throw new ValidasiError(`${nama} harus berformat YYYY-MM-DD`);
            }
        }
        if (start_date || end_date) {
            whereCondition.createdAt = {};
            if (start_date) whereCondition.createdAt[Op.gte] = awalHariWIB(start_date);
            if (end_date) whereCondition.createdAt[Op.lte] = akhirHariWIB(end_date);
        }

        // 2. Filter Berdasarkan Kasir / User tertentu
        if (user_id) {
            whereCondition.user_id = user_id;
        }

        // Ambil data transaksi sesuai filter
        const transactions = await Transaction.findAll({
            where: whereCondition,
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
                            attributes: ['id', 'product_name', 'purchase_price', 'selling_price']
                        }
                    ]
                }
            ],
            order: [['createdAt', 'DESC']]
        });

        // Hitung Ringkasan / Rekapitulasi Keuangan
        let totalTransactions = transactions.length;
        let totalOmset = 0;
        let totalModal = 0;

        transactions.forEach(trx => {
            totalOmset += trx.total_price;
            
            // Hitung modal dari setiap item detail transaksi
            trx.details.forEach(detail => {
                const purchasePrice = detail.product ? detail.product.purchase_price : 0;
                totalModal += purchasePrice * detail.quantity;
            });
        });

        const totalProfit = totalOmset - totalModal; // Keuntungan Bersih

        res.status(200).json({
            success: true,
            message: "Berhasil mengambil laporan keuangan",
            summary: {
                total_transactions: totalTransactions,
                total_omset: totalOmset,
                total_modal: totalModal,
                total_profit: totalProfit
            },
            data: transactions
        });

    } catch (error) {
        return kirimError(res, error, "Gagal membuat laporan keuangan");
    }
};