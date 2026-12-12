// Tijdelijke diagnose: welke iCal-items blokkeren 12 dec – 10 jan? Toont alleen datums en aantallen,
// plus omschrijvingen die minstens 5x voorkomen (dus algemene labels, geen gastnamen).
const ROOMS = { '43530': 'Alm Blick', '43531': 'Stappitz', '43532': 'Am Bach', '43533': 'Buro', '43534': 'Sauleck', '43535': 'Dosen', '43536': 'Ankogel', '43537': 'Hausler Alm' };
for (const [room, name] of Object.entries(ROOMS)) {
  const text = await (await fetch(process.env[`ICAL_${room}`])).text();
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const events = []; let ev = null;
  for (const l of lines) {
    if (l === 'BEGIN:VEVENT') { ev = { props: [] }; continue; }
    if (l === 'END:VEVENT') { events.push(ev); ev = null; continue; }
    if (!ev) continue;
    const i = l.indexOf(':'); if (i < 0) continue;
    const head = l.slice(0, i), val = l.slice(i + 1), key = head.split(';')[0];
    ev.props.push(key);
    if (key === 'DTSTART') ev.start = head + ':' + val;
    if (key === 'DTEND') ev.end = head + ':' + val;
    if (key === 'SUMMARY') ev.summary = val;
    if (key === 'STATUS') ev.status = val;
    if (key === 'TRANSP') ev.transp = val;
  }
  const counts = {};
  for (const e of events) counts[e.summary || ''] = (counts[e.summary || ''] || 0) + 1;
  const common = Object.entries(counts).filter(([, c]) => c >= 5).map(([s, c]) => `"${s}" x${c}`);
  const keys = [...new Set(events.flatMap((e) => e.props))].join(',');
  console.log(`\n=== ${name} (${room}): ${events.length} items; velden: ${keys}`);
  console.log(`  veelvoorkomende omschrijvingen: ${common.join(' | ') || '(geen)'}; verschillende omschrijvingen: ${Object.keys(counts).length}`);
  for (const e of events) {
    const s = (e.start || '').replace(/.*:/, ''), en = (e.end || '').replace(/.*:/, '');
    if (s.slice(0, 8) <= '20270110' && (en || s).slice(0, 8) >= '20261212') {
      const label = (counts[e.summary || ''] >= 5) ? `"${e.summary}"` : '(eigen omschrijving)';
      console.log(`  ${e.start} -> ${e.end}  ${label}${e.status ? ' STATUS=' + e.status : ''}${e.transp ? ' TRANSP=' + e.transp : ''}`);
    }
  }
}
