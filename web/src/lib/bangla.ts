// Things that belong to Bangladesh: the Bangla calendar, the metro line and a proverb for each day.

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
  { bn: "আগারগাঁও", en: "Agargaon" }, // the Public Service Commission is here
  { bn: "বিজয় সরণি", en: "Bijoy Sarani" },
  { bn: "ফার্মগেট", en: "Farmgate" },
  { bn: "কারওয়ান বাজার", en: "Karwan Bazar" },
  { bn: "শাহবাগ", en: "Shahbagh" },
  { bn: "ঢাকা বিশ্ববিদ্যালয়", en: "Dhaka University" },
  { bn: "বাংলাদেশ সচিবালয়", en: "Bangladesh Secretariat" }, // where a cadre officer may work one day
  { bn: "মতিঝিল", en: "Motijheel" },
];
export const PSC = 8;
export const GOAL = 14;

/** The station that a score out of 200 has reached. */
export const stationOf = (score: number) => Math.min(Math.max(Math.floor(score / 10), 0), stations.length - 1);

/** Proverbs and idioms. They cheer up, and the Bangla paper asks for them. */
const sayings: { bn: string; meaning: string; en: string }[] = [
  { bn: "বিন্দু বিন্দু জলে সিন্ধু", meaning: "অল্প অল্প জমেই বড় কিছু হয়।", en: "Drop by drop the sea is filled." },
  { bn: "গাইতে গাইতে গায়েন, বাজাতে বাজাতে বায়েন", meaning: "চর্চা করতে করতেই দক্ষতা আসে।", en: "Practice makes perfect." },
  { bn: "কষ্ট না করলে কেষ্ট মেলে না", meaning: "পরিশ্রম ছাড়া সাফল্য আসে না।", en: "No pain, no gain." },
  { bn: "সবুরে মেওয়া ফলে", meaning: "ধৈর্য ধরলে ভালো ফল পাওয়া যায়।", en: "Patience bears sweet fruit." },
  { bn: "যেখানে বাঘের ভয়, সেখানেই সন্ধ্যা হয়", meaning: "যে বিপদের ভয়, সেটিই সামনে আসে। তাই দুর্বল বিষয়টি আগে ধরুন।", en: "What you fear comes up first, so start with your weakest subject." },
  { bn: "এক মাঘে শীত যায় না", meaning: "বিপদ একবার এসেই শেষ হয় না।", en: "One winter is not the last one." },
  { bn: "ধরি মাছ না ছুঁই পানি", meaning: "ঝুঁকি এড়িয়ে কাজ হাসিল করা।", en: "To get the fish without touching the water." },
  { bn: "চোর পালালে বুদ্ধি বাড়ে", meaning: "সময় চলে গেলে বুদ্ধি আসে। তাই ভুলগুলো পরীক্ষার আগেই দেখুন।", en: "Wisdom comes after the thief has gone, so look at your mistakes before the exam." },
  { bn: "দশে মিলে করি কাজ, হারি জিতি নাহি লাজ", meaning: "একসঙ্গে কাজ করলে হার-জিতে লজ্জা নেই।", en: "Work done together brings no shame, win or lose." },
  { bn: "তিলকে তাল করা", meaning: "সামান্য বিষয়কে বড় করে দেখা।", en: "To make a mountain out of a molehill." },
  { bn: "হাতের পাঁচ", meaning: "শেষ সম্বল।", en: "The last thing one can rely on." },
  { bn: "কূপমণ্ডূক", meaning: "সীমাবদ্ধ জ্ঞানের মানুষ।", en: "A frog in the well: someone with narrow knowledge." },
  { bn: "উলুবনে মুক্তা ছড়ানো", meaning: "অপাত্রে মূল্যবান কিছু দেওয়া।", en: "To cast pearls before swine." },
];

/** Another saying every day, the same one for everybody. */
export const sayingOf = (iso: string) => sayings[Math.floor(Date.parse(iso.slice(0, 10)) / 86_400_000) % sayings.length];
