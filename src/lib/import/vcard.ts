// Reads .vcf contact files (vCard 2.1, 3.0 and 4.0) as shared from iPhone, Android, Google or Outlook.

export type ImportedContact = {
  name: string;
  phone: string | null;
  birthday: string | null; // YYYY-MM-DD (year 2000 when the card has no year)
  anniversary: string | null;
  photo: string | null; // data: URL straight from the card (full size; shrunk before saving)
};

type Prop = { group: string | null; name: string; params: Record<string, string[]>; value: string };

/** Undo line folding: a line starting with a space or tab continues the previous one. Quoted-printable soft breaks end in "=". */
function unfold(text: string) {
  const raw = text.replace(/\r\n?/g, "\n").split("\n");
  const out: string[] = [];
  for (const line of raw) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && out.length) out[out.length - 1] += line.slice(1);
    else if (out.length && /QUOTED-PRINTABLE/i.test(out[out.length - 1]) && out[out.length - 1].endsWith("=")) out[out.length - 1] = out[out.length - 1].slice(0, -1) + line;
    else out.push(line);
  }
  return out;
}

function decodeQP(s: string) {
  const bytes: number[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "=" && /^[0-9A-F]{2}$/i.test(s.slice(i + 1, i + 3))) {
      bytes.push(parseInt(s.slice(i + 1, i + 3), 16));
      i += 2;
    } else bytes.push(s.charCodeAt(i));
  }
  try {
    return new TextDecoder().decode(new Uint8Array(bytes));
  } catch {
    return s;
  }
}

const unescapeText = (s: string) => s.replace(/\\n/gi, " ").replace(/\\([,;:\\])/g, "$1").trim();

function parseLine(line: string): Prop | null {
  // name;params:value  — the first ":" not inside a quoted param ends the name part
  let inQuote = false;
  let cut = -1;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') inQuote = !inQuote;
    else if (line[i] === ":" && !inQuote) {
      cut = i;
      break;
    }
  }
  if (cut < 0) return null;
  const head = line.slice(0, cut);
  let value = line.slice(cut + 1);
  const parts = head.split(";");
  let name = parts.shift()!.toUpperCase();
  let group: string | null = null;
  const dot = name.indexOf(".");
  if (dot >= 0) {
    group = name.slice(0, dot);
    name = name.slice(dot + 1);
  }
  const params: Record<string, string[]> = {};
  for (const p of parts) {
    const eq = p.indexOf("=");
    // vCard 2.1 allows bare types like "TEL;CELL:..."
    const k = eq < 0 ? "TYPE" : p.slice(0, eq).toUpperCase();
    const v = eq < 0 ? p : p.slice(eq + 1);
    (params[k] ??= []).push(...v.replace(/"/g, "").split(",").map((x) => x.toUpperCase()));
  }
  if (params.ENCODING?.includes("QUOTED-PRINTABLE")) value = decodeQP(value);
  return { group, name, params, value };
}

/** Accepts 1985-03-15, 19850315, --03-15, --0315, 1604-03-15 (Apple "no year"), and date-times */
export function parseVDate(value: string, omitYear?: string): string | null {
  const v = value.trim();
  let m = v.match(/^(\d{4})-?(\d{2})-?(\d{2})/);
  if (m) {
    const year = omitYear && m[1] === omitYear ? "2000" : m[1] === "1604" ? "2000" : m[1];
    return valid(`${year}-${m[2]}-${m[3]}`);
  }
  m = v.match(/^--(\d{2})-?(\d{2})/);
  if (m) return valid(`2000-${m[1]}-${m[2]}`);
  return null;
}
function valid(iso: string) {
  const [y, mo, d] = iso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  return dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d ? iso : null;
}

export function parseVCards(text: string): ImportedContact[] {
  const lines = unfold(text);
  const contacts: ImportedContact[] = [];
  let props: Prop[] | null = null;

  for (const line of lines) {
    if (/^BEGIN:VCARD/i.test(line.trim())) {
      props = [];
      continue;
    }
    if (/^END:VCARD/i.test(line.trim())) {
      if (props) {
        const c = toContact(props);
        if (c) contacts.push(c);
      }
      props = null;
      continue;
    }
    if (props) {
      const p = parseLine(line);
      if (p) props.push(p);
    }
  }
  return contacts;
}

function toContact(props: Prop[]): ImportedContact | null {
  const get = (n: string) => props.filter((p) => p.name === n);
  let name = unescapeText(get("FN")[0]?.value ?? "");
  if (!name) {
    const n = get("N")[0]?.value.split(";").map(unescapeText) ?? [];
    name = [n[1], n[0]].filter(Boolean).join(" ").trim();
  }
  if (!name) name = unescapeText(get("NICKNAME")[0]?.value ?? "") || unescapeText(get("ORG")[0]?.value.split(";")[0] ?? "");
  if (!name) return null;

  const tels = get("TEL");
  const tel =
    tels.find((t) => t.params.TYPE?.some((x) => x === "CELL" || x === "IPHONE" || x === "MOBILE")) ??
    tels.find((t) => t.params.TYPE?.includes("PREF")) ??
    tels[0];
  const phone = tel ? tel.value.replace(/^tel:/i, "").replace(/[^\d+]/g, "") || null : null;

  const bday = get("BDAY")[0];
  const birthday = bday ? parseVDate(bday.value, bday.params["X-APPLE-OMIT-YEAR"]?.[0]) : null;

  // vCard 4 ANNIVERSARY, Outlook/Android X-ANNIVERSARY, or Apple's labeled X-ABDATE
  let anniversary: string | null = null;
  const ann = get("ANNIVERSARY")[0] ?? get("X-ANNIVERSARY")[0] ?? get("X-MS-ANNIVERSARY")[0];
  if (ann) anniversary = parseVDate(ann.value, ann.params["X-APPLE-OMIT-YEAR"]?.[0]);
  if (!anniversary) {
    for (const d of get("X-ABDATE")) {
      const label = props.find((p) => p.name === "X-ABLABEL" && p.group && p.group === d.group)?.value ?? "";
      if (/anniversary/i.test(label)) {
        anniversary = parseVDate(d.value, d.params["X-APPLE-OMIT-YEAR"]?.[0]);
        break;
      }
    }
  }
  return { name: name.slice(0, 80), phone: phone?.slice(0, 30) ?? null, birthday, anniversary, photo: photoOf(get("PHOTO")[0]) };
}

/** PHOTO as base64 (vCard 2.1/3.0: ENCODING=b or BASE64, TYPE=JPEG) or a data: URI (vCard 4). Links to the web are skipped. */
function photoOf(p: Prop | undefined): string | null {
  if (!p) return null;
  const v = p.value.replace(/\s+/g, "");
  if (/^data:image\/(jpeg|jpg|png|gif|webp|heic);base64,/i.test(v)) return v;
  const enc = p.params.ENCODING ?? [];
  if (!enc.includes("B") && !enc.includes("BASE64")) return null;
  if (!/^[A-Za-z0-9+/=]+$/.test(v) || v.length < 16) return null;
  const type = (p.params.TYPE ?? []).find((t) => /^(JPEG|JPG|PNG|GIF|WEBP|HEIC)$/.test(t))?.toLowerCase() ?? "jpeg";
  return `data:image/${type === "jpg" ? "jpeg" : type};base64,${v}`;
}
