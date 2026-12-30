// Things that belong to Bangladesh: the Bangla calendar, the metro line and the daily reading.

const months = ["বৈশাখ", "জ্যৈষ্ঠ", "আষাঢ়", "শ্রাবণ", "ভাদ্র", "আশ্বিন", "কার্তিক", "অগ্রহায়ণ", "পৌষ", "মাঘ", "ফাল্গুন", "চৈত্র"];
const monthsEn = ["Boishakh", "Joishtho", "Asharh", "Srabon", "Bhadro", "Ashwin", "Kartik", "Ogrohayon", "Poush", "Magh", "Falgun", "Choitro"];

/** The date in the calendar of Bangladesh (since 2019: six months of 31 days, then 30, Falgun 29 or 30). */
export function banglaDate(iso: string): { day: number; month: number; year: number; name: string; nameEn: string } {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const date = Date.UTC(y, m - 1, d);
  const start = date >= Date.UTC(y, 3, 14) ? y : y - 1; // Pohela Boishakh is on 14 April
  const leap = new Date(Date.UTC(start + 1, 1, 29)).getUTCMonth() === 1; // the following February has 29 days
  const lengths = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, leap ? 30 : 29, 30];
  let left = Math.round((date - Date.UTC(start, 3, 14)) / 86_400_000);
  let month = 0;
  while (left >= lengths[month]) left -= lengths[month++];
  return { day: left + 1, month, year: start - 593, name: months[month], nameEn: monthsEn[month] };
}

/** The stations of Dhaka's metro line 6 from north to south. Each one stands for ten marks. */
export const stations: { bn: string; en: string }[] = [
  { bn: "উত্তরা উত্তর", en: "Uttara North" },
  { bn: "উত্তরা সেন্টার", en: "Uttara Center" },
  { bn: "উত্তরা দক্ষিণ", en: "Uttara South" },
  { bn: "পল্লবী", en: "Pallabi" },
  { bn: "মিরপুর ১১", en: "Mirpur 11" },
  { bn: "মিরপুর ১০", en: "Mirpur 10" },
  { bn: "কাজীপাড়া", en: "Kazipara" },
  { bn: "শেওড়াপাড়া", en: "Shewrapara" },
  { bn: "আগারগাঁও", en: "Agargaon" },
  { bn: "বিজয় সরণি", en: "Bijoy Sarani" },
  { bn: "ফার্মগেট", en: "Farmgate" },
  { bn: "কারওয়ান বাজার", en: "Karwan Bazar" },
  { bn: "শাহবাগ", en: "Shahbagh" },
  { bn: "ঢাকা বিশ্ববিদ্যালয়", en: "Dhaka University" },
  { bn: "বাংলাদেশ সচিবালয়", en: "Bangladesh Secretariat" },
  { bn: "মতিঝিল", en: "Motijheel" },
];

/** The station that a score out of 200 has reached. */
export const stationOf = (score: number) => Math.min(Math.max(Math.floor(score / 10), 0), stations.length - 1);

// Short excerpts in their original language. Keep the work with each attribution.
const sayings = [
  {
    bn: ["চিত্ত যেথা ভয়শূন্য, উচ্চ যেথা শির", "রবীন্দ্রনাথ ঠাকুর, নৈবেদ্য ৭২"],
    en: ["Reading maketh a full man, conference a ready man, and writing an exact man.", "Francis Bacon, Of Studies"],
  },
  {
    bn: ["দশে মিলে করি কাজ, হারি জিতি নাহি লাজ।", "বাংলা প্রবাদ"],
    en: ["Many hands make light work.", "English proverb"],
  },
  {
    bn: ["সকলের তরে সকলে আমরা, প্রত্যেকে আমরা পরের তরে।", "কামিনী রায়, সুখ"],
    en: ["No man is an island, entire of itself.", "John Donne, Meditation XVII"],
  },
  {
    bn: ["সময়ের এক ফোঁড়, অসময়ের দশ ফোঁড়।", "বাংলা প্রবাদ"],
    en: ["A stitch in time saves nine.", "English proverb"],
  },
  {
    bn: ["আমাদের দেশে হবে সেই ছেলে কবে, কথায় না বড় হয়ে কাজে বড় হবে?", "কুসুমকুমারী দাশ, আদর্শ ছেলে"],
    en: ["Well done is better than well said.", "Benjamin Franklin, Poor Richard’s Almanack"],
  },
  {
    bn: ["এক হাতে তালি বাজে না।", "বাংলা প্রবাদ"],
    en: ["Two heads are better than one.", "English proverb"],
  },
  {
    bn: ["বিশ্বজোড়া পাঠশালা মোর, সবার আমি ছাত্র।", "সুনির্মল বসু, সবার আমি ছাত্র"],
    en: ["The Child is father of the Man.", "William Wordsworth, My Heart Leaps Up"],
  },
  {
    bn: ["যত গর্জে তত বর্ষে না।", "বাংলা প্রবাদ"],
    en: ["Actions speak louder than words.", "English proverb"],
  },
  {
    bn: ["হে বঙ্গ, ভাণ্ডারে তব বিবিধ রতন", "মাইকেল মধুসূদন দত্ত, বঙ্গভাষা"],
    en: ["This above all: to thine own self be true", "William Shakespeare, Hamlet"],
  },
  {
    bn: ["অতি লোভে তাঁতি নষ্ট।", "বাংলা প্রবাদ"],
    en: ["Look before you leap.", "English proverb"],
  },
  {
    bn: ["জীবে প্রেম করে যেই জন, সেই জন সেবিছে ঈশ্বর।", "স্বামী বিবেকানন্দ, সখার প্রতি"],
    en: ["A person may be proud without being vain.", "Jane Austen, Pride and Prejudice"],
  },
  {
    bn: ["একতাই বল।", "বাংলা প্রবাদ"],
    en: ["United we stand, divided we fall.", "English proverb"],
  },
  {
    bn: ["মহাজ্ঞানী মহাজন যে পথে করে গমন\nহয়েছেন প্রাতঃ স্মরণীয়", "হেমচন্দ্র বন্দ্যোপাধ্যায়, জীবন সঙ্গীত"],
    en: ["It was the best of times, it was the worst of times", "Charles Dickens, A Tale of Two Cities"],
  },
  {
    bn: ["নাচতে না জানলে উঠান বাঁকা।", "বাংলা প্রবাদ"],
    en: ["A bad workman blames his tools.", "English proverb"],
  },
] as const;

/** The caller supplies the calendar date in Dhaka. */
export function sayingOf(day: string) {
  const index = Math.floor(Date.parse(day) / 86_400_000);
  return sayings[((index % sayings.length) + sayings.length) % sayings.length];
}
