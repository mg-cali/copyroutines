import { notFound, permanentRedirect } from "next/navigation";
import { getPack } from "@/lib/content";
import { categoryHref } from "@/lib/discovery";
export default async function LegacyTopic({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const pack = getPack(slug);
  if (!pack) notFound();
  permanentRedirect(categoryHref(pack));
}
