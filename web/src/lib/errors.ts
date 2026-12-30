// The API writes its messages in English. This file holds the ones a learner can meet in Bangla.
// errors.test.ts checks that each one still exists in the API.
export const messages: Record<string, string> = {
  // this app, when the server cannot be reached
  "No connection. Check your internet and try again.": "ইন্টারনেট সংযোগ নেই। সংযোগ ফিরলে আবার চেষ্টা করুন।",
  "The server is not answering. Please try again in a moment.": "সার্ভার থেকে সাড়া পাওয়া যাচ্ছে না। একটু পর আবার চেষ্টা করুন।",
  "Something went wrong. Please try again.": "কোনো সমস্যা হয়েছে। আবার চেষ্টা করুন।",
  "Choose 1 to 100 questions.": "১ থেকে ১০০টির মধ্যে প্রশ্নসংখ্যা বেছে নিন।",
  "Choose 1 to 200 questions or use the default.": "১ থেকে ২০০টির মধ্যে প্রশ্নসংখ্যা বেছে নিন।",
  "Choose topics with questions from this subject.": "এই বিষয়ের যে অধ্যায়গুলোতে প্রশ্ন আছে, সেখান থেকে বেছে নিন।",
  "Choose fewer questions or add more topics.": "প্রশ্নসংখ্যা কমিয়ে দিন বা আরও অধ্যায় বেছে নিন।",
  // every page
  "Something went wrong on our side. Please try again.": "সার্ভারে সমস্যা হয়েছে। আবার চেষ্টা করুন।",
  "Please check the highlighted fields.": "চিহ্নিত ঘরগুলো ঠিক করে আবার চেষ্টা করুন।",
  "Please log in.": "এই পেজ দেখতে লগইন করুন।",
  "Your session has expired. Please log in again.": "আপনার লগইনের মেয়াদ শেষ হয়েছে। আবার লগইন করুন।",
  "Too many attempts. Please wait a few minutes and try again.": "অনেকবার চেষ্টা করা হয়েছে। কয়েক মিনিট পর আবার চেষ্টা করুন।",
  "You do not have permission to do this.": "এই কাজটি করার অনুমতি আপনার নেই।",
  // account
  "The email or password is not correct.": "ইমেইল বা পাসওয়ার্ড সঠিক নয়।",
  "An account with this email already exists. Try logging in.": "এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে। লগইন করুন।",
  "This account is suspended. Please contact support.": "এই অ্যাকাউন্টটি বন্ধ রাখা হয়েছে। সাপোর্টে যোগাযোগ করুন।",
  "This is a shared test account, so its password and access cannot be changed. Create your own account to try this.": "এটি সবার জন্য একটি টেস্ট অ্যাকাউন্ট, তাই পাসওয়ার্ড পরিবর্তন করা যাবে না। নিজের অ্যাকাউন্ট খুলে চেষ্টা করুন।",
  "This is not your current password.": "বর্তমান পাসওয়ার্ডটি সঠিক নয়।",
  "Enter a name with 2 to 100 characters.": "২ থেকে ১০০ অক্ষরের মধ্যে আপনার নাম লিখুন।",
  "Enter a valid email address.": "সঠিক ইমেইল লিখুন।",
  "Use 8 to 72 characters with at least one letter and one number.": "পাসওয়ার্ডে ৮ থেকে ৭২টি অক্ষর দিন, যার মধ্যে অন্তত একটি ইংরেজি অক্ষর ও একটি সংখ্যা থাকবে।",
  "Choose a BCS batch between 40 and 99.": "৪০ থেকে ৯৯-এর মধ্যে একটি বিসিএস বেছে নিন।",
  "Choose 15 to 600 minutes.": "১৫ থেকে ৬০০ মিনিটের মধ্যে লিখুন।",
  "Choose 40 to 200 marks.": "৪০ থেকে ২০০ নম্বরের মধ্যে লিখুন।",
  "Choose a day in the next five years, or leave it empty.": "আগামী পাঁচ বছরের মধ্যে একটি তারিখ দিন অথবা ঘরটি খালি রাখুন।",
  // plans and payment
  "We do not know this code.": "কুপন কোডটি সঠিক নয়।",
  "This partner code is no longer available. Please start the checkout again.": "এই কুপন কোডের মেয়াদ শেষ। আবার চেকআউট শুরু করুন।",
  "This plan is not available.": "এই প্যাকেজটি এখন চালু নেই।",
  "Choose bKash, Nagad or card.": "বিকাশ, নগদ বা কার্ড বেছে নিন।",
  // exams
  "Another exam of this kind is still running. Finish it first.": "এই ধরনের একটি পরীক্ষা এখনো চলছে। আগে সেটি শেষ করুন।",
  "This exam has ended, so answers can no longer change.": "পরীক্ষাটি শেষ হয়ে গেছে, তাই উত্তর আর পরিবর্তন করা যাবে না।",
  "There are no questions for this choice yet.": "এই সিলেকশনে এখনো কোনো প্রশ্ন নেই।",
  "The question bank changed just now. Please start again.": "প্রশ্নব্যাংক এইমাত্র আপডেট হয়েছে। আবার শুরু করুন।",
  "Your Mistake Vault has nothing to retry. Take an exam first.": "আপনার Mistake Vault-এ এখনো কোনো প্রশ্ন নেই। আগে একটি পরীক্ষা দিন।",
  // challenges
  "This challenge is over. Make a new one and send it back.": "এই চ্যালেঞ্জের মেয়াদ শেষ। নতুন একটি চ্যালেঞ্জ তৈরি করে পাঠান।",
  "You have made many challenges today. Please play the open ones first.": "আজ অনেকগুলো চ্যালেঞ্জ তৈরি করেছেন। আগে চলমান চ্যালেঞ্জগুলোর পরীক্ষা দিন।",
  // coach
  "Answer at least 10 questions first, so the coach has something to work with.": "আগে অন্তত ১০টি প্রশ্নের উত্তর দিন। আপনার রেজাল্ট দেখেই AI Coach প্ল্যান তৈরি করে।",
  "The AI Coach is part of Pro.": "AI Coach শুধু Pro প্যাকেজে পাওয়া যায়।",
  "You answered this question correctly.": "এই প্রশ্নের উত্তর আপনি সঠিক দিয়েছেন।",
};

// Messages with a number or a name inside. $1 and $2 are the parts in brackets.
export const patterns: [RegExp, string][] = [
  [/^(.+): the Free plan includes (\d+) a day\. .*$/, "আজকের ফ্রি লিমিট শেষ ($1: দিনে $2টি)। রাত ১২টার পর আবার দিতে পারবেন অথবা Pro প্যাকেজে যতবার খুশি অনুশীলন করুন।"],
  [/^You reached today's limit of (\d+) for (.+)\. .*$/, "আজকের লিমিট শেষ ($2: দিনে $1টি)। রাত ১২টার পর আবার দিতে পারবেন।"],
  [/^On the Free plan a custom quiz can have up to (\d+) questions\.$/, "ফ্রি প্যাকেজে কাস্টম কুইজে সর্বোচ্চ $1টি প্রশ্ন দেওয়া যায়।"],
  [/^A custom quiz can have (\d+) to (\d+) questions\.$/, "কাস্টম কুইজে $1 থেকে $2টি প্রশ্ন দেওয়া যায়।"],
  [/^Write a question with 3 to (\d+) characters\.$/, "৩ থেকে $1 অক্ষরের মধ্যে প্রশ্নটি লিখুন।"],
  [/^This (.+) was not found\.$/, "দুঃখিত, এটি খুঁজে পাওয়া যায়নি। লিংকটি ঠিক আছে কি না দেখুন।"],
];

const bangla = (text: string) => text.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[+d]);

/** The Bangla version of a message, or the message itself when there is none. */
export function inBangla(message: string): string {
  const known = messages[message];
  if (known) return known;
  for (const [pattern, text] of patterns) {
    const m = pattern.exec(message);
    if (m) return text.replace(/\$(\d)/g, (_, i) => bangla(m[+i]));
  }
  return message;
}
