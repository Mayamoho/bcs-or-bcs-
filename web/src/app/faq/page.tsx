// Address /faq. The page itself is in components/faq-page.tsx.
import type { Metadata } from "next";
import { FaqPage } from "@/components/faq-page";
import { faq } from "@/lib/faq";

export const metadata: Metadata = { title: "প্রশ্ন ও উত্তর", description: "পরীক্ষা, নেগেটিভ মার্কিং, প্ল্যান আর আপনার তথ্য নিয়ে ছোট ছোট উত্তর।" };

// The same answers for search engines, which can show them below the link.
const forSearch = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.flatMap((g) => g.items).map((x) => ({ "@type": "Question", name: x.q.bn, acceptedAnswer: { "@type": "Answer", text: x.a.bn } })),
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(forSearch) }} />
      <FaqPage />
    </>
  );
}
