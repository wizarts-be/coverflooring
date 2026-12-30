const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const stil = matchMedia('(prefers-reduced-motion: reduce)').matches;
const nl = n => n.toLocaleString('nl-BE', { maximumFractionDigits: 1 });

// Antwoord bovenaan gaat mee naar de aanvraag
$$('[name=plek]').forEach(r => r.addEventListener('change', () => { $('#soort').value = r.value; }));

// De strook ook met de muis verslepen
const strook = $('.strook'); let start = null, bewogen = false;
strook.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0) { start = { x: e.clientX, s: strook.scrollLeft }; bewogen = false; } });
addEventListener('pointermove', e => { if (!start) return; const d = e.clientX - start.x; if (Math.abs(d) > 5) { bewogen = true; strook.classList.add('sleep'); } if (bewogen) strook.scrollLeft = start.s - d; });
addEventListener('pointerup', () => { start = null; strook.classList.remove('sleep'); });
strook.addEventListener('click', e => { if (bewogen) { e.preventDefault(); bewogen = false; } }, true);
strook.addEventListener('dragstart', e => e.preventDefault());

// Parallax op een beeld: de folie
const folie = $('.folie'), fimg = $('.folie img');
if (!stil) {
  const zet = () => { const r = folie.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight) return; const p = (r.top + r.height / 2 - innerHeight / 2) / (innerHeight / 2 + r.height / 2); fimg.style.transform = `translate3d(0,${(-p * 6).toFixed(2)}%,0)`; };
  addEventListener('scroll', () => requestAnimationFrame(zet), { passive: true }); zet();
}

// De vloer op schaal, 1 eenheid is 1 meter
const plan = $('#plan'), rol = $('#rolrect'), maat = $('#maat');
let zicht = [-2, -2, 44, 24], loop = 0;
function teken(uitrollen) {
  const l = parseFloat($('#l').value), b = parseFloat($('#b').value), goed = l >= 1 && l <= 200 && b >= 1 && b <= 200;
  $('#f-maat').hidden = goed; [['#l', l], ['#b', b]].forEach(([s, v]) => $(s).setAttribute('aria-invalid', !(v >= 1 && v <= 200)));
  if (!goed) return false;
  const st = $('[name=staal]:checked'), tegel = st.dataset.i === 'concord', m2 = nl(l * b) + ' m²';
  const x = 20 - l / 2, y = 10 - b / 2;
  $$('.mat').forEach(m => { m.setAttribute('x', x); m.setAttribute('y', y); m.setAttribute('width', l); m.setAttribute('height', b); });
  $('#naad').setAttribute('patternTransform', `translate(${x} ${y})`);
  $('#naden').toggleAttribute('hidden', !tegel); $('#naden').style.display = tegel ? '' : 'none';
  $('#stofbeeld').setAttribute('href', `img/st-${st.dataset.i}.jpg`);
  maat.textContent = m2; maat.classList.toggle('donker', 'licht' in st.dataset);
  $('#som').textContent = `${m2} ${st.value}` + (tegel ? `, ${nl(Math.ceil(l / 2) * Math.ceil(b))} tegels van 2 op 1 meter` : ''); $('#knopmaat').textContent = m2;
  $('#plan-t').textContent = `Een vloer van ${nl(l)} op ${nl(b)} meter, op schaal getekend op een handbalveld`;
  const groot = l > 34 && b > 15, bo = $('#boven'); bo.toggleAttribute('hidden', !groot); bo.style.display = groot ? '' : 'none'; bo.setAttribute('stroke', 'licht' in st.dataset ? '#101820' : '#fff'); bo.setAttribute('stroke-opacity', '.75'); maat.setAttribute('x', groot ? 30 : 20); maat.setAttribute('y', 10);
  const w = Math.max(44, l * 1.12), h = Math.max(24, b * 1.12), doel = [20 - w / 2, 10 - h / 2, w, h], van = zicht.slice(), t0 = performance.now(), duur = stil ? 1 : 650;
  maat.setAttribute('font-size', Math.max(.6, Math.min(l / m2.length * 1.35, b * .55, w * .075, groot ? 3.2 : 99)));
  cancelAnimationFrame(loop);
  (function stap(t) {
    const p = Math.min(1, Math.max(0, (t - t0) / duur)), e = 1 - Math.pow(1 - p, 4);
    zicht = van.map((v, i) => v + (doel[i] - v) * e); plan.setAttribute('viewBox', zicht.join(' '));
    rol.setAttribute('x', x); rol.setAttribute('y', y); rol.setAttribute('height', b); rol.setAttribute('width', uitrollen ? l * e : l); maat.style.opacity = uitrollen ? Math.max(0, p * 3 - 2) : 1;
    if (p < 1) loop = requestAnimationFrame(stap);
  })(t0);
  return true;
}
['#l', '#b'].forEach(s => $(s).addEventListener('input', () => teken(false)));
$$('[name=staal]').forEach(r => r.addEventListener('change', () => teken(true)));
teken(false);
if (!stil) new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); teken(true); } }, { threshold: .45 }).observe(plan);

const form = $('.bon'), contact = $('#contact'), fc = $('#f-contact');
const check = () => { const v = contact.value.trim(), ok = /^\S+@\S+\.\S+$/.test(v) || v.replace(/\D/g, '').length >= 8; fc.hidden = ok; contact.setAttribute('aria-invalid', !ok); return ok; };
contact.addEventListener('blur', () => { if (contact.value) check(); });
contact.addEventListener('input', () => { if (!fc.hidden) check(); });
form.addEventListener('submit', e => { e.preventDefault(); const a = teken(false), c = check(); $('.ok').textContent = a && c ? 'Dit is een ontwerp: het formulier verstuurt nog niets.' : ''; if (!a) $('#l').focus(); else if (!c) contact.focus(); });
