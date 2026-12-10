// Helpers for the family sign-up link and for sharing your people list.

export type DayPick = { month: number | null; day: number | null; year: number | null };
export type SignupPerson = { name: string; phone: string; birthday: DayPick; anniversary: DayPick };
export type SignupRow = { name: string; phone: string | null; birthday: string | null; anniversary: string | null };

/** Month + day (+ optional year) to YYYY-MM-DD. No year is stored as 2000, like the rest of the app. */
export function dayPickToISO(p: DayPick | null | undefined): string | null {
  if (!p || !p.month || !p.day) return null;
  const year = p.year && p.year >= 1900 && p.year <= 2100 ? p.year : 2000;
  const d = new Date(Date.UTC(year, p.month - 1, p.day));
  if (d.getUTCMonth() !== p.month - 1 || d.getUTCDate() !== p.day) return null;
  return `${year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function cleanSignup(people: SignupPerson[]): SignupRow[] {
  return (Array.isArray(people) ? people : [])
    .slice(0, 12)
    .map((p) => ({
      name: String(p?.name ?? "").trim().replace(/\s+/g, " ").slice(0, 80),
      phone: String(p?.phone ?? "").replace(/[^\d+]/g, "").slice(0, 30) || null,
      birthday: dayPickToISO(p?.birthday),
      anniversary: dayPickToISO(p?.anniversary),
    }))
    .filter((p) => p.name);
}

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/** The text for the family group chat */
export function signupText(link: string) {
  return `Hi everyone! I’m keeping track of birthdays and Christmas gifts this year. Could you tap this link and add your birthday and phone number (and your kids’ too)? It takes about a minute and you don’t need an app or an account.\n\n${link}`;
}

/** The text that sends your people list to a relative */
export function shareText(link: string) {
  return `Here’s everyone on my gift list, with birthdays and phone numbers. Tap the link and you can add them all to your own Santa Helper list in one step.\n\n${link}`;
}
