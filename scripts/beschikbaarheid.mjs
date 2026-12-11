// Haalt de iCal-kalenders van Lighthouse/Cubilis op en schrijft data/bezet.json.
// Draait via GitHub Actions (.github/workflows/beschikbaarheid.yml).
//
// De iCal-links komen uit de GitHub-secrets ICAL_43530 … ICAL_43537 en staan nooit in de repository.
// In bezet.json komen alleen bezette periodes per appartement, zonder namen of boekingsgegevens:
//   { "rooms": { "43530": [["2026-12-19","2027-01-02"], ...], ... } }
// Elke periode is [eerste bezette nacht, vertrekdag), dus de einddatum zelf is weer vrij.

import { readFile, writeFile, mkdir } from 'node:fs/promises';

const ROOMS = ['43530', '43531', '43532', '43533', '43534', '43535', '43536', '43537'];
const OUT = 'data/bezet.json';
const DAY = 86_400_000;

const toIso = (d) => d.toISOString().slice(0, 10);
const addDays = (iso, n) => toIso(new Date(new Date(iso + 'T00:00:00Z').getTime() + n * DAY));
const viennaDate = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Vienna' }).format(d);

function icsDate(value) {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, hh, mi, ss, z] = m;
  if (hh && z) return viennaDate(new Date(Date.UTC(+y, +mo - 1, +d, +hh, +mi, +ss)));
  return `${y}-${mo}-${d}`;
}

function parseIcs(text) {
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const ranges = [];
  let start = null, end = null, cancelled = false, inEvent = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (line === 'BEGIN:VEVENT') { inEvent = true; start = end = null; cancelled = false; continue; }
    if (line === 'END:VEVENT') {
      if (inEvent && start && !cancelled) {
        let e = end && end > start ? end : addDays(start, 1);
        ranges.push([start, e]);
      }
      inEvent = false;
      continue;
    }
    if (!inEvent) continue;
    const i = line.indexOf(':');
    if (i < 0) continue;
    const prop = line.slice(0, i).split(';')[0];
    const value = line.slice(i + 1);
    if (prop === 'DTSTART') start = icsDate(value);
    else if (prop === 'DTEND') end = icsDate(value);
    else if (prop === 'STATUS' && value.toUpperCase() === 'CANCELLED') cancelled = true;
  }
  return ranges;
}

function merge(ranges, from) {
  const sorted = ranges.filter(([, e]) => e > from).sort((a, b) => a[0].localeCompare(b[0]));
  const out = [];
  for (const [s, e] of sorted) {
    const last = out[out.length - 1];
    if (last && s <= last[1]) { if (e > last[1]) last[1] = e; }
    else out.push([s, e]);
  }
  return out;
}

const today = viennaDate(new Date());
const rooms = {};
for (const room of ROOMS) {
  const url = process.env[`ICAL_${room}`];
  if (!url) throw new Error(`Secret ICAL_${room} ontbreekt`);
  const res = await fetch(url, { headers: { 'User-Agent': 'Mallnbach-beschikbaarheid/1.0' } });
  if (!res.ok) throw new Error(`Kalender ${room}: HTTP ${res.status}`);
  const text = await res.text();
  if (!text.includes('BEGIN:VCALENDAR')) throw new Error(`Kalender ${room}: geen iCal-gegevens ontvangen`);
  rooms[room] = merge(parseIcs(text), today);
}

const json = JSON.stringify({ rooms }) + '\n';
let old = '';
try { old = await readFile(OUT, 'utf8'); } catch {}
if (old === json) {
  console.log('Geen wijzigingen in de bezetting.');
} else {
  await mkdir('data', { recursive: true });
  await writeFile(OUT, json);
  console.log('Bezetting bijgewerkt:', Object.entries(rooms).map(([r, v]) => `${r}: ${v.length} periodes`).join(', '));
}
