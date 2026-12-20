/** Seller logo (ADR-7: a small data URL stored on the seller). Pure checks; the canvas work is in Me.tsx. */
import type { Party } from "@/app/store";

export const LOGO_MAX_PX = 240;
/** ~60 KB of image = ~80 000 base64 characters. */
export const LOGO_MAX_CHARS = 80_000;

/** Size that fits in LOGO_MAX_PX × LOGO_MAX_PX, same aspect ratio, never enlarged, at least 1 px. */
export function logoSize(w: number, h: number): [number, number] {
  const k = Math.min(1, LOGO_MAX_PX / Math.max(w, h));
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

/** Only what our own canvas encoder produces: a small base64 PNG or JPEG. */
export const isLogoDataUrl = (s: unknown): s is string =>
  typeof s === "string" && s.length <= LOGO_MAX_CHARS && /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(s);

/** An invoice keeps a copy of the seller, but not the logo (it would be stored in every invoice). */
export const withoutLogo = (p: Party): Party => {
  const copy = { ...p };
  delete copy.logo;
  return copy;
};
