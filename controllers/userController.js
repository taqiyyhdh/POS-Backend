import User from "../models/User.js";
import bcrypt from "bcryptjs";
import { kirimError } from "../utils/kirimError.js";

// Role yang boleh disimpan. Harus sama dengan pilihan di form user frontend
// dan dengan role yang dikenali saat login (authController).
const ROLE_VALID = ["admin", "kasir"];

const normalisasiRole = (role) =>
  typeof role === "string" ? role.trim().toLowerCase() : "";

// ==========================================
// GET SEMUA USER
// ==========================================
export const getUsers = async (req, res) => {
  try {
    const users = await User.findAll({
      attributes: {
        exclude: ["password"],
      },
      order: [["id", "DESC"]],
    });

    res.status(200).json({
      message: "Data user berhasil diambil",
      data: users,
    });
  } catch (error) {
    return kirimError(res, error, "Gagal mengambil data user");
  }
};


// ==========================================
// GET USER BERDASARKAN ID
// ==========================================
export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findByPk(id, {
      attributes: {
        exclude: ["password"],
      },
    });

    if (!user) {
      return res.status(404).json({
        message: "User tidak ditemukan",
      });
    }

    res.status(200).json({
      message: "Data user berhasil diambil",
      data: user,
    });
  } catch (error) {
    return kirimError(res, error, "Gagal mengambil data user");
  }
};


// ==========================================
// TAMBAH USER (DENGAN HASHING PASSWORD)
// ==========================================
export const createUser = async (req, res) => {
  try {
    const {
      name,
      username,
      password,
      role,
    } = req.body;

    // Validasi
    if (!name || !username || !password || !role) {
      return res.status(400).json({
        message:
          "name, username, password, dan role wajib diisi",
      });
    }

    // Validasi role: hanya admin atau kasir
    const roleBaru = normalisasiRole(role);

    if (!ROLE_VALID.includes(roleBaru)) {
      return res.status(400).json({
        message: "Role harus admin atau kasir",
      });
    }

    // Cek username
    const existingUser = await User.findOne({
      where: {
        username: username.trim(),
      },
    });

    if (existingUser) {
      return res.status(400).json({
        message: "Username sudah digunakan",
      });
    }

    // Hash password sebelum disimpan ke database
    const saltRounds = 10;
    const hashedPassword = await bcrypt.hash(password, saltRounds);

    const user = await User.create({
      name: name.trim(),
      username: username.trim(),
      password: hashedPassword, // Simpan password yang sudah di-hash
      role: roleBaru,
    });

    res.status(201).json({
      message: "User berhasil ditambahkan",
      data: {
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role,
      },
    });
  } catch (error) {
    return kirimError(res, error, "Gagal menambahkan user");
  }
};


// ==========================================
// UPDATE USER (DENGAN HASHING JIKA PASSWORD DIUBAH)
// ==========================================
export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;

    const {
      name,
      username,
      password,
      role,
    } = req.body;

    const user = await User.findByPk(id);

    if (!user) {
      return res.status(404).json({
        message: "User tidak ditemukan",
      });
    }

    // ======================================
    // CEK ROLE (sebelum ada data yang diubah)
    // ======================================
    // Form edit di frontend selalu mengirim role, jadi role yang SAMA
    // dengan sekarang dianggap "tidak berubah" dan dibiarkan.
    const roleBaru = normalisasiRole(role);
    const roleBerubah = roleBaru !== "" && roleBaru !== normalisasiRole(user.role);

    if (roleBerubah) {
      if (!ROLE_VALID.includes(roleBaru)) {
        return res.status(400).json({
          message: "Role harus admin atau kasir",
        });
      }

      // Admin tidak boleh mengubah role akunnya sendiri.
      // Bersama larangan menghapus akun sendiri (deleteUser), ini menjamin
      // admin terakhir tidak bisa hilang: hanya admin yang bisa memanggil
      // API ini, jadi kalau admin tinggal satu, pemanggilnya pasti dia sendiri.
      if (Number(req.user.id) === Number(user.id)) {
        return res.status(400).json({
          message: "Anda tidak dapat mengubah role akun sendiri",
        });
      }
    }

    // ======================================
    // CEK USERNAME
    // ======================================
    if (
      username &&
      username.trim() !== user.username
    ) {
      const existingUser = await User.findOne({
        where: {
          username: username.trim(),
        },
      });

      if (
        existingUser &&
        existingUser.id !== user.id
      ) {
        return res.status(400).json({
          message: "Username sudah digunakan",
        });
      }

      user.username = username.trim();
    }

    // ======================================
    // UPDATE name
    // ======================================
    if (name) {
      user.name = name.trim();
    }

    // ======================================
    // UPDATE PASSWORD (DI-HASH KEMBALI)
    // ======================================
    if (password) {
      const saltRounds = 10;
      user.password = await bcrypt.hash(password, saltRounds);
    }

    // ======================================
    // UPDATE ROLE
    // ======================================
    if (roleBerubah) {
      user.role = roleBaru;
    }

    await user.save();

    res.status(200).json({
      message: "User berhasil diperbarui",
      data: {
        id: user.id,
        name: user.name,
        username: user.username,
        role: user.role,
      },
    });
  } catch (error) {
    return kirimError(res, error, "Gagal memperbarui user");
  }
};


// ==========================================
// DELETE USER
// ==========================================
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;

    const user = await User.findByPk(id);

    if (!user) {
      return res.status(404).json({
        message: "User tidak ditemukan",
      });
    }

    // Tidak boleh menghapus akun sendiri
    if (
      req.user &&
      Number(req.user.id) === Number(id)
    ) {
      return res.status(400).json({
        message: "Anda tidak dapat menghapus akun sendiri",
      });
    }

    await user.destroy();

    res.status(200).json({
      message: "User berhasil dihapus",
    });
  } catch (error) {
    return kirimError(res, error, "Gagal menghapus user");
  }
};