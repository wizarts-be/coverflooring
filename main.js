const $ = s => document.querySelector(s);
const stil = matchMedia('(prefers-reduced-motion: reduce)').matches, smal = matchMedia('(max-width: 820px)');

// Het tapijt rolt uit terwijl je scrolt
if (!stil) {
  const vak = $('.rol'), doek = $('.rol canvas'), pen = doek.getContext('2d'), sets = {};
  let kleur = document.querySelector('.stalen input:checked').value, fade = null;
  let nu = 0, doel = 0, bezig = false, vorige = '';
  const set = () => { const k = smal.matches ? 'm' : 'd', n = k === 'm' ? 30 : 40; return sets[kleur + k] ||= Array.from({ length: n }, (_, i) => { const b = new Image(); b.src = `rol/${kleur}-${k}${String(i).padStart(2, '0')}.webp`; b.decode().then(() => { b.klaar = true; if (!bezig) teken(); }).catch(() => {}); return b; }); };
  function teken() {
    const s = set(); let i = Math.round(nu * (s.length - 1)); while (i > 0 && !s[i].klaar) i--;
    if (!s[i].klaar || vorige === s[i].src) return;
    if (doek.width !== s[i].naturalWidth) { doek.width = s[i].naturalWidth; doek.height = s[i].naturalHeight; }
    pen.drawImage(s[i], 0, 0); vorige = s[i].src; vak.classList.add('aan');
  }
  // Andere kleur: de nieuwe rol komt in de plaats en rolt opnieuw uit tot waar je was
  document.querySelectorAll('.stalen input').forEach(r => r.addEventListener('change', () => {
    kleur = r.value; const s = set(), n = Math.min(3, s.length); fade = kleur;
    Promise.all(s.slice(0, n).map(b => b.decode().catch(() => {}))).then(() => { if (fade !== kleur) return; nu = Math.max(0, doel - .3); vorige = ''; if (!bezig) { bezig = true; requestAnimationFrame(stap); } });
  }));
  const stap = () => { nu += (doel - nu) * .16; if (Math.abs(doel - nu) < .002) nu = doel; teken(); if (nu !== doel) requestAnimationFrame(stap); else bezig = false; };
  const meet = () => {
    const r = vak.getBoundingClientRect(), v = smal.matches ? innerHeight * .75 : 70;
    doel = Math.min(1, Math.max(0, smal.matches ? (innerHeight * .55 - r.top) / v + .1 : (76 - r.top) / (r.height * .7)));
    if (!bezig) { bezig = true; requestAnimationFrame(stap); }
    document.querySelectorAll('.macro img').forEach(b => { const q = b.closest('.macro').getBoundingClientRect(); if (q.bottom > 0 && q.top < innerHeight) b.style.transform = `translate3d(0,${(Math.max(-1, Math.min(1, (q.top + q.height / 2 - innerHeight / 2) / innerHeight)) * q.height * -.028).toFixed(1)}px,0)`; });
  };
  addEventListener('scroll', meet, { passive: true }); addEventListener('resize', () => { vorige = ''; meet(); }); set(); meet();
}

// Gekozen kleur in tekst en bij het staal
let gekozen = 'Donkergroen';
document.querySelectorAll('.stalen input').forEach(r => r.addEventListener('change', () => { gekozen = r.dataset.naam; $('.opgerold').src = `img/opgerold-${r.value}.webp`; $('.stalen legend b').textContent = gekozen; if ($('#staalkleur').textContent) $('#staalkleur').textContent = ' in ' + gekozen.toLowerCase(); if (stil) { $('.rol source').srcset = `rol/${r.value}-m00.webp`; $('.rol img').src = `rol/${r.value}-d00.webp`; } }));

// Toepassing kiezen: uitleg klapt open en het product wisselt
const plekken = [...document.querySelectorAll('.plek')], beelden = [...document.querySelectorAll('.toon img')];
plekken.forEach((p, i) => p.querySelector('button').addEventListener('click', () => plekken.forEach((q, n) => { q.classList.toggle('open', n === i); q.querySelector('button').setAttribute('aria-expanded', n === i); beelden[n].classList.toggle('aan', n === i); })));

// Projectfoto wisselt mee met de lijst
const fotos = [...document.querySelectorAll('.foto img')], knoppen = [...document.querySelectorAll('.lijst button')];
knoppen.forEach((k, i) => { const kies = () => {
  if (fotos[i].classList.contains('aan')) return;
  fotos.forEach(f => { f.classList.toggle('was', f.classList.contains('aan')); f.classList.remove('aan'); });
  fotos[i].classList.add('aan'); knoppen.forEach(n => n.setAttribute('aria-pressed', n === k));
}; k.addEventListener('click', kies); k.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { fotos.forEach(f => { f.loading = 'eager'; }); kies(); } }); });

document.querySelector('[data-staal]').addEventListener('click', () => { $('#staal').checked = true; $('#staalkleur').textContent = ' in ' + gekozen.toLowerCase(); });
const contact = $('#contact'), fout = $('#fout');
const goed = () => { const v = contact.value.trim(), ok = /^\S+@\S+\.\S+$/.test(v) || v.replace(/\D/g, '').length >= 8; fout.hidden = ok; contact.setAttribute('aria-invalid', !ok); return ok; };
contact.addEventListener('blur', () => { if (contact.value) goed(); });
contact.addEventListener('input', () => { if (!fout.hidden) goed(); });
$('form').addEventListener('submit', e => { e.preventDefault(); const ok = goed(); $('.ok').textContent = ok ? 'Dit is een ontwerp: het formulier verstuurt nog niets.' : ''; if (!ok) contact.focus(); });
