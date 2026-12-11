// Mallnbach Apartments – beschikbaarheid via iCal
// Supabase Edge Function: GET /functions/v1/beschikbaarheid?arrival=2026-12-26&departure=2027-01-02&guests=4
//
// Leest per appartement de iCal-kalender uit Lighthouse/Cubilis (bezette nachten),
// combineert dat met de prijslijst en geeft terug:
//   { available: [{ name, room, max, total }], alternatives: [{ arrival, departure, from, count }], combination: { names, total } | null }
//
// De iCal-links staan NIET in deze code maar als geheime instellingen (secrets) in Supabase:
//   ICAL_43530 … ICAL_43537  (zie feeds.env)
// Er worden nooit gastnamen of boekingsdetails teruggegeven, alleen vrij/bezet.

type Season = "laag" | "hoog" | "kerst";
interface Apartment {
  room: string;            // Cubilis room-id, bepaalt de secret-naam ICAL_<room>
  name: string;
  max: number;
  price: Record<Season, number>;
}

/* ===================== INSTELLINGEN ===================== */

const APARTMENTS: Apartment[] = [
  { room: "43530", name: "Alm Blick",   max: 4, price: { laag: 114, hoog: 155, kerst: 170 } },
  { room: "43531", name: "Stappitz",    max: 4, price: { laag: 114, hoog: 155, kerst: 170 } },
  { room: "43532", name: "Am Bach",     max: 5, price: { laag: 125, hoog: 170, kerst: 185 } },
  { room: "43533", name: "Büro",        max: 2, price: { laag: 87,  hoog: 103, kerst: 125 } },
  { room: "43534", name: "Säuleck",     max: 2, price: { laag: 72,  hoog: 88,  kerst: 110 } },
  { room: "43535", name: "Dosen",       max: 4, price: { laag: 114, hoog: 155, kerst: 170 } },
  { room: "43536", name: "Ankogel",     max: 4, price: { laag: 114, hoog: 155, kerst: 170 } },
  { room: "43537", name: "Häusler Alm", max: 6, price: { laag: 145, hoog: 210, kerst: 225 } },
];

// Seizoenen 2026/2027 (begindatum t/m de dag vóór de einddatum).
const SEASONS: { from: string; to: string; season: Season }[] = [
  { from: "2026-12-19", to: "2027-01-02", season: "kerst" },
  { from: "2027-01-30", to: "2027-03-07", season: "hoog" },
  { from: "2027-07-03", to: "2027-09-05", season: "hoog" },
];
// Tot en met deze nacht zijn de prijzen bekend. Daarna: "prijs op aanvraag" (total = null).
const PRICES_VALID_UNTIL = "2027-10-31";

const FEES = 70 + 15;            // schoonmaak + schadeverzekering per verblijf
const MIN_NIGHTS = 1;            // minimum verblijf (algemeen)
const MAX_NIGHTS = 60;
const MAX_GUESTS = 12;
const CACHE_MINUTES = 15;

/* ======================================================== */

const DAY = 86_400_000;
const toDate = (iso: string) => new Date(iso + "T00:00:00Z");
const toIso = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => toIso(new Date(toDate(iso).getTime() + n * DAY));
const nightsBetween = (a: string, b: string) => Math.round((toDate(b).getTime() - toDate(a).getTime()) / DAY);
const isIsoDate = (s: string | null): s is string => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(toDate(s).getTime());

function todayVienna(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Vienna" }).format(new Date());
}

function seasonOf(iso: string): Season {
  for (const s of SEASONS) if (iso >= s.from && iso < s.to) return s.season;
  return "laag";
}

function stayTotal(apt: Apartment, arrival: string, nights: number): number | null {
  if (addDays(arrival, nights - 1) > PRICES_VALID_UNTIL) return null;
  let t = 0;
  for (let i = 0; i < nights; i++) t += apt.price[seasonOf(addDays(arrival, i))];
  return t + FEES;
}

/* ---------- iCal ---------- */

// Zet een DTSTART/DTEND-waarde om naar een kalenderdatum (YYYY-MM-DD).
function icsDate(value: string, params: string): string | null {
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/);
  if (!m) return null;
  const [, y, mo, d, hh, mi, ss, z] = m;
  if (!hh) return `${y}-${mo}-${d}`;                      // VALUE=DATE
  if (z) {                                                 // UTC-tijd → datum in Oostenrijk
    const dt = new Date(Date.UTC(+y, +mo - 1, +d, +hh, +mi, +ss));
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Vienna" }).format(dt);
  }
  return `${y}-${mo}-${d}`;                                // lokale tijd (evt. TZID)
}

// Geeft de bezette nachten terug als Set van datums.
function parseIcs(text: string): Set<string> {
  const booked = new Set<string>();
  const lines = text.replace(/\r\n[ \t]/g, "").replace(/\n[ \t]/g, "").split(/\r?\n/);
  let start: string | null = null;
  let end: string | null = null;
  let cancelled = false;
  let inEvent = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (line === "BEGIN:VEVENT") { inEvent = true; start = end = null; cancelled = false; continue; }
    if (line === "END:VEVENT") {
      if (inEvent && start && !cancelled) {
        let last = end ?? addDays(start, 1);
        if (last <= start) last = addDays(start, 1);       // eendaags blok = 1 nacht
        for (let d = start; d < last; d = addDays(d, 1)) booked.add(d);
      }
      inEvent = false;
      continue;
    }
    if (!inEvent) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const head = line.slice(0, idx);
    const value = line.slice(idx + 1);
    const [prop, ...params] = head.split(";");
    if (prop === "DTSTART") start = icsDate(value, params.join(";"));
    else if (prop === "DTEND") end = icsDate(value, params.join(";"));
    else if (prop === "STATUS" && value.toUpperCase() === "CANCELLED") cancelled = true;
  }
  return booked;
}

let cache: { at: number; booked: Map<string, Set<string>> } | null = null;

async function loadBooked(): Promise<Map<string, Set<string>>> {
  if (cache && Date.now() - cache.at < CACHE_MINUTES * 60_000) return cache.booked;
  const booked = new Map<string, Set<string>>();
  await Promise.all(APARTMENTS.map(async (apt) => {
    const url = Deno.env.get(`ICAL_${apt.room}`);
    if (!url) throw new Error(`Secret ICAL_${apt.room} ontbreekt`);
    const res = await fetch(url, { headers: { "User-Agent": "Mallnbach-beschikbaarheid/1.0" } });
    if (!res.ok) throw new Error(`iCal ${apt.name}: HTTP ${res.status}`);
    booked.set(apt.room, parseIcs(await res.text()));
  }));
  cache = { at: Date.now(), booked };
  return booked;
}

/* ---------- beschikbaarheid ---------- */

function isFree(nights: Set<string> | undefined, arrival: string, n: number): boolean {
  if (!nights) return false;
  for (let i = 0; i < n; i++) if (nights.has(addDays(arrival, i))) return false;
  return true;
}

function freeApartments(booked: Map<string, Set<string>>, arrival: string, n: number) {
  return APARTMENTS.filter((a) => isFree(booked.get(a.room), arrival, n));
}

function findAlternatives(booked: Map<string, Set<string>>, arrival: string, n: number, guests: number, today: string) {
  // Zoek dichtbij de gewenste datum: eerst ±1..7 dagen, dan verder tot 5 weken later.
  const offsets: number[] = [];
  for (let i = 1; i <= 7; i++) offsets.push(i, -i);
  for (let i = 8; i <= 35; i++) offsets.push(i);
  const out: { arrival: string; departure: string; from: number | null; count: number }[] = [];
  for (const off of offsets) {
    const a = addDays(arrival, off);
    if (a < today) continue;
    const free = freeApartments(booked, a, n).filter((x) => x.max >= guests);
    if (!free.length) continue;
    // Niet twee bijna-dezelfde voorstellen: minstens 3 dagen verschil.
    if (out.some((o) => Math.abs(nightsBetween(o.arrival, a)) < 3)) continue;
    const totals = free.map((x) => stayTotal(x, a, n)).filter((t): t is number => t !== null);
    out.push({ arrival: a, departure: addDays(a, n), from: totals.length ? Math.min(...totals) : null, count: free.length });
    if (out.length === 3) break;
  }
  return out.sort((x, y) => x.arrival.localeCompare(y.arrival));
}

function findCombination(booked: Map<string, Set<string>>, arrival: string, n: number, guests: number) {
  const free = freeApartments(booked, arrival, n);
  let best: { names: string[]; total: number | null; cap: number } | null = null;
  for (let i = 0; i < free.length; i++) {
    for (let j = i + 1; j < free.length; j++) {
      const cap = free[i].max + free[j].max;
      if (cap < guests) continue;
      const t1 = stayTotal(free[i], arrival, n), t2 = stayTotal(free[j], arrival, n);
      const total = t1 !== null && t2 !== null ? t1 + t2 : null;
      // Voorkeur: zo weinig mogelijk lege bedden, daarna de laagste prijs.
      if (!best || cap < best.cap || (cap === best.cap && (total ?? Infinity) < (best.total ?? Infinity))) {
        best = { names: [free[i].name, free[j].name], total, cap };
      }
    }
  }
  return best ? { names: best.names, total: best.total } : null;
}

/* ---------- HTTP ---------- */

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "public, max-age=300" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: CORS });
  if (req.method !== "GET") return json({ error: "Alleen GET" }, 405);

  const q = new URL(req.url).searchParams;
  const arrival = q.get("arrival");
  const departure = q.get("departure");
  const guests = parseInt(q.get("guests") ?? "", 10);
  if (!isIsoDate(arrival) || !isIsoDate(departure)) return json({ error: "Ongeldige datum" }, 400);
  if (!(guests >= 1 && guests <= MAX_GUESTS)) return json({ error: "Ongeldig aantal personen" }, 400);
  const n = nightsBetween(arrival, departure);
  if (n < MIN_NIGHTS || n > MAX_NIGHTS) return json({ error: `Verblijf moet ${MIN_NIGHTS}–${MAX_NIGHTS} nachten zijn` }, 400);
  const today = todayVienna();
  if (arrival < today) return json({ error: "Aankomst ligt in het verleden" }, 400);

  let booked: Map<string, Set<string>>;
  try {
    booked = await loadBooked();
  } catch (e) {
    console.error(e);
    return json({ error: "Beschikbaarheid tijdelijk niet beschikbaar" }, 502);
  }

  const available = freeApartments(booked, arrival, n)
    .filter((a) => a.max >= guests)
    .map((a) => ({ name: a.name, room: a.room, max: a.max, total: stayTotal(a, arrival, n) }))
    .sort((x, y) => (x.total ?? Infinity) - (y.total ?? Infinity));

  const alternatives = available.length ? [] : findAlternatives(booked, arrival, n, guests, today);
  const combination = available.length ? null : findCombination(booked, arrival, n, guests);

  return json({ available, alternatives, combination, updated: new Date(cache!.at).toISOString() });
});
