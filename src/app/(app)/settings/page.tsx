import { Submit } from "@/components/Submit";
import { PageHeader } from "@/components/bits";
import { deleteOccasion, saveOccasionBudget, saveSettings, signOut } from "@/app/actions";
import { loadAppData, pickOccasion } from "@/lib/data";
import { formatDate } from "@/lib/occasions";
import { ShareMyList } from "../me/ShareMyList";

export default async function Settings({ searchParams }: PageProps<"/settings">) {
  const data = await loadAppData();
  const sp = await searchParams;
  const occ = pickOccasion(data, sp.o);
  const q = `?o=${encodeURIComponent(occ.key)}`;
  const pinLabels = [...new Set(data.occasions.map((o) => o.label))];
  const pinned = data.profile.pinned_occasion;
  // a pinned occasion that's no longer coming up (e.g. a game that's over) still shows, so saving keeps it
  if (pinned && !pinLabels.includes(pinned)) pinLabels.push(pinned);
  const pinnedValue = pinned ?? "";

  return (
    <main>
      <PageHeader title="Settings" back={`/${q}`} />
      {sp.saved && (
        <p role="status" className="mx-4 mb-3 rounded-2xl bg-lime-pale px-4 py-3 text-sm font-semibold text-accent">
          Saved
        </p>
      )}
      <form action={saveSettings} className="card mx-4 flex flex-col gap-3 p-5">
        <label className="label" htmlFor="display_name">Your name</label>
        <input id="display_name" name="display_name" className="field" defaultValue={data.profile.display_name ?? ""} maxLength={60} />
        <p className="-mt-1 text-xs text-body">Shown on wish-list texts and to people you plan with.</p>
        <label className="mt-2 flex items-start gap-3">
          <input type="checkbox" name="budget_enabled" defaultChecked={data.profile.budget_enabled} className="mt-0.5 h-5 w-5 accent-[#94dcae]" />
          <span>
            <span className="block font-semibold">Track a budget</span>
            <span className="block text-sm text-body">Set a total for each occasion and a max for each person. Spending counts down as you mark gifts bought.</span>
          </span>
        </label>
        <label className="label mt-2" htmlFor="pinned_occasion">Open the app to</label>
        <select id="pinned_occasion" name="pinned_occasion" className="field" defaultValue={pinnedValue}>
          <option value="">Whatever’s coming up next</option>
          {pinLabels.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
        <p className="-mt-1 text-xs text-body">Or tap the pin next to the occasion on the People tab.</p>
        <Submit className="btn btn-primary mt-2">Save</Submit>
      </form>

      <section className="card mx-4 mt-3 flex flex-col gap-2 p-5">
        <h2 className="font-semibold">Invite someone</h2>
        <p className="text-sm text-body">Send a link to make a free account. When they sign up, your wish list goes into their app in one tap.</p>
        <ShareMyList items={[]} invite />
      </section>

      {data.profile.budget_enabled && (
        <section className="card mx-4 mt-3 flex flex-col gap-3 p-5">
          <h2 className="font-semibold">Total budgets</h2>
          <ul className="flex flex-col gap-3">
            {data.occasions
              .filter((o) => o.kind !== "game")
              .slice(0, 6)
              .map((o) => (
                <li key={o.key}>
                  <form action={saveOccasionBudget} className="flex items-end gap-2">
                    <input type="hidden" name="occasion" value={o.key} />
                    <div className="flex flex-1 flex-col gap-1.5">
                      <label className="text-sm font-semibold" htmlFor={`b-${o.key}`}>
                        {o.label} <span className="font-normal text-body">· {formatDate(o.date)}</span>
                      </label>
                      <input id={`b-${o.key}`} name="total" className="field" inputMode="decimal" placeholder="No budget" defaultValue={data.occasionBudgets[o.key] ?? ""} />
                    </div>
                    <Submit className="btn btn-secondary">Save</Submit>
                  </form>
                </li>
              ))}
          </ul>
          <p className="text-xs text-body">Set a max for each person on their page.</p>
        </section>
      )}

      {data.custom.length > 0 && (
        <section className="card mx-4 mt-3 flex flex-col gap-2 p-5">
          <h2 className="font-semibold">Your occasions</h2>
          <ul className="flex flex-col gap-2">
            {data.custom.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-2 text-sm">
                <span>
                  {c.name} · {formatDate(c.occasion_date)}
                  {c.repeats_yearly ? " · yearly" : ""}
                </span>
                <form action={deleteOccasion}>
                  <input type="hidden" name="id" value={c.id} />
                  <Submit className="btn btn-sm text-danger">Remove</Submit>
                </form>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form action={signOut} className="mx-4 mt-3">
        <Submit className="btn btn-outline w-full">Sign out</Submit>
      </form>
    </main>
  );
}
