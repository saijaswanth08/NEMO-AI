import { writeFileSync } from "node:fs";
const now = new Date();
const prefix =
  String(now.getMonth() + 1).padStart(2, "0") + "/" + now.getFullYear();
const lines = [
  "NEMO   /   FICTIONAL ACCOUNT",
  "Sample statement   -   INR",
  "01/" + prefix + " Salary 50000.00 CR",
  "02/" + prefix + " Rent 12000.00 DR",
  "03/" + prefix + " Uber 350.00 DR",
  "04/" + prefix + " Groceries 1800.00 DR",
];
const stream =
  "BT /F1 15 Tf 60 740 Td 32 TL " +
  lines.map((l) => "(" + l + ") Tj T*").join(" ") +
  " ET";
const objects = [
  "<< /Type /Catalog /Pages 2 0 R >>",
  "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
  "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
  "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
];
let pdf = "%PDF-1.4\n",
  xref = "xref\n0 6\n0000000000 65535 f \n";
objects.forEach((o, i) => {
  xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
  pdf += i + 1 + " 0 obj\n" + o + "\nendobj\n";
});
writeFileSync(
  "../sample-statement.pdf",
  pdf +
    xref +
    "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
    pdf.length +
    "\n%%EOF\n",
);
