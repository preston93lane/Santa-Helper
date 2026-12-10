import { notFound } from "next/navigation";
import { PageHeader } from "@/components/bits";
import { ListImporter } from "@/components/ListImporter";
import { loadAppData } from "@/lib/data";

export default async function ImportListForPerson({ params }: PageProps<"/people/[id]/import-list">) {
  const { id } = await params;
  const data = await loadAppData();
  const r = data.recipients.find((x) => x.id === id);
  if (!r) notFound();
  return (
    <main className="px-4 pb-8">
      <PageHeader title="Import a list" back={`/people/${r.id}`} />
      <p className="-mt-1 px-1 pb-3 text-sm text-body">
        Bring in a whole list for {r.name}, like their Amazon wish list. You can check each item before it’s added to your ideas. Anything wanted more than once stays on the list after someone buys one.
      </p>
      <ListImporter target={{ kind: "person", recipientId: r.id }} whose={`${r.name}’s ideas`} doneHref={`/people/${r.id}`} doneLabel={`Back to ${r.name}`} />
    </main>
  );
}
