import type { Routine } from "@/lib/content";
type QA = { q: string; a: string };
export function routineFaq(r: Routine): QA[] {
  const items: QA[] = [{
    q: "What should I check in the answer?",
    a: "Review the result before acting. Check dates, quantities and sources against the originals. Missing access or incomplete results should be reported as missing, not treated as an empty inbox or calendar.",
  }];
  if (/read-only by default/i.test(r.prompt)) items.push({
    q: "Can it change my accounts?",
    a: r.slug === "quick-reply-drafts" ? "Quick Reply Drafts can save unsent Gmail drafts where supported, which changes your mailbox. Approve that only if you want it and review drafts yourself. It must never send them. Prompt rules do not enforce account permissions." : "Read the task text and check your assistant's permissions. Saving a draft or adding a calendar event changes your account. The instructions require approval for actions such as sending or deleting; prompt rules do not enforce permissions.",
  });
  return items;
}
export function RoutineFaq({ items }: { items: QA[] }) {
  return <div className="box faq"><h2>Using the result</h2>{items.map(item => <details key={item.q}><summary>{item.q}</summary><p>{item.a}</p></details>)}</div>;
}
export function faqJsonLd(items: QA[]) {
  return { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: items.map(item => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })) };
}
