'use strict';
const basis = document.body.dataset.basis;
const $ = (s, e = document) => e.querySelector(s);
const alle = (s, e = document) => [...e.querySelectorAll(s)];
const euro = n => '€ ' + (Number.isInteger(n) ? n : n.toFixed(2).replace('.', ','));
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

/* Anonieme teller. Geen cookie, geen opslag, geen kenmerk van de bezoeker: alleen de stap en waar iemand vandaan kwam.
   De herkomst reist mee in de links (b=...), zodat er niets bewaard hoeft te worden. proef=1 merkt onze eigen tests. */
const zoekdeel = new URLSearchParams(location.search);
const vanBuiten = !document.referrer || new URL(document.referrer).origin !== location.origin;
const versieB = zoekdeel.get('v') === 'b' || zoekdeel.get('b') === 'ad-b';
const herkomst = (() => {
  if (versieB) return 'ad-b';
  const b = zoekdeel.get('b'); if (['organic', 'ad', 'other', 'direct'].includes(b)) return b;
  if (['gclid', 'gbraid', 'wbraid', 'fbclid', 'msclkid', 'ttclid'].some(k => zoekdeel.has(k)) || /cpc|paid|ads?$/i.test(zoekdeel.get('utm_medium') || '')) return 'ad';
  if (!document.referrer || !vanBuiten) return 'direct';
  return /(^|\.)(google|bing|duckduckgo|ecosia|yahoo|startpage|qwant)\./.test(new URL(document.referrer).hostname) ? 'organic' : 'other';
})();
const proef = zoekdeel.get('proef') === '1' || navigator.webdriver ? 1 : 0;
/* Bezwaar tegen de opname (privacybeleid): reist mee in de links, er wordt niets bewaard. */
const opnameUit = zoekdeel.get('opname') === 'uit';
const geteld = new Set();
function tel(stap, extra = {}) {
  if (!SK.meting || geteld.has(stap)) return; geteld.add(stap);
  // strict-origin en niet no-referrer: anders stuurt de browser 'Origin: null' en weigert de teller de tel.
  try { fetch(SK.meting, { method: 'POST', mode: 'no-cors', keepalive: true, credentials: 'omit', referrerPolicy: 'strict-origin', body: JSON.stringify({ stap, bron: herkomst, proef, ...extra }) }).catch(() => {}); } catch { /* tellen mag nooit iets kapotmaken */ }
}
if (vanBuiten && !zoekdeel.has('b')) tel('landing');
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href]'); if (!a || a.origin !== location.origin || !a.pathname.startsWith(new URL(basis, location.href).pathname)) return;
  const u = new URL(a.href); if (u.pathname !== location.pathname) tel('next');
  u.searchParams.set('b', herkomst); if (proef) u.searchParams.set('proef', '1'); if (opnameUit) u.searchParams.set('opname', 'uit'); a.href = u.href;
}, true);
/* Ook het zoekveld gaat naar een andere pagina: de herkomst reist mee zoals in een link. */
document.addEventListener('submit', e => {
  const f = e.target; if (!f.matches('form.zoek')) return;
  if (new URL(f.action).pathname !== location.pathname) tel('next');
  for (const [n, w] of [['b', herkomst], ...(proef ? [['proef', '1']] : []), ...(opnameUit ? [['opname', 'uit']] : [])]) { const i = f.elements[n] || document.createElement('input'); i.type = 'hidden'; i.name = n; i.value = w; f.append(i); }
});
/* Lezen: per geopende pagina hooguit één tel van elk, los van elkaar en zonder welke pagina het was.
   De seconden lopen alleen als de pagina in beeld is. De helft telt pas als de bezoeker zelf schuift. */
let gelezen = 0;
const klok = setInterval(() => {
  if (document.visibilityState !== 'visible') return;
  gelezen++; if (gelezen === 10) tel('read10'); if (gelezen === 30) { tel('read30'); clearInterval(klok); }
}, 1000);
addEventListener('scroll', () => { const ruimte = document.documentElement.scrollHeight - innerHeight; if (ruimte > 0 && scrollY >= ruimte / 2) tel('half'); }, { passive: true });
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href]'); if (!a) return;
  if (a.getAttribute('href') === 'tel:' + SK.telefoon) tel('phone'); // niet het nummer van een GGD
  else if (a.matches('.route')) tel('route');
}, true);
/* Het adres in de balk blijft schoon. */
if (zoekdeel.has('b')) { const u = new URL(location.href); u.searchParams.delete('b'); u.searchParams.delete('proef'); history.replaceState(null, '', u); }

/* menu */
const mk = $('.menu-knop'), menu = $('#menu');
mk.addEventListener('click', () => { const o = menu.classList.toggle('open'); mk.setAttribute('aria-expanded', o); });
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  menu.classList.remove('open'); mk.setAttribute('aria-expanded', false);
  alle('.sub-knop').forEach(b => b.setAttribute('aria-expanded', false));
});
alle('.sub-knop').forEach(b => b.addEventListener('click', () => b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') !== 'true')));
if (matchMedia('(max-width:640px)').matches) alle('.voet-blok').forEach(d => { d.open = false; });

/* winkelwagen: alleen productnamen en aantallen, in deze browser */
const lees = () => { try { return JSON.parse(localStorage.getItem('sk-mand')) || {}; } catch { return {}; } };
const mand = lees();
const teller = () => {
  if (!$('.mand-link')) return;
  const n = Object.values(mand).reduce((a, b) => a + b, 0), b = $('.mand-aantal');
  b.hidden = !n; b.textContent = n;
  $('.mand-link').setAttribute('aria-label', `Winkelwagen, ${n} ${n === 1 ? 'product' : 'producten'}`);
};
const bewaar = () => {
  try { Object.keys(mand).length ? localStorage.setItem('sk-mand', JSON.stringify(mand)) : localStorage.removeItem('sk-mand'); } catch { /* opslag staat uit */ }
  teller();
};
const erbij = (id, n) => { mand[id] = Math.min(20, (mand[id] || 0) + n); bewaar(); };
const gelukt = b => { b.dataset.tekst ||= b.textContent; b.textContent = 'Toegevoegd'; setTimeout(() => { b.textContent = b.dataset.tekst; }, 1800); };
teller();
alle('[data-koop]').forEach(b => b.addEventListener('click', () => {
  const p = SK.producten.find(x => x.slug === b.dataset.koop);
  if (p.opties) { location.href = `${basis}webshop/${p.slug}/`; return; }
  erbij(p.slug, 1); gelukt(b);
}));
$('.koop-form')?.addEventListener('submit', e => {
  e.preventDefault(); const f = e.target;
  erbij(f.dataset.product + (f.optie ? '|' + f.optie.value : ''), Math.max(1, +f.aantal.value || 1)); gelukt(e.submitter || $('[type=submit]', f));
});
const regels = () => Object.entries(mand).map(([id, n]) => { const [s, o] = id.split('|'), p = SK.producten.find(x => x.slug === s); return p && { id, n, p, o }; }).filter(Boolean);
const som = r => r.reduce((a, x) => a + x.n * x.p.prijs, 0);
const geld = n => euro(Math.round(n * 100) / 100);
const naam = x => x.p.naam + (x.o ? ', ' + esc(x.o).replace('Maat', 'maat') : '');
const optel = r => `<p class="regel"><span>Verzendkosten</span><span>${euro(SK.prijzen.verzending)}</span></p><p class="totaal"><span>Totaal</span><span>${geld(som(r) + SK.prijzen.verzending)}</span></p>`;
const toonMand = () => {
  const el = $('#mand'); if (!el) return; const r = regels();
  if (!r.length) { el.innerHTML = `<p>Uw winkelwagen is leeg.</p><p><a class="knop" href="${basis}webshop/">Naar de webshop</a></p>`; return; }
  el.innerHTML = r.map(x => `<div class="mandregel"><a href="${basis}webshop/${x.p.slug}/">${naam(x)}</a><input type="number" min="1" max="20" value="${x.n}" aria-label="Aantal ${x.p.naam}" data-id="${esc(x.id)}"><b>${geld(x.n * x.p.prijs)}</b><button class="tekstknop" type="button" data-weg="${esc(x.id)}">Verwijderen</button></div>`).join('')
    + '<div style="margin-top:1rem">' + optel(r) + `</div><p class="knoppen"><a class="knop" href="${basis}afrekenen/">Bestellen</a><a href="${basis}webshop/">Verder winkelen</a></p>`;
};
toonMand();
$('#mand')?.addEventListener('change', e => { const id = e.target.dataset.id; if (id) { mand[id] = Math.max(1, Math.min(20, +e.target.value || 1)); bewaar(); toonMand(); } });
$('#mand')?.addEventListener('click', e => { const id = e.target.dataset.weg; if (id) { delete mand[id]; bewaar(); toonMand(); } });
if ($('#mand-overzicht')) {
  const r = regels();
  $('#mand-overzicht').innerHTML = r.length ? r.map(x => `<p class="regel"><span>${x.n} × ${naam(x)}</span><span>${geld(x.n * x.p.prijs)}</span></p>`).join('') + optel(r) : '<p>Geen producten.</p>';
}

/* tabs, venster, printen */
const tabs = alle('[role=tab]');
const kies = t => tabs.forEach(x => { const a = x === t; x.setAttribute('aria-selected', a); x.tabIndex = a ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = !a; });
tabs.forEach((t, i) => {
  t.addEventListener('click', () => kies(t));
  t.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { const n = tabs[(i + 1) % tabs.length]; kies(n); n.focus(); } });
});
alle('[data-dialoog]').forEach(b => b.addEventListener('click', () => $('#' + b.dataset.dialoog).showModal()));
alle('[data-sluit]').forEach(b => b.addEventListener('click', () => b.closest('dialog').close()));
$('[data-print]')?.addEventListener('click', () => { alle('.stap-vouw').forEach(d => { d.open = true; }); print(); });

/* zoeken: in een lijst die met de site meekomt */
const zr = $('#zoekresultaat'), zq = (new URLSearchParams(location.search).get('q') || '').trim();
if (zr && zq) {
  $('#q').value = zq;
  fetch(basis + 'assets/zoekindex.json').then(r => r.json()).then(ix => {
    const w = zq.toLowerCase().split(/\s+/), tel = (t, x) => t.toLowerCase().split(x).length - 1;
    const punten = p => w.every(x => (p.t + ' ' + p.o + ' ' + p.x).toLowerCase().includes(x)) ? w.reduce((a, x) => a + 20 * tel(p.t, x) + 5 * tel(p.o, x) + Math.min(5, tel(p.x, x)), 0) : 0;
    const r = ix.map(p => ({ p, s: punten(p) })).filter(x => x.s).sort((a, b) => b.s - a.s).slice(0, 12);
    zr.innerHTML = r.length
      ? `<p>${r.length} ${r.length === 1 ? 'pagina' : 'pagina’s'} gevonden voor “${esc(zq)}”.</p><ul class="nieuwslijst" style="padding:0">${r.map(({ p }) => `<li><a href="${basis}${p.u}"><b>${p.t}</b><span>${p.o}</span></a></li>`).join('')}</ul>`
      : `<p>Geen resultaten voor “${esc(zq)}”. Gebruik een ander zoekwoord of bekijk het <a href="${basis}feiten-over-schurft/">overzicht van informatie over schurft</a>.</p>`;
  });
}

/* Vergelijkingstabel: op de telefoon staat de kolomkop bij elke cel. */
document.querySelectorAll('.drie').forEach(t => { const k = [...t.querySelectorAll('thead th')].map(x => x.textContent); t.querySelectorAll('tbody tr').forEach(r => r.querySelectorAll('td').forEach((c, i) => { c.dataset.bij = k[i + 1]; })); });

/* plak.weg: de vaste knop verdwijnt zolang dezelfde knop al in beeld staat. */
{ const plak = document.querySelector('.plak'), in_beeld = new Set();
  if (plak && 'IntersectionObserver' in window) { const o = new IntersectionObserver(l => { l.forEach(e => e.isIntersecting ? in_beeld.add(e.target) : in_beeld.delete(e.target)); plak.classList.toggle('weg', in_beeld.size > 0); }, { rootMargin: '0px 0px -20px' });
    document.querySelectorAll('main a.knop[href*="afspraak"], main .koop-form .knop').forEach(k => o.observe(k)); } }

/* stapper: min en plus naast het aantal. Zonder script blijft het gewone veld staan. */
document.querySelectorAll('.koop-form [name=aantal]').forEach(i => { const d = document.createElement('span'); d.className = 'stapper'; i.before(d);
  const k = (t, n, stap) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.setAttribute('aria-label', n); b.addEventListener('click', () => { i.value = Math.min(+i.max, Math.max(+i.min, (+i.value || 1) + stap)); }); return b; };
  d.append(k('−', 'Eén minder', -1), i, k('+', 'Eén meer', 1)); });
