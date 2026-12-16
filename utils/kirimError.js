// Penanganan error yang aman untuk semua controller.
//
// Masalah yang dicegah: sebelumnya controller mengirim `error.message` ke
// browser. Untuk error database, pesan itu bisa berisi potongan query SQL,
// nama tabel/kolom, atau detail server lain yang tidak boleh dilihat orang luar.
//
// Aturannya:
// - Error yang MEMANG untuk user (input salah) -> 400 + pesannya.
// - Error lain (bug, database mati, dll.) -> dicatat lengkap di server,
//   browser hanya menerima pesan umum.

// Lempar error ini kalau pesannya aman dan berguna untuk user, misalnya:
//   throw new ValidasiError("tanggal_mulai tidak valid");
export class ValidasiError extends Error {
  constructor(message) {
    super(message);
    this.name = "ValidasiError";
    this.status = 400;
  }
}

// Error validasi bawaan Sequelize (dari aturan `validate` / `unique` di model).
// Pesannya kita tulis sendiri di model, jadi aman ditampilkan.
const ERROR_VALIDASI_SEQUELIZE = [
  "SequelizeValidationError",
  "SequelizeUniqueConstraintError",
];

// Contoh pakai di dalam catch:
//   } catch (error) {
//     return kirimError(res, error, "Gagal mengambil data produk");
//   }
export const kirimError = (res, error, pesanUmum) => {
  if (error instanceof ValidasiError) {
    return res.status(400).json({ success: false, message: error.message });
  }

  if (ERROR_VALIDASI_SEQUELIZE.includes(error?.name)) {
    const pesan = (error.errors || []).map((e) => e.message).join(", ");
    return res.status(400).json({ success: false, message: pesan || pesanUmum });
  }

  // Detail lengkap hanya di log server
  console.error(`${pesanUmum}:`, error);
  return res.status(500).json({ success: false, message: pesanUmum });
};
