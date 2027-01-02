// Run from web after npm run build. Reuse the site's local Hind Siliguri fonts.
import { chromium } from "playwright";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const books = JSON.parse(readFileSync("src/lib/lessons.json", "utf8"));
const fonts = new Set();
const root = ".next/static";
for (const file of readdirSync(root, { recursive: true }).filter(f => f.endsWith(".css"))) {
  const path = resolve(root, file);
  for (const [face] of readFileSync(path, "utf8").matchAll(/@font-face\{font-family:Hind Siliguri;[^}]+\}/g)) {
    fonts.add(face.replace(/url\(([^)]+)\)/, (_, url) =>
      "url(data:font/woff2;base64," + readFileSync(resolve(dirname(path), url)).toString("base64") + ")"));
  }
}
if (!fonts.size) throw Error("Build the web app first to load the Bengali fonts.");
const browser = await chromium.launch();
const escape = text => text.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
try {
  mkdirSync("public/study", { recursive: true });
  const page = await browser.newPage({ viewport: { width: 600, height: 850 } });
  for (const { slug, title, lessons } of Object.values(books)) {
    const sections = Object.values(lessons).map((lesson, i, list) => {
      const [name, rule, example, prompt, answer] = ["title","rule","example","prompt","answer"].map(k=>escape(lesson[k]));
      return `<section><header><b>BCS or BCS</b><span>${title}</span></header>
        <h1>${name}</h1><p>${rule}</p><aside><b>উদাহরণ</b><p>${example}</p></aside>
        <h2>নিজে চেষ্টা করুন</h2><p>${prompt}</p>
        <footer><b>উত্তর মিলিয়ে নিন</b><p>${answer}</p>
        <header>বিসিএস প্রিলিমিনারি · পড়ার নোট<span>${(i+1).toLocaleString("bn")} / ${list.length.toLocaleString("bn")}</span></header></footer></section>`;
    });
    await page.setContent(`<!doctype html><html lang="bn"><meta charset="utf-8"><title>${title}</title><style>
      ${[...fonts].join("")}
      @page { size:600px 850px; margin:0 }
      body {margin:0; font:22px/1.52 "Hind Siliguri",sans-serif;color:#171128}
      section {height:850px;box-sizing:border-box;padding:36px 40px;display:flex;flex-direction:column;break-inside:avoid}
      header {display:flex;justify-content:space-between;font-size:18px;color:#4f2bbf;border-bottom:2px solid #ded6f9;padding-bottom:12px}
      h1,h2,b{font-weight:600}h1{font-size:34px;margin:26px 0 8px}h2{font-size:23px;margin:24px 0 4px}
      p{margin:0}aside{background:#f2eeff;border-left:5px solid #6037db;padding:18px;margin-top:22px}
      footer{margin-top:auto;padding-top:22px;border-top:2px dashed #c3b6ec}
      footer header{margin-top:22px;border:0;padding:0;font-size:16px}b,h2{color:#4f2bbf}
      </style><body>${sections.join("")}</body></html>`);
    await page.evaluate(async()=>{await document.fonts.ready});
    if (await page.locator("section").evaluateAll(nodes=>nodes.some(n=>n.scrollHeight>850))) throw Error("Overflow in "+slug);
    await page.pdf({path:"public/study/"+slug+".pdf", printBackground:true, preferCSSPageSize:true, tagged:true});
  }
} finally { await browser.close(); }
