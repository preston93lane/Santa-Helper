// Helpers for sharing your people list with family.

export const firstName = (name: string) => name.trim().split(/\s+/)[0] || name;

/** The text that sends your people list to a relative */
export function shareText(link: string) {
  return `Here’s everyone on my gift list, with birthdays and phone numbers. Tap the link and you can add them all to your own Santa Helper list in one step.\n\n${link}`;
}
