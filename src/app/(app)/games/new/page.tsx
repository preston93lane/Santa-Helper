import { Submit } from "@/components/Submit";
import { PageHeader } from "@/components/bits";
import { GameFields } from "@/components/GameFields";
import { saveGame } from "@/app/actions";

export default function NewGame() {
  return (
    <main>
      <PageHeader title="Add game" back="/" />
      <form action={saveGame} className="card mx-4 flex flex-col gap-3 p-5">
        <GameFields />
        <Submit className="btn btn-primary mt-2">Save game</Submit>
      </form>
    </main>
  );
}
