// Address /admin/results/ID. The page itself is OneResult in components/admin/results.tsx.
import { OneResult } from "@/components/admin/results";

export default async function Page({ params }: PageProps<"/admin/results/[id]">) {
  const { id } = await params;
  return <OneResult id={id} />;
}
