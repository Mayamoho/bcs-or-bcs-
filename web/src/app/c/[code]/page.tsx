// Address /c/ABCD2345: the short link of a challenge that friends send each other. The page itself is
// in components/invite-page.tsx.
import type { Metadata } from "next";
import { InvitePage } from "@/components/invite-page";

export const metadata: Metadata = {
  title: "বিসিএস চ্যালেঞ্জ",
  description: "একই ১০টি প্রশ্নে বন্ধুর সঙ্গে পরীক্ষা দিন এবং স্কোর মিলিয়ে দেখুন। সময় ৬ মিনিট।", // chat apps show this below the link
  robots: { index: false }, // invitations are for friends, not for search engines
};

export default async function Page({ params }: PageProps<"/c/[code]">) {
  const { code } = await params;
  return <InvitePage code={code} />;
}
