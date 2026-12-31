// Further reading is kept separate from evidence attached to a particular answer.
type Text = { bn: string; en: string };
type Page = Text & { url: string; matches: RegExp };
export const syllabus = "https://objectstorage.ap-dcc-gazipur-1.oraclecloud15.com/n/axvjbnqprylg/b/V2Ministry/o/office-bpsc/2024/12/be22c1ddda60414fad98b0a82080ef9a.pdf";
export const reading: Record<string, { books: string[]; prompt: Text; pages: Page[] }> = {
  "Bangla Language & Literature": {
    books: ["বাংলা ভাষার ব্যাকরণ ও নির্মিতি (নবম-দশম শ্রেণি)", "লাল নীল দীপাবলি, হুমায়ুন আজাদ"],
    prompt: { bn: "চর্যাপদে ব্যবহৃত ভাষা ও এর আবিষ্কারকের নাম মনে করুন।", en: "Recall who discovered the Charyapada and identify its language." },
    pages: [
      { bn: "চর্যাপদের ভাষা ও আবিষ্কার", en: "Charyapada and its discovery", matches: /চর্যাপদ|charyapada/i, url: "https://en.banglapedia.org/index.php/Charyapada" },
      { bn: "রবীন্দ্রনাথের নোবেল পুরস্কার", en: "Tagore’s Nobel Prize", matches: /রবীন্দ্রনাথ|গীতাঞ্জলি|Tagore/i, url: "https://www.nobelprize.org/prizes/literature/1913/tagore/facts/" },
      { bn: "বাংলা সাহিত্যের যুগবিভাগ", en: "Periods of Bangla literature", matches: /সাহিত্য|literature/i, url: "https://en.banglapedia.org/index.php/Bangla_Literature" },
    ],
  },
  "English Language & Literature": {
    books: ["English Grammar and Composition (Classes 9-10)"],
    prompt: { bn: "I have read Hamlet আর I read Hamlet yesterday বাক্য দুটিতে সময়ের পার্থক্য খেয়াল করুন।", en: "Compare “I have read Hamlet” with “I read Hamlet yesterday”. Which sentence specifies a finished time?" },
    pages: [
      { bn: "ক্রিয়ার কাল ও ব্যবহার", en: "Verb tenses with examples", matches: /tense|verb|past|perfect|present/i, url: "https://owl.purdue.edu/owl/general_writing/grammar/verb_tenses/index.html" },
      { bn: "হ্যামলেটের মূল নাটক", en: "Hamlet, by act and scene", matches: /hamlet|shakespeare|হ্যামলেট/i, url: "https://www.folger.edu/explore/shakespeares-works/hamlet/read/" },
    ],
  },
  "Bangladesh Affairs": {
    books: ["বাংলাদেশ ও বিশ্বপরিচয় (নবম-দশম শ্রেণি)", "বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা (নবম-দশম শ্রেণি)"],
    prompt: { bn: "ভাষা আন্দোলনের ঘটনাগুলো সাল অনুযায়ী সাজান। তারপর বই বন্ধ করে ঘটনাক্রম লিখুন।", en: "Put the events of the Language Movement in order. Close the article and reconstruct the timeline." },
    pages: [
      { bn: "ভাষা আন্দোলনের ঘটনাক্রম", en: "Language Movement timeline", matches: /ভাষা আন্দোলন|১৯৫২|একুশে|1952/i, url: "https://en.banglapedia.org/index.php/Language_Movement" },
      { bn: "পাহাড়পুরের বৌদ্ধবিহার", en: "Buddhist Vihara at Paharpur", matches: /পাহাড়পুর|পাহাড়পুর|সোমপুর|paharpur/i, url: "https://whc.unesco.org/en/list/322/" },
    ],
  },
  "International Affairs": {
    books: ["প্রতিদিন ১৫ মিনিট পত্রিকার আন্তর্জাতিক পাতা"],
    prompt: { bn: "জাতিসংঘ সনদের ১ ও ২ অনুচ্ছেদ পড়ে উদ্দেশ্য আর মূলনীতির পার্থক্য লিখুন।", en: "Compare Articles 1 and 2 of the UN Charter. List purposes and principles separately." },
    pages: [
      { bn: "জাতিসংঘ সনদ, পৃষ্ঠা ৪ থেকে", en: "UN Charter from page 4", matches: /জাতিসংঘ|নিরাপত্তা পরিষদ|United Nations/i, url: "https://treaties.un.org/doc/publication/unts/no%20volume/part/un_charter.pdf#page=4" },
      { bn: "আন্তর্জাতিক বিচার আদালতের গঠন", en: "Statute of the International Court of Justice", matches: /আদালত|ICJ|court/i, url: "https://www.icj-cij.org/statute" },
    ],
  },
  "Geography, Environment & Disaster": {
    books: ["ভূগোল ও পরিবেশ (নবম-দশম শ্রেণি)"],
    prompt: { bn: "ঘূর্ণিঝড়ের সময় ঝুঁকি কীভাবে বদলায়, তা বুঝতে জনবসতি ও আশ্রয়কেন্দ্রের অবস্থান বিবেচনা করুন।", en: "Compare two coastal settlements facing the same cyclone. How would access to shelters change the risk?" },
    pages: [
      { bn: "দুর্যোগের ঝুঁকি কীভাবে নির্ধারিত হয়", en: "What determines disaster risk", matches: /দুর্যোগ|ঝুঁকি|disaster|risk/i, url: "https://www.undrr.org/terminology/disaster-risk" },
      { bn: "সুন্দরবনের বাস্তুতন্ত্র", en: "The Sundarbans ecosystem", matches: /সুন্দরবন|ম্যানগ্রোভ|Sundarbans/i, url: "https://whc.unesco.org/en/list/798/" },
    ],
  },
  "General Science": {
    books: ["বিজ্ঞান (নবম-দশম শ্রেণি)"],
    prompt: { bn: "সালোকসংশ্লেষণে উদ্ভিদ কী গ্রহণ করে আর কী তৈরি করে, দুই কলামে লিখুন।", en: "List the inputs and products of photosynthesis in two columns." },
    pages: [
      { bn: "সালোকসংশ্লেষণের ধাপ", en: "Photosynthesis explained", matches: /সালোকসংশ্লেষ|photosynthesis/i, url: "https://openstax.org/books/biology-2e/pages/8-1-overview-of-photosynthesis" },
      { bn: "সৌরজগতের গ্রহ ও উপগ্রহ", en: "Solar system facts", matches: /গ্রহ|সৌর|চাঁদ|planet/i, url: "https://science.nasa.gov/solar-system/facts/" },
      { bn: "মঙ্গল গ্রহের বৈশিষ্ট্য", en: "Mars facts", matches: /মঙ্গল|Mars/i, url: "https://science.nasa.gov/mars/facts/" },
    ],
  },
  "Computer & ICT": {
    books: ["তথ্য ও যোগাযোগ প্রযুক্তি (একাদশ-দ্বাদশ শ্রেণি)"],
    prompt: { bn: "ব্রাউজারে একটি ঠিকানা লিখলে সার্ভার থেকে পেজটি কীভাবে আসে, ধাপে ধাপে বলুন।", en: "Trace a web request from your browser to a server and back." },
    pages: [
      { bn: "ইন্টারনেট কীভাবে কাজ করে", en: "How the internet works", matches: /ইন্টারনেট|নেটওয়ার্ক|Internet|network/i, url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Howto/Web_mechanics/How_does_the_Internet_work" },
      { bn: "HTTP অনুরোধ ও উত্তর", en: "HTTP requests and responses", matches: /HTTP|ওয়েব|web/i, url: "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Overview" },
      { bn: "বাইনারি সংখ্যা ও তথ্যের প্রকাশ", en: "Binary and data representation", matches: /বাইনারি|বিট|binary|bit/i, url: "https://cs50.harvard.edu/x/2025/notes/0/" },
    ],
  },
  "Mathematical Reasoning": {
    books: ["গণিত (অষ্টম ও নবম-দশম শ্রেণি)"],
    prompt: { bn: "৮০-এর ১৫% বের করতে আগে ১০% ও ৫% বের করুন। দুটো যোগ করলে পাবেন ১২।", en: "Find 15% of 80 by adding 10% and 5%. Check that 8 + 4 gives 12." },
    pages: [
      { bn: "শতকরা হিসাব", en: "Percentages", matches: /%|শতকরা|শতাংশ|percent/i, url: "https://www.mathsisfun.com/percentage.html" },
      { bn: "দ্বিঘাত সমীকরণ", en: "Quadratic equations", matches: /দ্বিঘাত|quadratic/i, url: "https://www.mathsisfun.com/algebra/quadratic-equation.html" },
      { bn: "ত্রিভুজের প্রকারভেদ", en: "Types of triangles", matches: /ত্রিভুজ|triangle/i, url: "https://www.mathsisfun.com/triangle.html" },
    ],
  },
  "Mental Ability": {
    books: ["বিগত বিসিএসের মানসিক দক্ষতার প্রশ্ন"],
    prompt: { bn: "২, ৫, ১১, ২৩ ধারায় প্রতিটি সংখ্যাকে দ্বিগুণ করে ১ যোগ করা হয়েছে। পরের সংখ্যা কত?", en: "In 2, 5, 11, 23 each term doubles the previous one and adds one. Find the next term." },
    pages: [
      { bn: "সংখ্যার ধারায় নিয়ম খোঁজা", en: "Number sequences", matches: /ধারা|sequence/i, url: "https://www.mathsisfun.com/algebra/sequences-series.html" },
      { bn: "ভেনচিত্রে সেটের সম্পর্ক", en: "Sets and Venn diagrams", matches: /সেট|ভেন|Venn/i, url: "https://www.mathsisfun.com/sets/venn-diagrams.html" },
    ],
  },
  "Ethics & Good Governance": {
    books: ["পৌরনীতি ও সুশাসন (একাদশ-দ্বাদশ শ্রেণি)"],
    prompt: { bn: "একটি সরকারি সিদ্ধান্তের তথ্য প্রকাশ আর সেই সিদ্ধান্তের জবাবদিহির মধ্যে পার্থক্য কী? একটি উদাহরণ দিন।", en: "How does publishing a decision differ from being accountable for it? Give one example." },
    pages: [
      { bn: "সুশাসন ও উন্নয়ন", en: "Good governance and development", matches: /সুশাসন|জবাবদিহি|governance/i, url: "https://www.unescap.org/sites/default/files/Governance.pdf" },
      { bn: "দুর্নীতিবিরোধী জাতিসংঘ সনদ", en: "UN Convention against Corruption", matches: /দুর্নীতি|corruption/i, url: "https://www.unodc.org/unodc/en/corruption/uncac.html" },
      { bn: "শিশু অধিকার সনদ", en: "Convention on the Rights of the Child", matches: /শিশু|child/i, url: "https://www.unicef.org/child-rights-convention/convention-text" },
    ],
  },
};

export function resourceTitle(page: Page, lang: "bn" | "en") {
  const host = new URL(page.url).hostname.replace(/^www\./, "");
  return page[lang] + " · " + host + (page.url.includes(".pdf") ? " (PDF)" : "");
}
