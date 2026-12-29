// Address /c/ABCD2345: the short link of a challenge that friends send each other. The page itself is
// in components/invite-page.tsx.
import type { Metadata } from "next";
import { InvitePage } from "@/components/invite-page";

export const metadata: Metadata = {
  title: "একটি চ্যালেঞ্জ",
  description: "ছয় মিনিটে দশটি বিসিএস প্রশ্ন। বন্ধুকে হারাতে পারবেন?", // chat apps show this below the link
  robots: { index: false }, // invitations are for friends, not for search engines
};

export default async function Page({ params }: PageProps<"/c/[code]">) {
  const { code } = await params;
  return <InvitePage code={code} />;
}
