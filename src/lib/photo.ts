// Contact photos are shrunk on the phone to a small square JPEG before saving,
// so a whole family's worth stays light (a few KB each) and loads with the list.

export const PHOTO_SIZE = 96;
export const PHOTO_PATTERN = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/;
export const PHOTO_MAX = 16000;

/** Center-crops and scales a picture (data URL or Blob) to a 96px JPEG data URL. Null if the browser can't read it. */
export async function shrinkPhoto(src: string | Blob | null | undefined): Promise<string | null> {
  if (!src) return null;
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (!side) return null;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = PHOTO_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    for (const q of [0.8, 0.6, 0.4]) {
      const out = canvas.toDataURL("image/jpeg", q);
      if (out.length <= PHOTO_MAX && PHOTO_PATTERN.test(out)) return out;
    }
    return null;
  } catch {
    return null;
  } finally {
    if (typeof src !== "string") URL.revokeObjectURL(url);
  }
}
