const fs = require('fs');
const s = fs.readFileSync('src/automation/controls-catalog.js', 'utf8');
const lines = s.split(/\r?\n/);
const hits = [];
lines.forEach((l, i) => { if (/proportion\.|breasts\.|glutes\./.test(l)) hits.push((i + 1) + ': ' + l.trim().slice(0, 200)); });
console.log(hits.slice(0, 16).join('\n'));
const idx = s.indexOf('export function controlCatalog');
console.log('----'); console.log(s.slice(idx, idx + 1400));
