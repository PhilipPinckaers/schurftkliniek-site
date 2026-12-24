'use strict';
/* Wat iemand hier invult, ook het mailadres, blijft in het geheugen van deze pagina.
   Alleen de stap wordt geteld (tel() in app.js), zonder mailadres of kenmerk van de bezoeker. */
(() => {
const el = $('#afspraak'), zij = $('#keuze'), P = SK.prijzen;
const TEST = {
  test: { naam: 'Schurfttest', uitleg: 'We kijken met de loep en sturen schilfers naar het lab.', min: 20 },
  controle: { naam: 'Huidcontrole', uitleg: 'We kijken alleen met de loep. Er gaat niets naar het lab.', min: 20 },
  kind: { naam: 'Schurfttest voor een kind tot 4 jaar', uitleg: 'Dezelfde test, met meer tijd. Vanaf 2 maanden.', min: 30 },
};
const STEDEN = [...SK.locaties, { slug: 'anders', naam: 'Een andere stad' }];
const q = zoekdeel;
const s = {
  stap: 1, verst: 1, personen: [TEST[q.get('test')] ? q.get('test') : 'test'],
  plaats: STEDEN.some(l => l.slug === q.get('plaats')) ? q.get('plaats') : null,
  dag: null, tijd: null, maand: null, email: '', klaar: false,
};
const vandaag = new Date(); vandaag.setHours(0, 0, 0, 0);
const einde = new Date(vandaag); einde.setDate(einde.getDate() + 42);
/* Zelfde lijst als DICHT in dienst/meting.py. */
const DICHT = ['12-25', '12-26', '01-01'];
const twee = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${twee(d.getMonth() + 1)}-${twee(d.getDate())}`;
const lang = d => d.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const duur = () => s.personen.reduce((a, k) => a + TEST[k].min, 0);
const tijden = []; for (let u = 8; u < 21; u++) tijden.push(`${twee(u)}:00`, `${twee(u)}:30`);

/* De eerste labtest kost het hele bedrag. Elke volgende schurfttest in dezelfde afspraak is goedkoper. */
const prijsVan = (i, k = s.personen[i]) => k === 'test' && s.personen.slice(0, i).some(x => x !== 'controle') ? P.extra : P[k];
const regels = () => s.personen.map((k, i) => [TEST[k].naam, prijsVan(i)]);
const zaterdag = () => !!s.dag && s.dag.getDay() === 6;
const totaal = () => regels().reduce((a, r) => a + r[1], 0) + (zaterdag() ? P.zaterdag : 0);
const plaats = () => STEDEN.find(l => l.slug === s.plaats)?.naam;

function naar(n, uitGeschiedenis) {
  s.stap = n; s.verst = Math.max(s.verst, n);
  if (!uitGeschiedenis) history.pushState({ stap: n }, '', '#stap-' + n);
  teken();
  const h = $('h1', el); h.tabIndex = -1; h.focus({ preventScroll: true });
  $('.afspraak').scrollIntoView({ block: 'start', behavior: 'instant' });
}
history.replaceState({ stap: 1 }, '', location.pathname + location.search);
addEventListener('popstate', e => {
  const n = e.state?.stap; if (!n) return;
  if (s.klaar) { location.replace(location.pathname); return; }
  naar(Math.min(n, s.verst), true);
});

const terug = n => `<button class="tekstknop" type="button" data-naar="${n}">Terug</button>`;
const melding = '<p class="fout" id="fout" role="alert" hidden></p>';

const S = {
  1: () => `<h1>Wie wil je laten testen?</h1><p>Twijfel je tussen de twee, kies dan de schurfttest. Met alleen een loep is een mijt lang niet altijd te zien.</p>
${s.personen.map((k, i) => `<fieldset class="persoon"><legend>Persoon ${i + 1}</legend>${Object.entries(TEST).map(([c, t]) => `<label class="optie"><input type="radio" name="p${i}" value="${c}" ${c === k ? 'checked' : ''}><span><b>${t.naam}</b><small>${t.uitleg} ${t.min} minuten.</small></span><strong>${euro(prijsVan(i, c))}</strong></label>`).join('')}${i ? `<button class="tekstknop" type="button" data-weg="${i}">Persoon ${i + 1} weghalen</button>` : ''}</fieldset>`).join('')}
${s.personen.length < 6 ? '<button class="knop rand" type="button" data-erbij>Nog iemand erbij</button>' : '<p>Je kunt tot zes mensen tegelijk opgeven.</p>'}
<p class="let-op" style="margin-top:1.4rem">Ben je kort geleden behandeld tegen schurft? Wacht dan met testen. De uitslag kan nog een tijd positief zijn terwijl de behandeling gelukt is.</p>
<div class="knoppen"><button class="knop" type="button" data-naar="2">Kies je stad</button></div>`,

  2: () => `<h1>In welke stad wil je getest worden?</h1><fieldset style="display:block">${STEDEN.map(l => `<label class="optie"><input type="radio" name="plaats" value="${l.slug}" ${l.slug === s.plaats ? 'checked' : ''}><span><b>${l.naam}</b></span></label>`).join('')}</fieldset>${melding}<div class="knoppen"><button class="knop" type="button" data-naar="3">Kies een dag</button>${terug(1)}</div>`,

  3: () => {
    const begin = s.dag || new Date(vandaag.getFullYear(), vandaag.getMonth(), vandaag.getDate() + 1);
    const m = s.maand ||= new Date(begin.getFullYear(), begin.getMonth(), 1);
    const aantal = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), leeg = (m.getDay() + 6) % 7;
    const vorige = m > vandaag, volgende = new Date(m.getFullYear(), m.getMonth() + 1, 1) <= einde;
    let dagen = '';
    for (let i = 1; i <= aantal; i++) {
      const d = new Date(m.getFullYear(), m.getMonth(), i), mag = d > vandaag && d <= einde && !DICHT.includes(iso(d).slice(5));
      dagen += `<button type="button" data-dag="${iso(d)}" ${mag ? '' : 'disabled'} aria-pressed="${!!s.dag && iso(s.dag) === iso(d)}" aria-label="${lang(d)}">${i}</button>`;
    }
    const deel = (kop, a, b) => `<h3>${kop}</h3><div class="tijden">${tijden.filter(y => +y.slice(0, 2) >= a && +y.slice(0, 2) < b).map(y => `<button type="button" data-tijd="${y}" aria-pressed="${y === s.tijd}">${y}</button>`).join('')}</div>`;
    return `<h1>Wanneer komt het je uit?</h1><p>Kies de dag en de tijd die jou het best uitkomen.</p>
<div class="maand"><button type="button" data-maand="-1" aria-label="Vorige maand" ${vorige ? '' : 'disabled'}>‹</button><h2>${m.toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' })}</h2><button type="button" data-maand="1" aria-label="Volgende maand" ${volgende ? '' : 'disabled'}>›</button></div>
<div class="kalender">${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map(d => `<span>${d}</span>`).join('')}${'<i></i>'.repeat(leeg)}${dagen}</div>
<div id="tijden" style="margin-top:1.4rem">${s.dag ? `<h2>${lang(s.dag)}</h2>${zaterdag() ? `<p>Op zaterdag betaal je ${euro(P.zaterdag)} extra per afspraak.</p>` : ''}${deel('Ochtend', 0, 12)}${deel('Middag', 12, 17)}${deel('Avond', 17, 24)}` : '<p>Kies een dag, dan zie je de tijden.</p>'}</div>
${melding}<div class="knoppen"><button class="knop" type="button" data-naar="4">Verder</button>${terug(2)}</div>`;
  },

  4: () => `<h1>Wat is je mailadres?</h1>
<form id="form" novalidate><label>E-mailadres<input name="email" type="email" autocomplete="email" inputmode="email" value="${esc(s.email)}" aria-describedby="fout"></label>${melding}
<p class="klein" style="margin-top:.6rem">Je mailadres blijft in je browser. We bewaren het niet.</p>
<div class="overzicht" style="margin-top:1.4rem">
<div><h2>Test <button class="tekstknop" type="button" data-naar="1">Wijzig</button></h2>${regels().map((r, i) => `<p class="regel"><span>Persoon ${i + 1}: ${r[0]}</span><span>${euro(r[1])}</span></p>`).join('')}${zaterdag() ? `<p class="regel"><span>Zaterdag</span><span>${euro(P.zaterdag)}</span></p>` : ''}</div>
<div><h2>Stad <button class="tekstknop" type="button" data-naar="2">Wijzig</button></h2><p>${plaats()}</p></div>
<div><h2>Dag en tijd <button class="tekstknop" type="button" data-naar="3">Wijzig</button></h2><p>${lang(s.dag)}, ${s.tijd}<br>${duur()} minuten</p></div>
<div><p class="totaal" style="padding:0"><span>Totaal</span><span>${euro(totaal())}</span></p></div></div>
<div class="knoppen"><button class="knop" type="submit">Betalen</button>${terug(3)}</div></form>`,

  5: () => `<div class="niet-gemaakt"><h1>We zijn nog niet open</h1><p><b>Je hebt geen afspraak en je hebt niets betaald.</b> Je hoeft ook niets af te zeggen.</p><p>Sorry. We willen deze kliniek beginnen en wilden eerst weten of mensen hier echt een afspraak zouden maken. Dat weten we nu een beetje beter, dankzij jou. Je mailadres hebben we niet bewaard.</p></div>
<h2>Hier kun je vandaag terecht</h2>
<div class="uitkomst"><h3>Je huisarts</h3><p>Bel en zeg dat je aan schurft denkt. Je huisarts kijkt naar je huid en kan meestal zeggen of het schurft is. Je betaalt geen eigen risico voor het bezoek.</p></div>
<div class="uitkomst"><h3>De GGD</h3><p>Voor vragen, of als er meer mensen in je huis of op school jeuk hebben. <a href="https://www.ggd.nl/" rel="noopener">Zoek je GGD</a></p></div>
<div class="uitkomst"><h3>Thuisarts</h3><p>Hier lees je hoe je jezelf en je huisgenoten behandelt. <a href="https://www.thuisarts.nl/schurft" rel="noopener">Naar Thuisarts</a></p></div>
${SK.mailAan ? `<form id="mailform" class="vak" novalidate style="margin-top:1.6rem"><h2>Mail me als jullie opengaan</h2><label>E-mailadres<input name="email" type="email" autocomplete="email" value="${esc(s.email)}"></label><label class="vinkje"><input type="checkbox" name="ok"><span>Bewaar mijn mailadres en stuur me één mail als de kliniek opengaat. <a href="${basis}privacybeleid/#mail" target="_blank">Lees hoe we ermee omgaan</a></span></label>${melding}<p style="margin:1.1rem 0 0"><button class="knop" type="submit">Mail me</button></p></form>` : ''}
<p class="knoppen"><a class="knop${SK.mailAan ? ' rand' : ''}" href="${basis}schurft-herkennen/">Kijk je huid na</a><a href="${basis}wasinstructies/">Wasinstructies</a></p>`,
};

function zijkant() {
  zij.hidden = s.stap >= 4;
  zij.innerHTML = `<h2>Jouw keuze</h2>${regels().map(r => `<p class="regel"><span>${r[0]}</span><span>${euro(r[1])}</span></p>`).join('')}${zaterdag() ? `<p class="regel"><span>Zaterdag</span><span>${euro(P.zaterdag)}</span></p>` : ''}${s.plaats ? `<p>${plaats()}</p>` : ''}<p>${s.dag ? lang(s.dag) + (s.tijd ? `, ${s.tijd}` : '') : duur() + ' minuten'}</p><p class="totaal" style="margin:0"><span>Totaal</span><span>${euro(totaal())}</span></p>`;
}
function teken() {
  el.innerHTML = S[s.stap](); zijkant();
  alle('.voortgang li').forEach((li, i) => { li.className = i + 1 < s.stap ? 'gehad' : i + 1 === s.stap ? 'nu' : ''; if (i + 1 === s.stap) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
  $('.voortgang').hidden = s.stap === 5;
}
const fout = t => { const f = $('#fout'); f.textContent = t; f.hidden = false; f.scrollIntoView({ block: 'center' }); };
const goed = m => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m);

el.addEventListener('change', e => {
  const t = e.target;
  if (/^p\d$/.test(t.name)) { const i = +t.name[1]; s.personen[i] = t.value; teken(); $(`[name=p${i}]:checked`).focus(); }
  if (t.name === 'plaats') { s.plaats = t.value; zijkant(); $('#fout').hidden = true; }
});
el.addEventListener('input', e => {
  if (e.target.name !== 'email') return;
  if (e.target.form.id === 'form') s.email = e.target.value.trim();
  if (goed(e.target.value.trim())) { e.target.classList.remove('ongeldig'); e.target.removeAttribute('aria-invalid'); $('#fout').hidden = true; }
});
el.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('erbij' in d) { s.personen.push('test'); teken(); $(`[name=p${s.personen.length - 1}]:checked`).focus(); }
  else if (d.weg) { s.personen.splice(+d.weg, 1); teken(); $('[data-erbij]').focus(); }
  else if (d.maand) { s.maand = new Date(s.maand.getFullYear(), s.maand.getMonth() + +d.maand, 1); teken(); }
  else if (d.dag) {
    const [j, m, g] = d.dag.split('-'); s.dag = new Date(j, m - 1, g); teken();
    $(`[data-dag="${d.dag}"]`).focus({ preventScroll: true });
    if (matchMedia('(max-width:920px)').matches) $('#tijden').scrollIntoView({ block: 'start' });
  }
  else if (d.tijd) { s.tijd = d.tijd; alle('[data-tijd]').forEach(x => x.setAttribute('aria-pressed', x === b)); zijkant(); $('#fout').hidden = true; }
  else if (d.naar) {
    const n = +d.naar;
    if (n > s.stap) {
      if (s.stap === 2 && !s.plaats) return fout('Kies eerst een stad.');
      if (s.stap === 3 && !s.dag) return fout('Kies eerst een dag.');
      if (s.stap === 3 && !s.tijd) return fout('Kies nog een tijd.');
      if (s.stap === 2) tel('place', { plaats: s.plaats });
      if (s.stap === 3) tel('time', { plaats: s.plaats, dag: iso(s.dag), tijd: s.tijd });
    }
    naar(n);
  }
});
el.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, i = f.elements.email, m = i.value.trim();
  if (!goed(m)) { i.classList.add('ongeldig'); i.setAttribute('aria-invalid', true); fout('Dit mailadres klopt niet.'); i.focus(); return; }
  if (f.id === 'form') {
    s.email = m;
    if (!s.plaats) return naar(2); if (!s.dag || !s.tijd) return naar(3);
    tel('email'); tel('pay', { plaats: s.plaats, dag: iso(s.dag), tijd: s.tijd, aantal: s.personen.length, test: s.personen[0], bedrag: totaal() });
    s.klaar = true; naar(5); return;
  }
  if (!f.elements.ok.checked) return fout('Zet eerst het vinkje, anders mogen we je mailadres niet bewaren.');
  try {
    const r = await fetch(SK.meting.replace(/\/t$/, '/mail'), { method: 'POST', credentials: 'omit', body: JSON.stringify({ email: m, ok: true, proef }) });
    if (!r.ok) throw 0; const { weg } = await r.json();
    f.innerHTML = `<h2>Je hoort van ons</h2><p>We sturen je één mail als we opengaan. Bedenk je je? <a href="${basis}afmelden/?c=${encodeURIComponent(weg)}">Verwijder mijn mailadres</a>. Bewaar die link.</p>`;
  } catch { fout('Dat lukte niet. Je mailadres is niet bewaard. Probeer het later nog eens.'); }
});
tel('start');
teken();
})();
