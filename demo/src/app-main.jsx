import './embed.js';
import { AppRegistry } from 'react-native';
const KEY = 'nibiru.food.v1';
let saved = {};
try { saved = JSON.parse(sessionStorage.getItem(KEY) ?? '{}'); } catch {}
sessionStorage.setItem(KEY, JSON.stringify({ ...saved, entered: true, forceMock: false, serverUrl: location.origin }));
await window.parent.__ready;
const { default: App } = await import('@app/App.tsx');
const { useFood } = await import('@app/food/store.ts');
const { navigationRef } = await import('@app/navigation.ts');
useFood.setState({ tab: 'food' });
window.__app = { useFood, nav: navigationRef };
AppRegistry.registerComponent('Nibiru', () => App);
AppRegistry.runApplication('Nibiru', { rootTag: document.getElementById('root') });
