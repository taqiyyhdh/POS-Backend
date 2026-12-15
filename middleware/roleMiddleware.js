// Middleware pengecek role.
// Wajib dipasang SETELAH authMiddleware, karena butuh req.user hasil decode JWT.
//
// Contoh pakai:
//   router.post("/", requireRole("admin"), createCategory);
//   router.get("/", requireRole("admin", "kasir"), getProducts);
//
// Role diambil dari `frontendRole` di token ("admin" atau "kasir").
// Nilai ini sudah dinormalisasi saat login (owner -> admin, user -> kasir),
// jadi tidak perlu mengecek variasi nama role di sini.
const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    const role = req.user?.frontendRole;

    // Tidak ada req.user berarti authMiddleware belum dipasang / token tidak ada
    if (!role) {
      return res.status(401).json({
        message: "Silakan login terlebih dahulu",
      });
    }

    // Sudah login, tapi role-nya tidak berhak (403 = Forbidden)
    if (!allowedRoles.includes(role)) {
      return res.status(403).json({
        message: "Anda tidak memiliki akses ke fitur ini",
      });
    }

    next();
  };
};

export default requireRole;
