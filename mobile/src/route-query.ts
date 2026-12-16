// Expo Router 6 calls the legacy named stringify export with sort:false.
// Keep this small adapter limited to URL generation. Parsing stays with Expo.
function encode(value: unknown) {
  return encodeURIComponent(String(value)).replace(
    /[!'()*]/g,
    (ch) => "%" + ch.charCodeAt(0).toString(16).toUpperCase(),
  );
}
export function stringify(params: Record<string, unknown> = {}) {
  const pairs: string[] = [];
  for (const [key, value] of Object.entries(params)) {
    for (const item of Array.isArray(value) ? value : [value]) {
      if (item !== undefined)
        pairs.push(encode(key) + (item === null ? "" : "=" + encode(item)));
    }
  }
  return pairs.join("&");
}
