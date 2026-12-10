import { PageHeader } from "@/components/bits";
import { ListImporter } from "@/components/ListImporter";

export default function ImportMyList() {
  return (
    <main className="px-4 pb-8">
      <PageHeader title="Import my list" back="/me" />
      <p className="-mt-1 px-1 pb-3 text-sm text-body">
        Already keep a list on Amazon or somewhere else? Bring it all in, with how many you want and your notes on sizes and colors.
      </p>
      <ListImporter target={{ kind: "me" }} whose="your wish list" doneHref="/me" doneLabel="See my list" />
    </main>
  );
}
