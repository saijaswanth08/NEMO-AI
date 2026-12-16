// SDK 54 Metro passes filenames to image-size. The patched v2 accepts bytes.
const fs = require("node:fs");
const target = require.resolve("metro").replace(/index\.js$/, "Assets.js");
const before = "(0, _imageSize.default)(isImageInput)";
const after =
  "(0, _imageSize.default)(typeof isImageInput === 'string' ? _fs.default.readFileSync(isImageInput) : isImageInput)";
const source = fs.readFileSync(target, "utf8");
if (source.includes(before))
  fs.writeFileSync(target, source.replace(before, after));
else if (!source.includes(after))
  throw Error("Review Metro image-size compatibility after SDK changes");
