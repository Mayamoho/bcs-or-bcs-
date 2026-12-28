// Books and free pages for each subject. The board books are the base of the preliminary,
// and NCTB offers them for free. Every address was opened on 28 December 2026.
type Page = { title: string; url: string };
const nctb: Page = { title: "এনসিটিবি: বোর্ড বইয়ের পিডিএফ", url: "https://nctb.gov.bd/" };
const banglapedia: Page = { title: "বাংলাপিডিয়া", url: "https://bn.banglapedia.org/" };

export const reading: Record<string, { books: string[]; pages: Page[] }> = {
  "Bangla Language & Literature": {
    books: ["বাংলা ভাষার ব্যাকরণ ও নির্মিতি (নবম-দশম শ্রেণি)", "লাল নীল দীপাবলি, হুমায়ুন আজাদ"],
    pages: [nctb, { title: "বাংলা একাডেমির অভিধান", url: "https://accessibledictionary.gov.bd/" }, banglapedia],
  },
  "English Language & Literature": {
    books: ["English Grammar and Composition (Classes 9-10)"],
    pages: [nctb, { title: "Purdue University: English grammar", url: "https://owl.purdue.edu/owl/general_writing/grammar/index.html" }],
  },
  "Bangladesh Affairs": {
    books: ["বাংলাদেশ ও বিশ্বপরিচয় (নবম-দশম শ্রেণি)", "বাংলাদেশের ইতিহাস ও বিশ্বসভ্যতা (নবম-দশম শ্রেণি)"],
    pages: [{ title: "বাংলাদেশের সংবিধান (আইন মন্ত্রণালয়)", url: "http://bdlaws.minlaw.gov.bd/act-957.html" }, banglapedia, { title: "বাংলাদেশ পরিসংখ্যান ব্যুরো", url: "https://bbs.gov.bd/" }],
  },
  "International Affairs": {
    books: ["দৈনিক পত্রিকার আন্তর্জাতিক পাতা, প্রতিদিন ১৫ মিনিট"],
    pages: [{ title: "United Nations", url: "https://www.un.org/en" }],
  },
  "Geography, Environment & Disaster": {
    books: ["ভূগোল ও পরিবেশ (নবম-দশম শ্রেণি)"],
    pages: [nctb, { title: "দুর্যোগ ব্যবস্থাপনা অধিদপ্তর", url: "https://ddm.gov.bd/" }],
  },
  "General Science": {
    books: ["বিজ্ঞান (নবম-দশম শ্রেণি)"],
    pages: [nctb, { title: "NASA Science", url: "https://science.nasa.gov/" }],
  },
  "Computer & ICT": {
    books: ["তথ্য ও যোগাযোগ প্রযুক্তি (একাদশ-দ্বাদশ শ্রেণি)"],
    pages: [nctb],
  },
  "Mathematical Reasoning": {
    books: ["গণিত (অষ্টম ও নবম-দশম শ্রেণি)"],
    pages: [nctb, { title: "Maths Is Fun", url: "https://www.mathsisfun.com/" }],
  },
  "Mental Ability": {
    books: ["আগের বিসিএসের মানসিক দক্ষতার প্রশ্ন"],
    pages: [{ title: "Maths Is Fun: puzzles", url: "https://www.mathsisfun.com/puzzles/" }],
  },
  "Ethics & Good Governance": {
    books: ["পৌরনীতি ও সুশাসন (একাদশ-দ্বাদশ শ্রেণি)"],
    pages: [{ title: "দুর্নীতি দমন কমিশন", url: "https://acc.org.bd/" }, { title: "UN: Rule of law", url: "https://www.un.org/ruleoflaw/what-is-the-rule-of-law/" }],
  },
};
