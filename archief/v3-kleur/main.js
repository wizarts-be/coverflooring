const $ = s => document.querySelector(s);
const stil = matchMedia('(prefers-reduced-motion: reduce)').matches, smal = matchMedia('(max-width: 820px)');

// Het tapijt rolt uit terwijl je scrolt
if (!stil) {
  const vak = $('.rol'), doek = $('.rol canvas'), pen = doek.getContext('2d'), sets = {};
  let nu = 0, doel = 0, bezig = false, vorige = '';
  const set = () => { const k = smal.matches ? 'm' : 'd', n = k === 'm' ? 30 : 40; return sets[k] ||= Array.from({ length: n }, (_, i) => { const b = new Image(); b.src = `rol/${k}${String(i).padStart(2, '0')}.webp`; b.decode().then(() => { b.klaar = true; if (i === 0) { vorige = ''; teken(); } }).catch(() => {}); return b; }); };
  function teken() {
    const s = set(); let i = Math.round(nu * (s.length - 1)); while (i > 0 && !s[i].klaar) i--;
    if (!s[i].klaar || vorige === s[i].src) return;
    if (doek.width !== s[i].naturalWidth) { doek.width = s[i].naturalWidth; doek.height = s[i].naturalHeight; }
    pen.drawImage(s[i], 0, 0); vorige = s[i].src; vak.classList.add('aan');
  }
  const stap = () => { nu += (doel - nu) * .16; if (Math.abs(doel - nu) < .002) nu = doel; teken(); if (nu !== doel) requestAnimationFrame(stap); else bezig = false; };
  const meet = () => {
    const r = vak.getBoundingClientRect(), v = smal.matches ? innerHeight * .75 : 70;
    doel = Math.min(1, Math.max(0, smal.matches ? (innerHeight * .55 - r.top) / v + .1 : (76 - r.top) / (r.height * .7)));
    if (!bezig) { bezig = true; requestAnimationFrame(stap); }
    document.querySelectorAll('.p img, .macro img').forEach(b => { const q = b.closest('.p, .macro').getBoundingClientRect(); if (q.bottom > 0 && q.top < innerHeight) b.style.transform = `translate3d(0,${(Math.max(-1, Math.min(1, (q.top + q.height / 2 - innerHeight / 2) / innerHeight)) * q.height * -.028).toFixed(1)}px,0)`; });
  };
  addEventListener('scroll', meet, { passive: true }); addEventListener('resize', () => { vorige = ''; meet(); }); set(); meet();
}

// Projectfoto wisselt mee met de lijst
const fotos = [...document.querySelectorAll('.foto img')], knoppen = [...document.querySelectorAll('.lijst button')];
knoppen.forEach((k, i) => { const kies = () => {
  if (fotos[i].classList.contains('aan')) return;
  fotos.forEach(f => { f.classList.toggle('was', f.classList.contains('aan')); f.classList.remove('aan'); });
  fotos[i].classList.add('aan'); knoppen.forEach(n => n.setAttribute('aria-pressed', n === k));
}; k.addEventListener('click', kies); k.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { fotos.forEach(f => { f.loading = 'eager'; }); kies(); } }); });

document.querySelector('[data-staal]').addEventListener('click', () => { $('#staal').checked = true; });
const contact = $('#contact'), fout = $('#fout');
const goed = () => { const v = contact.value.trim(), ok = /^\S+@\S+\.\S+$/.test(v) || v.replace(/\D/g, '').length >= 8; fout.hidden = ok; contact.setAttribute('aria-invalid', !ok); return ok; };
contact.addEventListener('blur', () => { if (contact.value) goed(); });
contact.addEventListener('input', () => { if (!fout.hidden) goed(); });
$('form').addEventListener('submit', e => { e.preventDefault(); const ok = goed(); $('.ok').textContent = ok ? 'Dit is een ontwerp: het formulier verstuurt nog niets.' : ''; if (!ok) contact.focus(); });
