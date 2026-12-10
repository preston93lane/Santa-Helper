import type { ReactNode } from "react";

// A picture-style walkthrough of the iPhone Contacts app: each step has a tiny drawing of the
// screen with the thing to tap circled, so it can be followed without knowing the jargon.

const BLUE = "#0a84ff";

function Screen({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="w-full max-w-[220px] shrink-0 overflow-hidden rounded-[14px] border border-black/10 bg-[#f2f2f7] p-2 text-[11px] leading-tight text-[#1c1c1e] shadow-sm">
      {children}
    </div>
  );
}
const Tap = ({ children }: { children: ReactNode }) => (
  <span className="rounded-full px-1.5 py-0.5 font-semibold ring-2 ring-[#ff9f0a]" style={{ color: BLUE }}>
    {children}
  </span>
);
const Row = ({ children, check }: { children: ReactNode; check?: boolean }) => (
  <div className="flex items-center justify-between border-b border-black/5 bg-white px-2 py-1 last:border-0">
    <span>{children}</span>
    {check != null && <span style={{ color: check ? BLUE : "#c7c7cc" }}>{check ? "●" : "○"}</span>}
  </div>
);
const Toggle = ({ on }: { on: boolean }) => (
  <span className={`inline-block h-3 w-5 rounded-full p-[1px] ${on ? "bg-[#34c759]" : "bg-[#e5e5ea]"}`}>
    <span className={`block h-2.5 w-2.5 rounded-full bg-white ${on ? "ml-auto" : ""}`} />
  </span>
);

const steps: { text: ReactNode; screen: ReactNode }[] = [
  {
    text: (
      <>
        Open the <b>Contacts</b> app and tap <b>Lists</b> in the top-left corner.
      </>
    ),
    screen: (
      <>
        <div className="mb-1.5 flex justify-between">
          <Tap>‹ Lists</Tap>
          <span style={{ color: BLUE }}>+</span>
        </div>
        <div className="mb-1 text-[15px] font-bold">Contacts</div>
        <div className="overflow-hidden rounded-lg">
          <Row>Aunt Mary</Row>
          <Row>Grandpa Joe</Row>
        </div>
      </>
    ),
  },
  {
    text: (
      <>
        Tap <b>Add List</b> in the top-right corner, type <b>Christmas</b>, and tap the new list to open it.
      </>
    ),
    screen: (
      <>
        <div className="mb-1.5 flex justify-end">
          <Tap>Add List</Tap>
        </div>
        <div className="mb-1 text-[15px] font-bold">Lists</div>
        <div className="overflow-hidden rounded-lg">
          <Row>All Contacts</Row>
          <Row>
            <span className="font-semibold">Christmas</span>
            <span className="ml-0.5 animate-pulse">|</span>
          </Row>
        </div>
      </>
    ),
  },
  {
    text: (
      <>
        Tap <b>Add Contacts</b>, tick everyone you buy for, then tap <b>Done</b>.
      </>
    ),
    screen: (
      <>
        <div className="mb-1.5 flex justify-between">
          <span style={{ color: BLUE }}>Cancel</span>
          <Tap>Done</Tap>
        </div>
        <div className="overflow-hidden rounded-lg">
          <Row check>Aunt Mary</Row>
          <Row check>Grandpa Joe</Row>
          <Row check={false}>Plumber</Row>
        </div>
      </>
    ),
  },
  {
    text: (
      <>
        Go back to <b>Lists</b>. Press and hold <b>Christmas</b> until a menu pops up, then tap <b>Export</b>.
      </>
    ),
    screen: (
      <>
        <div className="mb-1 overflow-hidden rounded-lg">
          <Row>
            <span className="font-semibold">Christmas</span>
          </Row>
        </div>
        <div className="ml-6 overflow-hidden rounded-lg shadow-md">
          <Row>Rename</Row>
          <Row>
            <Tap>Export</Tap>
          </Row>
          <Row>
            <span className="text-[#ff3b30]">Delete List</span>
          </Row>
        </div>
      </>
    ),
  },
  {
    text: (
      <>
        Make sure <b>Birthday</b> and <b>Photo</b> are switched on (green), then tap <b>Done</b>.
      </>
    ),
    screen: (
      <>
        <div className="mb-1.5 flex justify-end">
          <Tap>Done</Tap>
        </div>
        <div className="overflow-hidden rounded-lg">
          <div className="flex items-center justify-between bg-white px-2 py-1">
            Birthday <Toggle on />
          </div>
          <div className="flex items-center justify-between bg-white px-2 py-1">
            Photo <Toggle on />
          </div>
          <div className="flex items-center justify-between bg-white px-2 py-1">
            Notes <Toggle on={false} />
          </div>
        </div>
      </>
    ),
  },
  {
    text: (
      <>
        Tap <b>Save to Files</b>, then <b>Save</b>.
      </>
    ),
    screen: (
      <>
        <div className="mb-1 text-center font-semibold">Christmas.vcf</div>
        <div className="overflow-hidden rounded-lg">
          <Row>Copy</Row>
          <Row>
            <Tap>Save to Files</Tap>
          </Row>
          <Row>Print</Row>
        </div>
      </>
    ),
  },
  {
    text: (
      <>
        Come back to Santa Helper, tap <b>Choose contact file</b> at the top of this page, and pick <b>Christmas</b>. Everyone comes in at once, with their birthdays and photos.
      </>
    ),
    screen: (
      <div className="flex flex-col items-center gap-1 py-1">
        <span className="rounded-full bg-[#1f3d2c] px-3 py-1 font-semibold text-[#b9ecca] ring-2 ring-[#ff9f0a]">Choose contact file</span>
        <span className="text-[10px] text-[#6c6c70]">then tap Christmas.vcf</span>
      </div>
    ),
  },
];

export function IphoneGuide() {
  return (
    <ol className="flex flex-col gap-3">
      {steps.map((s, i) => (
        <li key={i} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-start gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tonal text-sm font-bold text-tonal-ink">{i + 1}</span>
            <p className="pt-0.5 text-[15px] leading-snug">{s.text}</p>
          </div>
          <div className="flex justify-center pl-10 sm:pl-0">
            <Screen>{s.screen}</Screen>
          </div>
        </li>
      ))}
    </ol>
  );
}
