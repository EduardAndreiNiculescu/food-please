// GENERAT din shared/ de scripts/sync-shared.mjs. Nu edita aici: editează shared/ și rulează scriptul.
// Pozele standurilor și ale produselor. Sunt de pe Unsplash (licența Unsplash: gratuite, fără atribuire
// obligatorie) și vin din CDN-ul lor, decupate la mărimea cerută. Ca să schimbi o poză, schimbă `photo` în seed.ts.
import { SEED_VENDORS, itemId } from './seed';

export type PhotoSize = 'thumb' | 'card' | 'hero';

const SIZES: Record<PhotoSize, readonly [number, number]> = {
  thumb: [300, 300],
  card: [960, 540],
  hero: [1080, 720],
};

const VENDOR_PHOTOS = new Map<string, string>();
const ITEM_PHOTOS = new Map<string, string>();
for (const v of SEED_VENDORS) {
  VENDOR_PHOTOS.set(v.id, v.photo);
  v.items.forEach((it, i) => ITEM_PHOTOS.set(itemId(v.id, i), it.photo));
}

export function unsplashUrl(photoId: string, size: PhotoSize): string {
  const [w, h] = SIZES[size];
  return `https://images.unsplash.com/${photoId}?w=${w}&h=${h}&fit=crop&crop=entropy&q=72&fm=jpg&cs=srgb`;
}

export function vendorPhoto(vendorId: string, size: PhotoSize = 'card'): string | null {
  const id = VENDOR_PHOTOS.get(vendorId);
  return id ? unsplashUrl(id, size) : null;
}

export function itemPhoto(itemId: string, size: PhotoSize = 'thumb'): string | null {
  const id = ITEM_PHOTOS.get(itemId);
  return id ? unsplashUrl(id, size) : null;
}

/** Ce merită descărcat din timp: copertele standurilor și miniaturile. Pozele mari ale produselor vin la cerere. */
export function prefetchList(): string[] {
  const out: string[] = [];
  for (const id of VENDOR_PHOTOS.values()) out.push(unsplashUrl(id, 'thumb'), unsplashUrl(id, 'card'), unsplashUrl(id, 'hero'));
  for (const id of ITEM_PHOTOS.values()) out.push(unsplashUrl(id, 'thumb'));
  return out;
}
