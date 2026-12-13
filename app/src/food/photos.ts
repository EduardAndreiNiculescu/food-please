// Descarcă din timp copertele și miniaturile, ca listele să apară cu poze din prima.
import { Image } from 'react-native';
import { prefetchList } from '../shared/photos';

let started = false;

export function prefetchPhotos(): void {
  if (started) return;
  started = true;
  // După pornire, ca să nu concureze cu socketul și primul ecran.
  setTimeout(() => {
    for (const uri of prefetchList()) Image.prefetch(uri).catch(() => {});
  }, 1500);
}
