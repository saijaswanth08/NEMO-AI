const numerals = new Map(
  "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety"
    .split(" ")
    .map((word, index) => [word, index < 20 ? index : (index - 18) * 10]),
);
const scales: Record<string, number> = {
  thousand: 1000,
  lakh: 100000,
  lakhs: 100000,
  million: 1000000,
  crore: 10000000,
  crores: 10000000,
};

// Accept one amount. Leave the result editable so the speaker can check it.
export function spokenAmount(text: string) {
  const clean = text
    .toLowerCase()
    .replace(/(\d),(?=\d)/g, "$1")
    .replace(/([a-z])-([a-z])/g, "$1 $2");
  if (/[-−%]|\b(minus|negative|half|point|percent|hundred)\b/.test(clean))
    return;
  const parts: string[] = clean.match(/\d+(?:\.\d+)?|[a-z]+/g) ?? [];
  const values = parts.filter((x) => numerals.has(x) || /^\d/.test(x));
  const factors = parts.filter((x) => Object.hasOwn(scales, x));
  if (!values.length || factors.length > 1) return;
  const [first, second] = values;
  const base = numerals.get(first) ?? Number(first);
  let amount = base;
  if (values.length > 1) {
    const ones = numerals.get(second);
    if (
      values.length !== 2 ||
      !numerals.has(first) ||
      base < 20 ||
      !ones ||
      ones > 9 ||
      !clean.includes(first + " " + second)
    )
      return;
    amount += ones;
  } else if (!numerals.has(first) && !/^\d+(\.\d{1,2})?$/.test(first)) return;
  if (factors.length) {
    if (parts[parts.indexOf(values[values.length - 1]) + 1] !== factors[0])
      return;
    amount *= scales[factors[0]];
  }
  if (amount <= 1e10) return String(Number(amount.toFixed(2)));
}
