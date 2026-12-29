'use strict';
/* Opname van het gebruik van de pagina, zonder kenmerk van de bezoeker (docs/opname.md, het privacybeleid beschrijft dit: wijzig ze samen).
   Er wordt niets in de browser bewaard. Elke geopende pagina is een eigen opname met een willekeurig nummer.
   Alles gaat naar onze eigen server (dienst/opname/), die het zonder IP-adres doorgeeft. */
(() => {
  const n = navigator;
  // Geen opname: bezwaar in de browser of op de privacypagina, onze eigen proeven, robots.
  if (!SK.opname || opnameUit || proef || n.doNotTrack === '1' || window.doNotTrack === '1' || n.globalPrivacyControl || /bot|crawl|spider|headless|lighthouse/i.test(n.userAgent)) return;
  const GEEN = '[data-geen-opname]', MAX = 30 * 60e3;
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
  /* Van elk adres van de site gaat alleen het pad mee: geen zoekwoord en geen klik-id van een advertentie. */
  const EIGEN = new RegExp('(' + location.origin.replace(/[.]/g, '\\.') + '[^"?#\\s\\\\]*)\\?[^"#\\s\\\\]*', 'g');
  let rij = [], t0 = 0, einde = null, klok = 0, klaar = false;

  /* Een aanwijzing in of onder een afgeschermd deel verraadt de keuze (dag, tijd, aantal personen): die gaat niet mee. */
  const verraadt = knoop => {
    const e = knoop?.nodeType === 1 ? knoop : knoop?.parentElement; if (!e || !e.isConnected) return true;
    return [...document.querySelectorAll(GEEN)].some(g => g.contains(e) || (g.closest('#afspraak')?.contains(e) && g.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING));
  };
  /* De hoogte van een afgeschermd deel hangt af van de keuze: altijd dezelfde maat. */
  const vast = k => { if (!k || typeof k !== 'object') return; if (k.attributes?.rr_height) k.attributes.rr_height = '320px'; k.childNodes?.forEach(vast); };
  const schoon = e => {
    const d = e.data;
    if (e.type === 4) d.href = location.origin + location.pathname;
    else if (e.type === 2) vast(d.node);
    else if (e.type === 3) {
      const zoek = i => rrwebRecord.record.mirror.getNode(i);
      if (d.source === 0) d.adds.forEach(a => vast(a.node));
      else if (d.source === 1 || d.source === 6) { d.positions = d.positions.filter(p => !verraadt(zoek(p.id))); if (!d.positions.length) return null; }
      else if (d.source === 2) { if (verraadt(zoek(d.id))) return null; }
      else if (![3, 4, 5].includes(d.source)) return null; // alleen schuiven, schermmaat en gemaskeerde velden
    } else return null;
    return { type: e.type, data: d, timestamp: Math.max(0, e.timestamp - t0) }; // tijd sinds het begin, geen kloktijd
  };
  async function stuur(weg) {
    if (!rij.length) return; const tekst = JSON.stringify({ id, bron: herkomst, pad: location.pathname, ev: rij }).replace(EIGEN, '$1'); rij = [];
    try {
      const pak = !weg && 'CompressionStream' in window ? await new Response(new Blob([tekst]).stream().pipeThrough(new CompressionStream('gzip'))).blob() : tekst;
      await fetch(SK.opname, { method: 'POST', mode: 'no-cors', credentials: 'omit', referrerPolicy: 'strict-origin', keepalive: weg && tekst.length < 60000, body: new Blob([pak], { type: 'text/plain' }) });
    } catch { /* een opname mag nooit iets kapotmaken */ }
  }
  /* Eindteken: zonder dit lijkt iemand die alleen leest 0 seconden op de pagina. */
  const slot = () => { if (!klaar && einde && Date.now() - t0 <= MAX) rij.push({ type: 3, data: { source: 3, id: rrwebRecord.record.mirror.getId(document), x: Math.round(scrollX), y: Math.round(scrollY) }, timestamp: Date.now() - t0 }); stuur(true); };
  /* Stoppen is voorgoed voor deze pagina. afspraak.js roept dit aan vóór de stap met persoonlijke gegevens. */
  window.stopOpname = () => { if (klaar) return; klaar = true; einde?.(); clearInterval(klok); stuur(true); };

  const begin = () => {
    // Een oud afspraak.js uit de cache van de browser stopt de opname niet: dan geen opname. Ook nooit beginnen op of na de stap Gegevens.
    const a = document.querySelector('#afspraak'); if (klaar || (a && (!window.opnameStoptOpTijd || a.querySelector('#form, .kalender:not([data-geen-opname] *)')))) return; t0 = Date.now();
    einde = rrwebRecord.record({
      emit: e => { if (klaar) return; if (Date.now() - t0 > MAX) return stopOpname(); try { const x = schoon(e); if (x) rij.push(x); } catch { /* dan niet */ } },
      blockSelector: GEEN, maskAllInputs: true, maskInputFn: () => '•••', recordCanvas: false, collectFonts: false, inlineImages: false, recordCrossOriginIframes: false,
      slimDOMOptions: 'all', sampling: { input: 'last', mousemove: 100, scroll: 200, media: 800 },
    });
    stuur(false); klok = setInterval(() => stuur(false), 3000);
  };
  addEventListener('pagehide', slot);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') slot(); });
  /* Pas als de pagina helemaal klaar is, zodat de opname het laden niet vertraagt. */
  const laad = () => setTimeout(() => { if (klaar) return; const s = document.createElement('script'); s.src = basis + 'assets/rrweb-record.js'; s.onload = begin; document.body.append(s); }, 200);
  document.readyState === 'complete' ? laad() : addEventListener('load', laad);
})();
