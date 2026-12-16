import PDFDocument, { registerStdFonts } from "pdfkit";
import Helvetica from "pdfkit/standard-fonts/Helvetica";
import HelveticaBold from "pdfkit/standard-fonts/HelveticaBold";

const company = "PT. Grafindo Mitrasemesta";
const text = value => String(value == null || value === "" ? "-" : value);

registerStdFonts(Helvetica, HelveticaBold);

function testScore(record, prefix, suffix = "") {
  const score = record[`${prefix}Benar`];
  const total = record[`${prefix}Total`];
  if (score === "" || score == null || total === "" || total == null) return "Belum dikerjakan";
  return `${score}/${total}${suffix}`;
}

export async function buildInterviewPdf(record) {
  const doc = new PDFDocument({
    size: "A4",
    margin: 44,
    bufferPages: true,
    info: { Title: `Hasil Interview - ${record.nama}`, Author: company }
  });
  const chunks = [];
  const finished = new Promise((resolve, reject) => {
    doc.on("data", chunk => chunks.push(chunk));
    doc.on("end", resolve);
    doc.on("error", reject);
  });
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;

  doc.rect(0, 0, doc.page.width, 106).fill("#0f766e");
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(10).text(company, 44, 24);
  doc.fontSize(20).text("RINGKASAN HASIL INTERVIEW", 44, 48);
  doc.font("Helvetica").fontSize(9).fillColor("#d1fae5").text("DOKUMEN INTERNAL REKRUTMEN", 44, 78);
  doc.y = 124;

  const ensureSpace = height => {
    if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage();
  };
  const section = title => {
    ensureSpace(28);
    doc.moveDown(0.35).font("Helvetica-Bold").fontSize(12).fillColor("#0f766e").text(title);
    doc.moveDown(0.45);
  };
  const field = (label, value) => {
    const body = text(value);
    const bodyHeight = doc.heightOfString(body, { width: width - 20, font: "Helvetica", fontSize: 10, lineGap: 2 });
    const height = Math.max(41, bodyHeight + 27);
    ensureSpace(height + 8);
    const x = doc.page.margins.left, y = doc.y;
    doc.roundedRect(x, y, width, height, 6).fillAndStroke("#f8fafc", "#dbe5e1");
    doc.font("Helvetica-Bold").fontSize(8).fillColor("#475569").text(label.toUpperCase(), x + 10, y + 7);
    doc.font("Helvetica").fontSize(10).fillColor("#0f172a").text(body, x + 10, y + 19, {
      width: width - 20,
      lineGap: 2
    });
    doc.y = y + height + 7;
  };

  section("IDENTITAS KANDIDAT");
  field("Nama", record.nama);
  field("Nomor HP", record.hp);
  field("Tanggal tes", record.sourceDate);
  field("Tanggal interview", record.tanggal);

  section("RINGKASAN HASIL TES");
  const results = [
    ["KP (%)", record.kpPersen === "" || record.kpPersen == null ? "Belum dikerjakan" : `${record.kpPersen}%`],
    ["AN Nilai", testScore(record, "an")],
    ["RA Nilai", testScore(record, "ra")],
    ["GE Total Poin", record.gePoin === "" || record.gePoin == null ? "Belum dikerjakan" : `${record.gePoin} poin`]
  ];
  const gap = 8, cardWidth = (width - gap * 3) / 4;
  ensureSpace(52);
  const cardY = doc.y;
  results.forEach(([label, value], index) => {
    const x = doc.page.margins.left + index * (cardWidth + gap);
    doc.roundedRect(x, cardY, cardWidth, 48, 6).fillAndStroke("#ecfdf5", "#a7f3d0");
    doc.font("Helvetica-Bold").fontSize(7).fillColor("#475569").text(label, x + 7, cardY + 8, { width: cardWidth - 14 });
    doc.fontSize(10).fillColor("#115e59").text(value, x + 7, cardY + 25, { width: cardWidth - 14 });
  });
  doc.y = cardY + 56;

  section("CATATAN INTERVIEW");
  field("Melamar jabatan", record.melamarJabatan);
  field("Komunikasi", record.komunikasi);
  field("Usia", record.usia);
  field("Soft skill", record.softskill);
  field("Hard skill", record.hardskill);
  field("Motivasi", record.motivasi);
  field("Pengalaman", record.pengalaman);
  field("Referensi", record.referensi);
  field("Riwayat kesehatan", record.riwayatKesehatan);
  field("Kesimpulan", record.kesimpulan);
  if (record.catatan) field("Catatan tambahan", record.catatan);
  field("Nama interviewer", record.interviewer);

  const range = doc.bufferedPageRange();
  for (let index = range.start; index < range.start + range.count; index++) {
    doc.switchToPage(index);
    doc.font("Helvetica").fontSize(8).fillColor("#64748b")
      .text(`${company}  |  Halaman ${index + 1} dari ${range.count}`, 44, doc.page.height - 30, {
        width: doc.page.width - 88,
        align: "center",
        lineBreak: false
      });
  }
  doc.end();
  await finished;
  return Buffer.concat(chunks);
}
