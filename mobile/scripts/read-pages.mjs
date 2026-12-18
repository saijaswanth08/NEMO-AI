// Preserve blank amount columns before PDF.js text is flattened. Compare
// column centres, including right-aligned figures, across continuation pages.
function tableRows(lines, context) {
  const output = [];
  const date =
    /^(?:\d+[.)]?\s+)?\d{1,4}[-/. ](?:\d{1,2}|[a-z]{3,9})[-/. ]\d{2,4}\b/i;
  const centre = (cell) => cell.transform[4] + cell.width / 2;
  const join = (items) => items.map((t) => t.str.trim()).join(" ");
  const amount =
    /^(?:₹|INR|Rs\.?)?\s*(?:\d{1,3}(?:,\d{2,3})+|\d+)(?:\.\d{1,2})?$/i;
  for (const line of lines) {
    const items = line.items.sort((a, b) => a.transform[4] - b.transform[4]);
    const text = join(items);
    const dated = date.test(text);
    if (
      !dated &&
      /\b(?:date|narration|particulars|description)\b/i.test(text)
    ) {
      const debit = items.find((t) =>
        /^(?:debits?|withdrawals?|dr)\b/i.test(t.str.trim()),
      );
      const credit = items.find((t) =>
        /^(?:credits?|deposits?|cr)\b/i.test(t.str.trim()),
      );
      const balance = items.find((t) => /\b(?:balance|bal)\b/i.test(t.str));
      const single = items.find((t) =>
        /^(?:transaction )?amount\b/i.test(t.str.trim()),
      );
      context.single =
        !debit &&
        !credit &&
        single &&
        balance &&
        centre(balance) > centre(single)
          ? [centre(single), centre(balance)]
          : null;
      context.cols =
        debit && credit && !/bounce|penalty|principal|instal+ment/i.test(text)
          ? [
              centre(debit),
              centre(credit),
              balance ? centre(balance) : Infinity,
            ]
          : null;
    }
    if (dated && context.single) {
      // A CR/DR suffix on the running balance describes the account, not the payment.
      const [payment, balance] = context.single;
      const boundary = (payment + balance) / 2;
      const before = items.filter((t) => centre(t) < boundary);
      const hasAmount = before.some(
        (t) =>
          Math.abs(centre(t) - payment) < (balance - payment) * 0.48 &&
          amount.test(t.str.trim().replace(/^[+-]\s*|\s*(?:cr|dr)$/gi, "")),
      );
      output.push(join(before) + (hasAmount ? "" : " UNREADABLE"));
      continue;
    }
    const cols = context.cols;
    if (!cols || cols[2] <= Math.max(cols[0], cols[1])) {
      output.push(text);
      continue;
    }
    const gap = Math.min(
      Math.abs(cols[1] - cols[0]),
      cols[2] - Math.max(cols[0], cols[1]),
    );
    const split = items.findIndex(
      (t) => centre(t) >= Math.min(cols[0], cols[1]) - gap * 0.49,
    );
    const last = output.at(-1);
    const wrapped =
      !dated &&
      last &&
      date.test(last) &&
      !/\s(?:CR|DR|UNREADABLE)$/i.test(last);
    if ((!dated && !wrapped) || split < 0 || gap < 15) {
      output.push(text);
      continue;
    }
    const prefix =
      (wrapped ? output.pop() + " " : "") + join(items.slice(0, split));
    const amounts = [];
    let ambiguous = false;
    for (const cell of items.slice(split)) {
      const value = cell.str.trim();
      if (/^[-–—]+$/.test(value)) continue;
      const distances = cols.map((x) => Math.abs(x - centre(cell)));
      const closest = Math.min(...distances);
      const index = distances.indexOf(closest);
      if (closest >= gap * 0.49) {
        ambiguous = true;
        continue;
      }
      if (index === 2) continue;
      if (!amount.test(value)) {
        ambiguous = true;
        continue;
      }
      if (Number(value.replace(/[^\d.]/g, "")) > 0)
        amounts.push(value + (index === 0 ? " DR" : " CR"));
    }
    output.push(
      prefix.trim() +
        " " +
        (!ambiguous && amounts.length === 1 ? amounts[0] : "UNREADABLE"),
    );
  }
  return output.join("\n");
}
export async function readPages(lib, data, send) {
  const task = lib.getDocument({
    data,
    isEvalSupported: false,
    useWasm: false,
    disableFontFace: true,
    useSystemFonts: false,
    verbosity: 0,
  });
  try {
    const doc = await task.promise;
    if (doc.numPages > 30) throw Error("Too many pages");
    let size = 0;
    const context = {};
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const { items } = await page.getTextContent();
      // Reassemble table rows even if the PDF draws cells out of order.
      const cells = items
        .filter((t) => t.str?.trim())
        .sort((a, b) => b.transform[5] - a.transform[5]);
      const lines = [];
      for (const cell of cells) {
        const y = cell.transform[5];
        if (!lines.length || lines.at(-1).y - y > 2.5)
          lines.push({ y, items: [] });
        lines.at(-1).items.push(cell);
      }
      const text = tableRows(lines, context);
      size += text.length;
      if (size > 600000) throw Error("Too much text");
      send({ page: n, total: doc.numPages, text });
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
}
