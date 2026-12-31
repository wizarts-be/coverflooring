const contact = document.querySelector('#contact'), fout = document.querySelector('#fout'), ok = document.querySelector('.ok');
const goed = () => { const v = contact.value.trim(), g = /^\S+@\S+\.\S+$/.test(v) || v.replace(/\D/g, '').length >= 8; fout.hidden = g; contact.setAttribute('aria-invalid', !g); return g; };
contact.addEventListener('blur', () => { if (contact.value) goed(); });
contact.addEventListener('input', () => { if (!fout.hidden) goed(); });
document.querySelector('form').addEventListener('submit', e => { e.preventDefault(); const g = goed(); ok.textContent = g ? 'Dit is een ontwerp: het formulier verstuurt nog niets.' : ''; if (!g) contact.focus(); });
