// Helper tanggal untuk toko yang beroperasi di zona WIB (UTC+7).
//
// Kenapa perlu? Database menyimpan jam dalam UTC. Kalau tanggal "2026-12-16"
// langsung dipakai sebagai "2026-12-16 00:00:00", hasilnya bergantung pada
// zona waktu komputer server: di laptop (WIB) benar, tetapi di server hosting
// (biasanya UTC) transaksi jam 00:00-06:59 WIB ikut terhitung ke hari kemarin.
// Dengan menulis zona "+07:00" secara jelas, hasilnya sama di server mana pun.

const ZONA_TOKO = "+07:00";
const SELISIH_JAM_TOKO = 7; // harus sama dengan ZONA_TOKO
const POLA_TANGGAL = /^\d{4}-\d{2}-\d{2}$/;

// Cek format YYYY-MM-DD dan tanggalnya benar-benar ada (bukan 2026-02-31).
export const tanggalValid = (teks) => {
    if (!POLA_TANGGAL.test(String(teks ?? ""))) return false;
    const tanggal = new Date(`${teks}T00:00:00Z`);
    return !Number.isNaN(tanggal.getTime()) && tanggal.toISOString().startsWith(teks);
};

// "2026-12-16" -> waktu 16 Des 00:00:00.000 WIB
export const awalHariWIB = (teks) => new Date(`${teks}T00:00:00.000${ZONA_TOKO}`);

// "2026-12-16" -> waktu 16 Des 23:59:59.999 WIB
export const akhirHariWIB = (teks) => new Date(`${teks}T23:59:59.999${ZONA_TOKO}`);

// Waktu -> "20261216" menurut kalender WIB (untuk nomor invoice).
// Caranya: geser jamnya +7, lalu ambil tanggal versi UTC-nya.
export const tanggalWIBRingkas = (waktu = new Date()) => {
    const geser = new Date(new Date(waktu).getTime() + SELISIH_JAM_TOKO * 60 * 60 * 1000);
    return geser.toISOString().slice(0, 10).replace(/-/g, "");
};
