export * from 'react-native-web';
// Module care există doar pe iOS.
export const Settings = { get: () => undefined, set() {}, watchKeys: () => 0, clearWatch() {} };
export const TurboModuleRegistry = { get: () => null, getEnforcing: () => null };
export const codegenNativeComponent = () => 'div';
export const codegenNativeCommands = () => ({});
// Alert nu face nimic în react-native-web: îl desenăm noi, ca pe iPhone.
import { alertDialog } from './dom.js';
export const Alert = { alert: alertDialog };
// LayoutAnimation nu există în browser: animăm noi rândurile care își schimbă locul (FLIP).
const rows = () => [...document.querySelectorAll('[role="button"][aria-label]')].filter((e) => e.offsetParent && e.offsetHeight > 70);
const name = (e) => e.getAttribute('aria-label').split(',')[0];
export const LayoutAnimation = {
  Types: {}, Properties: {}, create: (duration) => ({ duration }),
  configureNext({ duration = 300 } = {}) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const before = new Map(rows().map((e) => [name(e), e.getBoundingClientRect().top]));
    requestAnimationFrame(() => requestAnimationFrame(() => {
      for (const e of rows()) {
        const from = before.get(name(e)), dy = from === undefined ? 0 : from - e.getBoundingClientRect().top;
        if (from === undefined) e.animate([{ opacity: 0 }, { opacity: 1 }], { duration });
        else if (Math.abs(dy) > 1) e.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: duration * 1.4, easing: 'cubic-bezier(.2,.8,.2,1)' });
      }
    }));
  },
};
