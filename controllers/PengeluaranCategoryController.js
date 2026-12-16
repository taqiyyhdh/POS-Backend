//Kelompok2-Backend\controllers\PengeluaranCategoryController.js
import PengeluaranCategory from "../models/PengeluaranCategoryModel.js";
import Pengeluaran from "../models/PengeluaranModel.js";
import { kirimError } from "../utils/kirimError.js";

export const getKategori = async (req, res) => {
  try {
    const data = await PengeluaranCategory.findAll({
      order: [["nama_kategori", "ASC"]],
    });

    res.json({ message: "Kategori berhasil diambil", data });
  } catch (error) {
    return kirimError(res, error, "Gagal mengambil kategori");
  }
};

export const getKategoriById = async (req, res) => {
  try {
    const data = await PengeluaranCategory.findByPk(req.params.id);

    if (!data) {
      return res.status(404).json({
        message: "Kategori tidak ditemukan",
      });
    }

    res.json({ data });
  } catch (error) {
    return kirimError(res, error, "Gagal mengambil kategori");
  }
};

export const createKategori = async (req, res) => {
  try {
    const body = req.body || {};
    const nama = body.nama_kategori?.trim();

    if (!nama) {
      return res.status(400).json({
        message: "Nama kategori wajib diisi",
      });
    }

    const existing = await PengeluaranCategory.findOne({
      where: { nama_kategori: nama },
    });

    if (existing) {
      return res.status(409).json({
        message: "Nama kategori sudah digunakan",
      });
    }

    const data = await PengeluaranCategory.create({
      nama_kategori: nama,
      deskripsi: body.deskripsi || null,
    });

    return res.status(201).json({
      message: "Kategori berhasil ditambahkan",
      data,
    });
  } catch (error) {
    return kirimError(res, error, "Gagal menambahkan kategori");
  }
};

export const updateKategori = async (req, res) => {
  try {
    const data = await PengeluaranCategory.findByPk(req.params.id);

    if (!data) {
      return res.status(404).json({
        message: "Kategori tidak ditemukan",
      });
    }

    const nama = req.body.nama_kategori?.trim();

    if (!nama) {
      return res.status(400).json({
        message: "Nama kategori wajib diisi",
      });
    }

    const existing = await PengeluaranCategory.findOne({
      where: { nama_kategori: nama },
    });

    if (existing && existing.id !== data.id) {
      return res.status(409).json({
        message: "Nama kategori sudah digunakan",
      });
    }

    await data.update({
      nama_kategori: nama,
      deskripsi: req.body.deskripsi ?? data.deskripsi,
    });

    res.json({
      message: "Kategori berhasil diperbarui",
      data,
    });
  } catch (error) {
    return kirimError(res, error, "Gagal memperbarui kategori");
  }
};

export const deleteKategori = async (req, res) => {
  try {
    const data = await PengeluaranCategory.findByPk(req.params.id);

    if (!data) {
      return res.status(404).json({
        message: "Kategori tidak ditemukan",
      });
    }

    const jumlahTransaksi = await Pengeluaran.count({
      where: { kategori_id: data.id },
    });

    if (jumlahTransaksi > 0) {
      return res.status(409).json({
        message:
          "Kategori tidak dapat dihapus karena masih digunakan transaksi",
      });
    }

    await data.destroy();

    res.json({ message: "Kategori berhasil dihapus" });
  } catch (error) {
    return kirimError(res, error, "Gagal menghapus kategori");
  }
};