import { itemPhoto, prefetchList, vendorPhoto } from '../src/shared/photos';
import { SEED_VENDORS, itemId } from '../src/shared/seed';

const UNSPLASH = /^https:\/\/images\.unsplash\.com\/photo-\d{10,13}-[0-9a-f]{12}\?w=\d+&h=\d+&fit=crop/;

test('fiecare stand și fiecare produs are poză', () => {
  for (const v of SEED_VENDORS) {
    expect(vendorPhoto(v.id, 'card')).toMatch(UNSPLASH);
    expect(vendorPhoto(v.id, 'thumb')).toMatch(UNSPLASH);
    v.items.forEach((_, i) => expect(itemPhoto(itemId(v.id, i), 'hero')).toMatch(UNSPLASH));
  }
});

test('produsele necunoscute rămân fără poză (se vede iconița)', () => {
  expect(itemPhoto('stand-nou-1')).toBeNull();
  expect(vendorPhoto('stand-nou')).toBeNull();
});

test('lista de preîncărcare nu are dubluri', () => {
  const list = prefetchList();
  expect(new Set(list).size).toBe(list.length);
});
