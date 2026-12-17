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
      const text = lines
        .map((line) =>
          line.items
            .sort((a, b) => a.transform[4] - b.transform[4])
            .map((t) => t.str.trim())
            .join(" "),
        )
        .join("\n");
      size += text.length;
      if (size > 600000) throw Error("Too much text");
      send({ page: n, total: doc.numPages, text });
      page.cleanup();
    }
  } finally {
    await task.destroy();
  }
}
