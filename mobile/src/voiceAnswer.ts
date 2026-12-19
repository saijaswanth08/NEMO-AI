import { spokenAmount } from "./spokenAmount";
export function voiceAnswer(
  field: string,
  text: string,
  options: string[] = [],
  numeric = false,
  filtered = false,
) {
  const clean = text
    .trim()
    .replace(/[.!?,]+$/, "")
    .replace(/\s+/g, " ")
    .trim();
  if (numeric) return spokenAmount(clean);
  // Preserve specific goals and detailed answers even when they include a chip label.
  if (filtered && field !== "frequency" && field !== "age" && field !== "name")
    return clean;
  if (field === "name") {
    const name = clean
      .replace(
        /^(?:(?:hi|hello|hey)(?: nemo)?[,.!]?\s+)?(?:my (?:full |first |preferred |nick)?name(?: (?:is|was|would be)|['’]s)?|i am|i['’]m|this is|(?:you can |please )?call me|i go by|people call me|it's|it is|myself)\b[\s:,.!-]*/i,
        "",
      )
      .split(
        /\s+(?:and (?:i\b|my\b)|from\b|here\b|please\b|thank you\b)|[,!;]|\.\s+(?=I\b|My\b|Thank\b)/i,
      )[0]
      .trim();
    if (/^s[. -]*a[. -]*i$/i.test(name)) return "Sai";
    if (
      !name ||
      name.split(" ").length > 6 ||
      !/^['’a-zA-Z\u00c0-\u02ff\u0300-\u1fff\u3040-\u9fff\uac00-\ud7af .-]+$/.test(
        name,
      ) ||
      /^(my name|call me|hello|hi|thank you|i am)$/i.test(name)
    )
      return;
    return name;
  }
  if (field === "age") {
    const age = clean.match(/\b\d{1,3}(?:\s*(?:-|to)\s*\d{1,3})?\b/g);
    if (age?.length === 1) return age[0];
    return spokenAmount(clean);
  }
  const value = clean.replace(
    /^i (?:am|work as|am working as) (?:an? )?|^i['’]m (?:an? )?|^my (?:job|occupation|income source|goal|biggest challenge) is (?:to )?|^i want to |^i get paid |^i work in /i,
    "",
  );
  const normalized = value.toLowerCase().replace(/[- ]+/g, " ");
  if (!/\b(not|never|don't|cannot)\b/i.test(value)) {
    if (
      field === "frequency" &&
      /\b(every two weeks|every 2 weeks|biweekly|bi weekly)\b/.test(normalized)
    )
      return "Fortnightly";
    const matches = options.filter((o) =>
      (" " + normalized + " ").includes(
        " " + o.toLowerCase().replace(/-/g, " ") + " ",
      ),
    );
    if (matches.length) return matches.sort((a, b) => b.length - a.length)[0];
  }
  return field === "frequency" ? undefined : value;
}
