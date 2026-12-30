const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover: hover) and (min-width: 861px)');

// Kop: wit zodra je de opening voorbij bent, weg bij omlaag scrollen
const top_ = $('.top'); let lastY = 0;
const bar = () => { const y = scrollY; top_.classList.toggle('vast', y > innerHeight * .7); top_.classList.toggle('weg', y > 160 && y > lastY + 2 && !$('.mob').open); if (Math.abs(y - lastY) > 2) lastY = y; };
addEventListener('scroll', bar, { passive: true }); bar();
$$('.mob nav a').forEach(a => a.addEventListener('click', () => { $('.mob').open = false; }));

// Toepassingen: het paneel onder de muis of met focus gaat open
const panels = $$('.paneel'), open = p => panels.forEach(q => q.classList.toggle('open', q === p));
panels.forEach(p => { p.addEventListener('pointerenter', () => fine.matches && open(p)); p.addEventListener('focus', () => open(p)); });

// Met en zonder vloer
const box = $('.schuif'), range = $('input', box); let touched = false;
const setX = v => { box.style.setProperty('--x', v + '%'); range.value = v; };
range.addEventListener('input', () => { touched = true; box.style.setProperty('--x', range.value + '%'); });

// Kleuren: het nieuwe tapijt rolt over het vorige
const sec = $('.kleuren'), [under, over] = $$('.stof'), naam = $('.kleurnaam'); let staal = 'Orange', rol;
$$('input[name=kleur]').forEach(i => i.addEventListener('change', () => {
  staal = i.dataset.n; const url = `url(img/st-${i.value}.jpg)`; rol?.finish(); over.style.backgroundImage = url;
  rol = over.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], { duration: calm ? 1 : 900, easing: 'cubic-bezier(.7,0,.2,1)' });
  setTimeout(() => { naam.textContent = i.dataset.n; sec.dataset.licht = i.dataset.licht || 0; }, calm ? 0 : 420);
  rol.onfinish = () => { under.style.backgroundImage = url; };
}));
$('[data-staal]').addEventListener('click', () => { $('[name=staal]').checked = true; $('.vink b').textContent = ': ' + staal; });

// Formulier: voorstel, nog niet gekoppeld
const form = $('form'), contact = form.elements.contact, fout = $('#fout'); form.elements.datum.min = new Date().toLocaleDateString('sv');
form.addEventListener('submit', e => { e.preventDefault(); const bad = !contact.value.trim(); fout.hidden = !bad; contact.setAttribute('aria-invalid', bad); if (bad) contact.focus(); $('.ok').textContent = bad ? '' : 'Dit is een ontwerp: het formulier verstuurt nog niets.'; });
contact.addEventListener('input', () => { if (contact.value.trim()) { fout.hidden = true; contact.setAttribute('aria-invalid', false); } });

if (window.gsap && !calm) {
  gsap.registerPlugin(ScrollTrigger);
  const lenis = new Lenis({ lerp: .11, anchors: { offset: 0 } }); lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0);

  // Opening: de foto rolt open van onder naar boven
  gsap.timeline({ defaults: { ease: 'power4.out' } })
    .fromTo('.hero-beeld', { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3, ease: 'power3.inOut', clearProps: 'clipPath' })
    .fromTo('.hero-beeld img', { scale: 1.25 }, { scale: 1, duration: 2 }, .1)
    .from('.regel>span', { yPercent: 115, duration: 1.1, stagger: .1 }, .65)
    .from('.hero-zij', { y: 32, opacity: 0, duration: .9 }, 1);
  gsap.to('.hero-beeld', { yPercent: 22, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

  // Zin vult zich woord per woord
  const zin = $('.vul'); zin.innerHTML = zin.textContent.trim().split(/\s+/).map(w => `<span>${w}</span>`).join(' ');
  gsap.fromTo('.vul span', { opacity: .16 }, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: zin, start: 'top 78%', end: 'bottom 45%', scrub: .4 } });

  // Panelen rollen een voor een uit
  gsap.from('.paneel', { clipPath: 'inset(45% 0% 0% 0% round 6px)', duration: .9, ease: 'power3.out', stagger: .07, clearProps: 'clipPath', scrollTrigger: { trigger: '.panelen', start: 'top 96%' } });

  // De schuif toont zelf een keer wat hij doet
  const s = { v: 50 }; gsap.timeline({ scrollTrigger: { trigger: box, start: 'top 62%' }, onUpdate: () => touched || setX(s.v) }).to(s, { v: 8, duration: .8, ease: 'power2.inOut' }).to(s, { v: 88, duration: 1.4, ease: 'power2.inOut' }).to(s, { v: 58, duration: .8, ease: 'power2.inOut' });

  // Parallax in de foto's
  gsap.fromTo('.breed img', { yPercent: -7 }, { yPercent: 7, ease: 'none', scrollTrigger: { trigger: '.breed', start: 'top bottom', end: 'bottom top', scrub: true } });
  $$('.kader').forEach(k => gsap.fromTo($('img', k), { yPercent: -11 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: k, start: 'top bottom', end: 'bottom top', scrub: true } }));
  gsap.matchMedia().add('(min-width: 861px)', () => { gsap.fromTo('.duo-r', { y: 110 }, { y: -110, ease: 'none', scrollTrigger: { trigger: '.duo', start: 'top bottom', end: 'bottom top', scrub: true } }); });

  $$('h2:not(.kleuren h2), dl div, .breed-tekst').forEach(el => gsap.from(el, { y: 36, opacity: 0, duration: .7, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 99%' } }));
  gsap.from('.kleurnaam', { xPercent: 14, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top top', scrub: true } });

  // Teller en baan lopen samen
  const tel = $('[data-tel]'), n = { v: 0 }, st = { trigger: '.k-rij', start: 'top 72%' };
  gsap.to(n, { v: 5000, duration: 1.8, ease: 'power3.out', scrollTrigger: st, onUpdate: () => { tel.textContent = Math.round(n.v).toLocaleString('nl-BE'); } });
  gsap.from('.baan i', { scaleX: 0, duration: 1.8, ease: 'power3.inOut', scrollTrigger: { trigger: '.baan', start: 'top 95%' } });
  document.fonts.ready.then(() => ScrollTrigger.refresh()); addEventListener('load', () => ScrollTrigger.refresh());
}
