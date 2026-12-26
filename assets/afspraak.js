'use strict';
/* Wat iemand hier invult, ook het mailadres, blijft in het geheugen van deze pagina.
   Alleen de stap wordt geteld (tel() in app.js), zonder mailadres of kenmerk van de bezoeker. */
(() => {
const el = $('#afspraak'), zij = $('#keuze'), P = SK.prijzen;
const TEST = 'Dermatoscopisch onderzoek op schurft', MIN = 20;
const STEDEN = [...SK.locaties, { slug: 'anders', naam: 'Andere stad' }];
const q = zoekdeel;
const s = {
  stap: 1, verst: 1, personen: 1,
  plaats: STEDEN.some(l => l.slug === q.get('plaats')) ? q.get('plaats') : null,
  dag: null, tijd: null, maand: null, email: '', klaar: false,
};
const vandaag = new Date(); vandaag.setHours(0, 0, 0, 0);
/* De eerste dag die te kiezen is: morgen, of eersteDag uit src/config.mjs als die later is. */
const morgen = new Date(vandaag); morgen.setDate(morgen.getDate() + 1);
const [ej, em, ed] = SK.eersteDag.split('-').map(Number), later = new Date(ej, em - 1, ed), eerste = later > morgen ? later : morgen;
const einde = new Date(vandaag); einde.setDate(einde.getDate() + 42);
/* Zelfde lijst als DICHT in dienst/meting.py. */
const DICHT = ['12-25', '12-26', '01-01'];
const twee = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${twee(d.getMonth() + 1)}-${twee(d.getDate())}`;
const lang = d => d.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const duur = () => s.personen * MIN;
const tijden = []; for (let u = 8; u < 21; u++) tijden.push(`${twee(u)}:00`, `${twee(u)}:30`);

/* Eén prijs: iedereen betaalt hetzelfde, op elke dag. */
const regels = () => Array.from({ length: s.personen }, () => [TEST, P.test]);
const totaal = () => s.personen * P.test;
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
  1: () => `<h1>Voor hoeveel personen?</h1><p>Het dermatoscopisch onderzoek duurt ${MIN} minuten en kost ${euro(P.test)} per persoon.</p>
${regels().map((r, i) => `<div class="persoon"><p class="regel"><span><b>Persoon ${i + 1}</b><br>${r[0]}</span><strong>${euro(r[1])}</strong></p>${i && i === s.personen - 1 ? `<button class="tekstknop" type="button" data-weg>Persoon ${i + 1} verwijderen</button>` : ''}</div>`).join('')}
${s.personen < 6 ? '<button class="knop rand" type="button" data-erbij>Persoon toevoegen</button>' : '<p>U kunt maximaal zes personen aanmelden.</p>'}
<p class="let-op" style="margin-top:1.4rem">Onderzoek in de eerste vier weken na een behandeling tegen schurft is weinig zinvol. De huidafwijkingen zijn dan vaak nog zichtbaar. Neem contact op met uw huisarts als er na de laatste behandeling nieuwe plekjes ontstaan, als de jeuk na twee weken weer erger wordt of als de jeuk na vier weken niet over is.</p><p class="let-op">Onderzoek in de kliniek is niet mogelijk bij dikke korsten op de huid, een verminderde afweer, koorts, een ontstoken huid of een kind jonger dan twee jaar. Neem in die gevallen contact op met uw huisarts. Kinderen tot 18 jaar komen met een ouder of een andere volwassene.</p>
<div class="knoppen"><button class="knop" type="button" data-naar="2">Verder</button></div>`,

  2: () => `<h1>Kies een stad</h1><fieldset style="display:block">${STEDEN.map(l => `<label class="optie"><input type="radio" name="plaats" value="${l.slug}" ${l.slug === s.plaats ? 'checked' : ''}><span><b>${l.naam}</b></span></label>`).join('')}</fieldset>${melding}<div class="knoppen"><button class="knop" type="button" data-naar="3">Verder</button>${terug(1)}</div>`,

  3: () => {
    const begin = s.dag || eerste;
    const m = s.maand ||= new Date(begin.getFullYear(), begin.getMonth(), 1);
    const aantal = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), leeg = (m.getDay() + 6) % 7;
    const vorige = m > eerste, volgende = new Date(m.getFullYear(), m.getMonth() + 1, 1) <= einde;
    let dagen = '';
    for (let i = 1; i <= aantal; i++) {
      const d = new Date(m.getFullYear(), m.getMonth(), i), mag = d >= eerste && d <= einde && !DICHT.includes(iso(d).slice(5));
      dagen += `<button type="button" data-dag="${iso(d)}" ${mag ? '' : 'disabled'} aria-pressed="${!!s.dag && iso(s.dag) === iso(d)}" aria-label="${lang(d)}">${i}</button>`;
    }
    const deel = (kop, a, b) => `<h3>${kop}</h3><div class="tijden">${tijden.filter(y => +y.slice(0, 2) >= a && +y.slice(0, 2) < b).map(y => `<button type="button" data-tijd="${y}" aria-pressed="${y === s.tijd}">${y}</button>`).join('')}</div>`;
    return `<h1>Kies een dag en een tijd</h1>${eerste > morgen ? `<p>Eerste afspraak vanaf ${eerste.toLocaleDateString('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })}.</p>` : ''}
<div class="maand"><button type="button" data-maand="-1" aria-label="Vorige maand" ${vorige ? '' : 'disabled'}>‹</button><h2>${m.toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' })}</h2><button type="button" data-maand="1" aria-label="Volgende maand" ${volgende ? '' : 'disabled'}>›</button></div>
<div class="kalender">${['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'].map(d => `<span>${d}</span>`).join('')}${'<i></i>'.repeat(leeg)}${dagen}</div>
<div id="tijden" style="margin-top:1.4rem">${s.dag ? `<h2>${lang(s.dag)}</h2>${deel('Ochtend', 0, 12)}${deel('Middag', 12, 17)}${deel('Avond', 17, 24)}` : '<p>Kies eerst een dag. Daarna ziet u de tijden.</p>'}</div>
${melding}<div class="knoppen"><button class="knop" type="button" data-naar="4">Verder</button>${terug(2)}</div>`;
  },

  4: () => `<h1>Vul uw e-mailadres in</h1>
<form id="form" novalidate><label>E-mailadres<input name="email" type="email" autocomplete="email" inputmode="email" value="${esc(s.email)}" aria-describedby="fout"></label>${melding}
<p class="klein" style="margin-top:.6rem">Uw e-mailadres blijft in uw browser en wordt niet bewaard.</p>
<div class="overzicht" style="margin-top:1.4rem">
<div><h2>Onderzoek <button class="tekstknop" type="button" data-naar="1">Wijzigen</button></h2>${regels().map((r, i) => `<p class="regel"><span>Persoon ${i + 1}: ${r[0]}</span><span>${euro(r[1])}</span></p>`).join('')}</div>
<div><h2>Stad <button class="tekstknop" type="button" data-naar="2">Wijzigen</button></h2><p>${plaats()}</p></div>
<div><h2>Dag en tijd <button class="tekstknop" type="button" data-naar="3">Wijzigen</button></h2><p>${lang(s.dag)}, ${s.tijd}<br>${duur()} minuten</p></div>
<div><p class="totaal" style="padding:0"><span>Totaal</span><span>${euro(totaal())}</span></p></div></div>
<div class="knoppen"><button class="knop" type="submit">Betalen</button>${terug(3)}</div></form>`,

  5: () => `<div class="niet-gemaakt"><h1>De kliniek is nog niet open</h1><p><b>U hebt geen afspraak en u hebt niets betaald.</b> Annuleren is niet nodig.</p><p>Wij onderzoeken of er behoefte is aan deze kliniek. Uw e-mailadres is niet bewaard. Onze excuses voor het ongemak.</p></div>
<h2>Waar kunt u wel terecht?</h2>
<div class="uitkomst"><h3>Uw huisarts</h3><p>Neem bij klachten die passen bij schurft contact op met uw huisarts. De huisarts bekijkt de huid en kan daarna meestal zeggen of het schurft is. Voor het bezoek betaalt u geen eigen risico.</p></div>
<div class="uitkomst"><h3>De GGD</h3><p>De GGD beantwoordt vragen over schurft en adviseert als meerdere mensen in een groep schurft hebben, bijvoorbeeld in een studentenhuis. <a href="https://www.ggd.nl/" rel="noopener">Zoek uw GGD</a></p></div>
<div class="uitkomst"><h3>Thuisarts</h3><p>Informatie over schurft en de behandeling. <a href="https://www.thuisarts.nl/schurft" rel="noopener">Schurft op Thuisarts</a></p></div>
${SK.mailAan ? `<form id="mailform" class="vak" novalidate style="margin-top:1.6rem"><h2>Bericht bij opening</h2><label>E-mailadres<input name="email" type="email" autocomplete="email" value="${esc(s.email)}"></label><label class="vinkje"><input type="checkbox" name="ok"><span>Bewaar mijn e-mailadres en stuur één bericht als de kliniek opengaat. <a href="${basis}privacybeleid/#mail" target="_blank">Privacybeleid</a></span></label>${melding}<p style="margin:1.1rem 0 0"><button class="knop" type="submit">Verzenden</button></p></form>` : ''}
<p><a href="${basis}wasinstructies/">Wasinstructies bij schurft</a></p>`,
};

function zijkant() {
  zij.hidden = s.stap >= 4;
  zij.innerHTML = `<h2>Uw keuze</h2>${regels().map(r => `<p class="regel"><span>${r[0]}</span><span>${euro(r[1])}</span></p>`).join('')}${s.plaats ? `<p>${plaats()}</p>` : ''}<p>${s.dag ? lang(s.dag) + (s.tijd ? `, ${s.tijd}` : '') : duur() + ' minuten'}</p><p class="totaal" style="margin:0"><span>Totaal</span><span>${euro(totaal())}</span></p>`;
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
  if (t.name === 'plaats') { s.plaats = t.value; zijkant(); $('#fout').hidden = true; }
});
el.addEventListener('input', e => {
  if (e.target.name !== 'email') return;
  if (e.target.form.id === 'form') s.email = e.target.value.trim();
  if (goed(e.target.value.trim())) { e.target.classList.remove('ongeldig'); e.target.removeAttribute('aria-invalid'); $('#fout').hidden = true; }
});
el.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('erbij' in d) { s.personen++; teken(); $('[data-weg]').focus(); }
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
      if (s.stap === 2 && !s.plaats) return fout('Kies eerst een stad.');
      if (s.stap === 3 && !s.dag) return fout('Kies eerst een dag.');
      if (s.stap === 3 && !s.tijd) return fout('Kies een tijd.');
      if (s.stap === 2) tel('place', { plaats: s.plaats });
      if (s.stap === 3) tel('time', { plaats: s.plaats, dag: iso(s.dag), tijd: s.tijd });
    }
    naar(n);
  }
});
el.addEventListener('submit', async e => {
  e.preventDefault(); const f = e.target, i = f.elements.email, m = i.value.trim();
  if (!goed(m)) { i.classList.add('ongeldig'); i.setAttribute('aria-invalid', true); fout('Vul een geldig e-mailadres in.'); i.focus(); return; }
  if (f.id === 'form') {
    s.email = m;
    if (!s.plaats) return naar(2); if (!s.dag || !s.tijd) return naar(3);
    tel('email'); tel('pay', { plaats: s.plaats, dag: iso(s.dag), tijd: s.tijd, aantal: s.personen, test: 'test', bedrag: totaal() });
    s.klaar = true; naar(5); return;
  }
  if (!f.elements.ok.checked) return fout('Geef eerst toestemming om uw e-mailadres te bewaren.');
  try {
    const r = await fetch(SK.meting.replace(/\/t$/, '/mail'), { method: 'POST', credentials: 'omit', body: JSON.stringify({ email: m, ok: true, proef }) });
    if (!r.ok) throw 0; const { weg } = await r.json();
    f.innerHTML = `<h2>Uw e-mailadres is bewaard</h2><p>U ontvangt één bericht als de kliniek opengaat. <a href="${basis}afmelden/?c=${encodeURIComponent(weg)}">E-mailadres verwijderen</a>. Bewaar deze link.</p>`;
  } catch { fout('Het verzenden is niet gelukt. Uw e-mailadres is niet bewaard. Probeer het later opnieuw.'); }
});
tel('start');
teken();
})();
