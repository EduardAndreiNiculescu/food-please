import './embed.js';
await window.parent.__ready;
await import('../code/panel/main.tsx');
