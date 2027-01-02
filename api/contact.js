// Fonction serveur Vercel : envoie les messages de la page contact à evangc1212@gmail.com via Resend.
// La clé (RESEND_API_KEY) reste dans les variables d'environnement Vercel.
// Sans clé, la fonction répond 501 et la page contact utilise FormSubmit en secours.
const TO = 'evangc1212@gmail.com';
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n) => String(s || '').trim().slice(0, n);

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée' });

  const key = process.env.RESEND_API_KEY;
  if (!key) return res.status(501).json({ fallback: true, error: 'RESEND_API_KEY manquante sur Vercel' });

  let b = req.body;
  if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
  b = b || {};
  if (b._honey) return res.status(200).json({ ok: true }); // robot : on fait semblant

  const brief = b.kind === 'brief';
  const d = {
    prenom: clip(b.prenom, 80), nom: clip(b.nom, 80), email: clip(b.email, 160),
    tel: clip(b.tel, 40), message: clip(b.message, 5000)
  };
  // questionnaire de projet : jusqu'à 40 réponses libres, en plus de l'identité
  const extra = brief && b.fields && typeof b.fields === 'object'
    ? Object.entries(b.fields).slice(0, 40).map(([k, v]) => [clip(k, 80), clip(Array.isArray(v) ? v.join(', ') : v, 3000)]).filter(([k, v]) => k && v)
    : [];
  if (!d.prenom || !d.nom || !/^\S+@\S+\.\S+$/.test(d.email) || (!brief && !d.message) || (brief && !extra.length)) {
    return res.status(400).json({ error: 'Champs manquants ou email invalide' });
  }

  const rows = [['Prénom', d.prenom], ['Nom', d.nom], ['Email', d.email], ['Téléphone', d.tel || '—']]
    .map(([k, v]) => `<tr><td style="padding:6px 14px 6px 0;color:#777">${k}</td><td style="padding:6px 0"><b>${esc(v)}</b></td></tr>`).join('');
  const answers = extra.map(([k, v]) => `<tr><td style="padding:10px 14px 10px 0;color:#777;vertical-align:top;width:34%">${esc(k)}</td><td style="padding:10px 0;white-space:pre-wrap">${esc(v)}</td></tr>`).join('');
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;color:#111">
    <p style="font-size:18px"><b>${brief ? 'Nouveau questionnaire de projet' : 'Nouveau message depuis evanstudio.site'}</b></p>
    <table>${rows}</table>
    ${brief ? `<table style="margin-top:18px;border-top:1px solid #ddd;width:100%">${answers}</table>` : `<p style="margin-top:18px;white-space:pre-wrap;border-left:3px solid #2f5bff;padding-left:12px">${esc(d.message)}</p>`}
    <p style="color:#999;font-size:12px">Clique sur « Répondre » pour écrire directement à ${esc(d.email)}.</p></div>`;
  const text = (brief ? extra.map(([k, v]) => `${k} : ${v}`).join('\n\n') : d.message) + `\n\n${d.prenom} ${d.nom}\n${d.email}\n${d.tel}`;

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || 'Portfolio Evan <onboarding@resend.dev>',
        to: [TO], reply_to: d.email,
        subject: `${brief ? 'Questionnaire projet' : 'Nouveau message du portfolio'} — ${d.prenom} ${d.nom}`,
        html, text
      })
    });
    if (!r.ok) {
      const t = await r.text();
      return res.status(502).json({ error: 'Resend ' + r.status + ' : ' + t.slice(0, 200) });
    }
    return res.status(200).json({ ok: true });
  } catch (e) {
    return res.status(502).json({ error: 'Envoi impossible : ' + (e && e.message) });
  }
};
