// Writes the 50 supplied questions into a small file for the landing page.
// Run it in the folder "web" after a change of the CSV files:  node scripts/demo-questions.mjs
import { readFileSync, writeFileSync } from "node:fs";

/** Splits CSV text into rows. Quoted fields may contain commas, quotes and line breaks. */
export function parse(text) {
  const rows = [[""]];
  let quoted = false;
  for (let i = text.charCodeAt(0) === 0xfeff ? 1 : 0; i < text.length; i++) {
    const c = text[i];
    const row = rows[rows.length - 1];
    if (quoted && c === '"' && text[i + 1] === '"') row[row.length - 1] += text[i++];
    else if (c === '"') quoted = !quoted;
    else if (c === "," && !quoted) row.push("");
    else if (c === "\n" && !quoted) rows.push([""]);
    else if (c !== "\r" || quoted) row[row.length - 1] += c;
  }
  return rows.filter((r) => r.length > 1);
}

/** Joins the dataset with our everyday examples. */
export function build(dataset, examples) {
  const example = new Map(parse(examples).slice(1));
  return parse(dataset)
    .slice(1)
    .map(([id, subject, , body, a, b, c, d, correct, explanation]) => ({ subject, body, options: { A: a, B: b, C: c, D: d }, correct, explanation, example: example.get(`markora-${id}`) }));
}

const seed = "../api/seed/";
export const fromFiles = () => build(readFileSync(seed + "MARKORA_BCS_50_MCQ_Dataset.csv", "utf8"), readFileSync(seed + "official_examples.csv", "utf8"));

if (process.argv[1]?.endsWith("demo-questions.mjs")) {
  const list = fromFiles();
  writeFileSync("src/lib/demo-questions.json", JSON.stringify(list, null, 1) + "\n");
  console.log(list.length, "questions written");
}
