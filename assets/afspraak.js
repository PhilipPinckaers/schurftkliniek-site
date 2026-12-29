'use strict';
/* De gegevens gaan pas bij "Afspraak maken" naar de afsprakendienst (SK.dienst) en nergens anders heen.
   De teller (tel() in app.js) krijgt alleen de stap, zonder naam, mailadres, telefoonnummer of kenmerk van de bezoeker. */
window.opnameStoptOpTijd = true; // opname.js begint alleen als dit bestand de keuzes afschermt en de opname stopt
(() => {
const el = $('#afspraak'), zij = $('#keuze'), P = SK.prijzen;
const TEST = 'Dermatoscopisch onderzoek op schurft', MIN = 20;
const s = {
  stap: 1, verst: 1, plek: '', personen: 1,
  dag: null, tijd: null, maand: null, naam: '', email: '', telefoon: '', toestemming: false, id: '', poging: 0, bezig: false, klaar: false,
};
const vandaag = new Date(); vandaag.setHours(0, 0, 0, 0);
/* De eerste dag die te kiezen is: morgen, of eersteDag uit src/config.mjs als die later is. */
const morgen = new Date(vandaag); morgen.setDate(morgen.getDate() + 1);
const [ej, em, ed] = SK.eersteDag.split('-').map(Number), later = new Date(ej, em - 1, ed), eerste = later > morgen ? later : morgen;
const [lj, lm, ld] = SK.laatsteDag.split('-').map(Number), slotdag = new Date(lj, lm - 1, ld);
let einde = new Date(vandaag); einde.setDate(einde.getDate() + 42); if (slotdag < einde) einde = slotdag;
/* Zelfde lijst als DICHT in dienst/meting.py. */
const DICHT = ['12-25', '12-26', '01-01'];
/* De gekozen locatie. De dienst slaat haar niet op: er is er nu één (docs/boeking.md). */
const plek = () => SK.locaties.find(l => l.slug === s.plek);
const plekadres = l => { const [straat, ...rest] = l.adres.split(', '); return `${esc(straat)}, <span class="heel">${esc(rest.join(', '))}</span>`; };
const twee = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${twee(d.getMonth() + 1)}-${twee(d.getDate())}`;
const lang = d => d.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const duur = () => s.personen * MIN;
const DAGNAAM = ['zo', 'ma', 'di', 'wo', 'do', 'vr', 'za'], min = t => +t.slice(0, 2) * 60 + +t.slice(3);
/* Begintijden per half uur; het hele onderzoek past binnen de openingstijd. */
const tijden = d => { const o = SK.tijden[DAGNAAM[d.getDay()]] || [], uit = []; if (o.length) for (let t = Math.ceil(min(o[0]) / 30) * 30; t + duur() <= min(o[1]); t += 30) uit.push(`${twee(t / 60 | 0)}:${twee(t % 60)}`); return uit; };
/* Bezette halve uren, van de afsprakendienst: { '2027-01-11': ['09:00'] }. null = niet geladen: dan is er geen tijd te kiezen. */
let bezet = null, laadt = false;
const vrij = d => { const b = bezet?.[iso(d)] || []; return tijden(d).filter(t => { for (let x = min(t); x < min(t) + duur(); x += 30) if (b.includes(`${twee(x / 60 | 0)}:${twee(x % 60)}`)) return false; return true; }); };
async function laadBezet() {
  laadt = true; bezet = null;
  try { const r = await fetch(SK.dienst + '/bezet' + (proef ? '?proef=1' : ''), { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(10000) }); if (r.status === 200) bezet = await r.json(); } catch { /* geen verbinding: bezet blijft null */ }
  laadt = false; if (s.stap !== 2) return;
  if (bezet && s.dag && !vrij(s.dag).includes(s.tijd)) s.tijd = null;
  const bericht = $('#fout')?.hidden === false && bezet ? $('#fout').textContent : ''; teken(); if (bericht) fout(bericht);
}
const kan = d => d >= eerste && d <= einde && !DICHT.includes(iso(d).slice(5)) && (bezet ? vrij(d) : tijden(d)).length > 0;

/* Eén prijs: iedereen betaalt hetzelfde, op elke dag. */
const regels = () => Array.from({ length: s.personen }, () => [TEST, P.test]);
const totaal = () => s.personen * P.test;

function naar(n, uitGeschiedenis) {
  if (n >= 3) window.stopOpname?.(); // vóór de stap met persoonlijke gegevens stopt de opname, ook na terugkeren
  s.stap = n; s.verst = Math.max(s.verst, n);
  if (!uitGeschiedenis) history.pushState({ stap: n }, '', '#stap-' + n);
  teken();
  const h = $('h1', el); h.tabIndex = -1; h.focus({ preventScroll: true });
  $('.afspraak').scrollIntoView({ block: 'start', behavior: 'instant' });
}
history.replaceState({ stap: 1 }, '', location.pathname + location.search);
addEventListener('popstate', e => {
  const n = e.state?.stap; if (!n || s.bezig) return;
  if (s.klaar) { location.replace(location.pathname); return; }
  naar(Math.min(n, s.verst), true);
});

const terug = n => `<button class="tekstknop" type="button" data-naar="${n}">Terug</button>`;
const melding = '<p class="fout" id="fout" role="alert" hidden></p>';

const S = {
  1: () => `<h1 id="kop-locatie">Kies een locatie</h1>
<div class="locatiekeuze" role="radiogroup" aria-labelledby="kop-locatie" aria-required="true">${SK.locaties.map(l => `<div class="locatie"><label><input type="radio" name="plek" value="${l.slug}"${l.slug === s.plek ? ' checked' : ''}><span><b>${esc(l.naam)}</b> ${plekadres(l)}</span></label>${l.route}</div>`).join('')}</div>
${melding}<p class="meer-locaties">Meer locaties volgen.</p>
<h2>Voor hoeveel personen?</h2><p>Het dermatoscopisch onderzoek duurt ${MIN} minuten en kost ${euro(P.test)} per persoon. U betaalt in de kliniek.</p>
<div data-geen-opname>${regels().map((r, i) => `<div class="persoon"><p class="regel"><span><b>Persoon ${i + 1}</b><br>${r[0]}</span><strong>${euro(r[1])}</strong></p>${i && i === s.personen - 1 ? `<button class="tekstknop" type="button" data-weg>Persoon ${i + 1} verwijderen</button>` : ''}</div>`).join('')}
${s.personen < 6 ? '<button class="knop rand" type="button" data-erbij>Persoon toevoegen</button>' : '<p>U kunt maximaal zes personen aanmelden.</p>'}</div>
<div class="knoppen"><button class="knop" type="button" data-naar="2">Verder</button></div>`,

  2: () => {
    const begin = s.dag || eerste;
    const m = s.maand ||= new Date(begin.getFullYear(), begin.getMonth(), 1);
    const aantal = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), leeg = (m.getDay() + 6) % 7;
    const vorige = m > eerste, volgende = new Date(m.getFullYear(), m.getMonth() + 1, 1) <= einde;
    let dagen = '';
    for (let i = 1; i <= aantal; i++) {
      const d = new Date(m.getFullYear(), m.getMonth(), i), mag = kan(d);
      dagen += `<button type="button" data-dag="${iso(d)}" ${mag ? '' : 'disabled'} aria-pressed="${!!s.dag && iso(s.dag) === iso(d)}" aria-label="${lang(d)}">${i}</button>`;
    }
    const deel = (kop, a, b) => { const t = vrij(s.dag).filter(y => +y.slice(0, 2) >= a && +y.slice(0, 2) < b); return t.length ? `<h3>${kop}</h3><div class="tijden">${t.map(y => `<button type="button" data-tijd="${y}" aria-pressed="${y === s.tijd}">${y}</button>`).join('')}</div>` : ''; };
    if (!bezet) return `<h1>Kies een dag en een tijd</h1>${laadt ? '<p>De beschikbare tijden worden geladen.</p>' : `<p class="fout" role="alert">De beschikbare tijden kunnen nu niet worden geladen. U kunt nu geen afspraak maken. Probeer het later opnieuw of bel ${SK.telTekst}.</p>`}${melding}<div class="knoppen">${laadt ? '' : '<button class="knop" type="button" data-laad>Opnieuw proberen</button>'}${terug(1)}</div>`;
    if (eerste > einde) return `<h1>Kies een dag en een tijd</h1><p>Er zijn geen dagen beschikbaar.</p>${melding}<div class="knoppen">${terug(1)}</div>`;
    return `<h1>Kies een dag en een tijd</h1>${eerste > morgen ? `<p>Eerste afspraak vanaf ${eerste.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })}.</p>` : ''}
<div data-geen-opname><div class="maand"><button type="button" data-maand="-1" aria-label="Vorige maand" ${vorige ? '' : 'disabled'}>‹</button><h2>${m.toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' })}</h2><button type="button" data-maand="1" aria-label="Volgende maand" ${volgende ? '' : 'disabled'}>›</button></div>
<div class="kalender">${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map(d => `<span>${d}</span>`).join('')}${'<i></i>'.repeat(leeg)}${dagen}</div>
<div id="tijden" style="margin-top:1.4rem">${s.dag ? `<h2>${lang(s.dag)}</h2>${deel('Ochtend', 0, 12)}${deel('Middag', 12, 17)}${deel('Avond', 17, 24)}` : '<p>Kies eerst een dag. Daarna ziet u de tijden.</p>'}</div></div>
${melding}<div class="knoppen"><button class="knop" type="button" data-naar="3">Verder</button>${terug(1)}</div>`;
  },

  3: () => `<h1>Vul uw gegevens in</h1>
<form id="form" novalidate><label>Naam<input name="naam" autocomplete="name" value="${esc(s.naam)}"></label><label>E-mailadres<input name="email" type="email" autocomplete="email" inputmode="email" value="${esc(s.email)}"></label><label>Telefoonnummer<input name="telefoon" type="tel" autocomplete="tel" inputmode="tel" value="${esc(s.telefoon)}"></label>
<label class="vinkje"><input type="checkbox" name="toestemming"${s.toestemming ? ' checked' : ''}><span>Ik geef toestemming om mijn naam, e-mailadres, telefoonnummer en afspraak te bewaren. Uit de afspraak blijkt dat ik mij laat onderzoeken op schurft. Dat is een gegeven over mijn gezondheid. <a href="${basis}privacybeleid/" target="_blank">Privacybeleid</a></span></label>${melding}
<div class="overzicht" style="margin-top:1.4rem">
<div><h2>Onderzoek <button class="tekstknop" type="button" data-naar="1">Wijzigen</button></h2>${regels().map((r, i) => `<p class="regel"><span>Persoon ${i + 1}: ${r[0]}</span><span>${euro(r[1])}</span></p>`).join('')}</div>
<div><h2>Dag en tijd <button class="tekstknop" type="button" data-naar="2">Wijzigen</button></h2><p>${lang(s.dag)}, ${s.tijd}<br>${duur()} minuten</p></div>
<div><h2>Locatie</h2><p>${esc(plek().naam)}<br>${plekadres(plek())} ${plek().route}</p></div>
<div><p class="totaal" style="padding:0"><span>Te betalen in de kliniek</span><span>${euro(totaal())}</span></p></div></div>
<p style="margin-top:1.4rem">${esc(SK.door).replace(SK.telTekst, `<a href="tel:${SK.telefoon}">${SK.telTekst}</a>`)}</p>
<div class="knoppen"><button class="knop" type="submit">Afspraak maken</button>${terug(2)}</div></form>`,

  4: () => `<h1>${proef ? 'TEST: u hebt geen echte afspraak' : 'Uw afspraak is gemaakt'}</h1>
<div class="overzicht"><div><h2>Dag en tijd</h2><p>${lang(s.dag)}, ${s.tijd}<br>${duur()} minuten, ${s.personen} ${s.personen === 1 ? 'persoon' : 'personen'}</p></div>
<div><h2>Locatie</h2><p>${esc(plek().naam)}<br>${plekadres(plek())} ${plek().route}</p></div>
<div><p class="totaal" style="padding:0"><span>Te betalen in de kliniek</span><span>${euro(totaal())}</span></p></div></div>
<h2>Annuleren of verzetten</h2><p>Dit kan kosteloos tot 24 uur van tevoren. Bel <a href="tel:${SK.telefoon}">${SK.telTekst}</a>${SK.email ? ` of stuur een e-mail naar <a href="mailto:${SK.email}">${SK.email}</a>` : ''}.</p>
<p><a href="${basis}voor-en-na-de-test/">Voorbereiding op het onderzoek</a></p>`,
};

function zijkant() {
  zij.hidden = s.stap >= 3;
  zij.innerHTML = `<h2>Uw keuze</h2>${regels().map(r => `<p class="regel"><span>${r[0]}</span><span>${euro(r[1])}</span></p>`).join('')}${plek() ? `<p>${esc(plek().naam)}<br>${plekadres(plek())}</p>` : ''}<p>${s.dag ? lang(s.dag) + (s.tijd ? `, ${s.tijd}` : '') : duur() + ' minuten'}</p><p class="totaal" style="margin:0"><span>Totaal</span><span>${euro(totaal())}</span></p>`;
}
let geprobeerd = false;
function teken() {
  if (s.stap === 2 && !bezet && !laadt && !geprobeerd) { geprobeerd = true; laadBezet(); }
  el.innerHTML = S[s.stap](); zijkant();
  alle('.voortgang li').forEach((li, i) => { li.className = i + 1 < s.stap ? 'gehad' : i + 1 === s.stap ? 'nu' : ''; if (i + 1 === s.stap) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current'); });
  
}
const fout = t => { const f = $('#fout'); f.textContent = t; f.hidden = false; f.scrollIntoView({ block: 'center' }); };
const geldig = { naam: x => x.length > 1, email: x => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(x), telefoon: x => /^\+?[\d\s()-]+$/.test(x) && x.replace(/\D/g, '').length >= 10 };
const vraag = { naam: 'Vul uw naam in.', email: 'Vul een geldig e-mailadres in.', telefoon: 'Vul een geldig telefoonnummer in.' };

el.addEventListener('input', e => {
  const i = e.target; if (i.name === 'plek') { s.plek = i.value; zijkant(); $('#fout').hidden = true; return; }
  if (i.name === 'toestemming') { s.toestemming = i.checked; if (i.checked) $('#fout').hidden = true; return; }
  if (!['naam', 'email', 'telefoon'].includes(i.name)) return;
  s[i.name] = i.value.trim();
  if (geldig[i.name](s[i.name])) { i.classList.remove('ongeldig'); i.removeAttribute('aria-invalid'); $('#fout').hidden = true; }
});
el.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || s.bezig) return; const d = b.dataset;
  if ('laad' in d) { laadBezet(); teken(); }
  else if ('erbij' in d) { s.personen++; teken(); $('[data-weg]').focus(); }
  else if ('weg' in d) { s.personen--; teken(); $('[data-erbij]').focus(); }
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
      if (!plek()) { fout('Kies eerst een locatie.'); $('[name=plek]').focus({ preventScroll: true }); return; }
      if (s.stap === 1 && s.dag && !vrij(s.dag).includes(s.tijd)) s.tijd = null; // meer personen: past niet meer binnen de openingstijd
      if (s.stap === 1 && s.dag && !kan(s.dag)) s.dag = null;
      if (s.stap === 1) geprobeerd = false, bezet = null; // elke keer verse tijden
      if (s.stap === 2 && !s.dag) return fout('Kies eerst een dag.');
      if (s.stap === 2 && !s.tijd) return fout('Kies een tijd.');
      if (s.stap === 2) tel('time', { plaats: s.plek, dag: iso(s.dag), tijd: s.tijd });
    }
    naar(n);
  }
});
el.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target; if (s.bezig) return;
  for (const k of ['naam', 'email', 'telefoon']) { const i = f.elements[k]; s[k] = i.value.trim(); if (!geldig[k](s[k])) { i.classList.add('ongeldig'); i.setAttribute('aria-invalid', true); fout(vraag[k]); i.focus(); return; } }
  s.toestemming = f.elements.toestemming.checked; if (!s.toestemming) { fout('Geef toestemming om uw gegevens te bewaren. Zonder toestemming kan de kliniek geen afspraak vastleggen.'); f.elements.toestemming.focus(); return; }
  if (!s.dag || !s.tijd || !tijden(s.dag).includes(s.tijd)) return naar(2);
  tel('email');
  /* Alleen een bevestiging van de afsprakendienst telt als afspraak. Lukt het niet, dan staat dat er.
     Eén id tot de bevestiging: gaat een antwoord verloren, dan werkt opnieuw versturen dezelfde afspraak bij, ook met een andere tijd.
     Tijdens het versturen kan niets veranderen, en de bevestiging toont precies wat is verstuurd. */
  s.id ||= [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join('');
  const v = { dag: s.dag, tijd: s.tijd, personen: s.personen }; s.bezig = true; alle('input, button', f).forEach(x => { x.disabled = true; });
  let status = 0; try { status = (await fetch(SK.dienst + '/afspraak', { method: 'POST', signal: AbortSignal.timeout(15000), credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: s.id, poging: ++s.poging, toestemming: true, naam: s.naam, email: s.email, telefoon: s.telefoon, dag: iso(s.dag), tijd: s.tijd, aantal: s.personen, proef }) })).status; } catch { /* geen verbinding: status blijft 0 */ }
  Object.assign(s, v); s.bezig = false; alle('input, button', f).forEach(x => { x.disabled = false; });
  if (s.stap !== 3) naar(3); // terugknop van de browser tijdens het versturen
  if (status === 409) { s.tijd = null; geprobeerd = false; bezet = null; naar(2); return fout('Deze tijd is niet meer beschikbaar. Kies een andere tijd.'); }
  if (status === 429) return fout(`De afspraak is niet gemaakt. Er zijn te veel aanvragen. Probeer het later opnieuw of bel ${SK.telTekst}.`);
  if (status !== 201) return fout(`Er is iets misgegaan. Uw afspraak is niet bevestigd. Probeer het opnieuw of bel ${SK.telTekst}.`);
  tel('pay', { plaats: s.plek, dag: iso(s.dag), tijd: s.tijd, aantal: s.personen, test: 'test', bedrag: totaal() });
  s.klaar = true; s.id = ''; naar(4);
});
tel('start');
teken();
})();
