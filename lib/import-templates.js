export const IMPORT_TEMPLATES = {
  KP: {
    name: "Tes Koran",
    note: "Kolom kunci opsional. Jika kosong, jawaban benar dihitung dari angka1 + angka2 lalu diambil digit terakhir.",
    headers: ["bagian", "nomor", "angka1", "angka2", "kunci"],
    rows: [
      ["1", "1", "2", "3", "5"],
      ["1", "2", "4", "5", ""]
    ]
  },
  AN: {
    name: "Tes Logika",
    note: "Isi pilihan a sampai d dan kunci dengan huruf A, B, C, atau D.",
    headers: ["nomor", "pertanyaan", "a", "b", "c", "d", "kunci"],
    rows: [
      ["1", "Jika semua mawar adalah bunga, apakah mawar termasuk bunga?", "Ya", "Tidak", "Tidak dapat ditentukan", "Mungkin", "A"]
    ]
  },
  RA: {
    name: "Tes Matematika",
    note: "Kunci harus berupa angka. Jawaban desimal boleh menggunakan koma atau titik.",
    headers: ["nomor", "pertanyaan", "kunci"],
    rows: [
      ["1", "Berapakah hasil 12 dikali 3?", "36"]
    ]
  },
  GE: {
    name: "Tes GE",
    note: "Isi tepat 3 jawaban bernilai 2 poin dan 3 jawaban bernilai 1 poin. Jawaban lain bernilai 0.",
    headers: [
      "nomor", "pertanyaan",
      "kunci_poin_2_1", "kunci_poin_2_2", "kunci_poin_2_3",
      "kunci_poin_1_1", "kunci_poin_1_2", "kunci_poin_1_3"
    ],
    rows: [
      ["1", "Sebutkan sinonim kata cepat.", "lekas", "segera", "kencang", "cepat sekali", "dengan cepat", "bergegas"]
    ]
  }
};
