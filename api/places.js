// Fonction serveur Vercel : recherche d'entreprises via Google Places API (New).
// La clé (GOOGLE_PLACES_KEY) et le mot de passe (ADMIN_PASSWORD) restent dans les variables d'environnement Vercel.
// Une page de résultats (20 max) par appel : c'est la page /admin qui enchaîne les pages et quadrille la zone.
const crypto = require('crypto');

const FIELDS = [
  'places.id', 'places.displayName', 'places.formattedAddress', 'places.nationalPhoneNumber',
  'places.internationalPhoneNumber', 'places.websiteUri', 'places.rating', 'places.userRatingCount',
  'places.googleMapsUri', 'places.primaryTypeDisplayName', 'places.businessStatus', 'nextPageToken'
].join(',');

const same = (a, b) => {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const num = (v, min, max) => { const n = Number(v); return Number.isFinite(n) && n >= min && n <= max ? n : null; };

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée' });

  const { GOOGLE_PLACES_KEY: key, ADMIN_PASSWORD: pass } = process.env;
  if (!key || !pass) return res.status(500).json({ error: 'Variables GOOGLE_PLACES_KEY / ADMIN_PASSWORD manquantes sur Vercel (pense à redéployer après les avoir ajoutées)' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
  body = body || {};

  if (!same(body.password, pass)) {
    await new Promise(r => setTimeout(r, 600)); // ralentit les essais de mot de passe
    return res.status(401).json({ error: 'Mot de passe incorrect' });
  }
  if (body.check) return res.status(200).json({ ok: true });

  const query = String(body.query || '').trim().slice(0, 120);
  if (!query) return res.status(400).json({ error: 'Recherche vide' });

  const payload = { textQuery: query, languageCode: 'fr', regionCode: 'FR', pageSize: 20 };
  const r0 = body.rect || {};
  const rect = [num(r0.s, -90, 90), num(r0.w, -180, 180), num(r0.n, -90, 90), num(r0.e, -180, 180)];
  if (rect.every(v => v !== null)) {
    payload.locationRestriction = { rectangle: { low: { latitude: rect[0], longitude: rect[1] }, high: { latitude: rect[2], longitude: rect[3] } } };
  } else {
    payload.locationBias = { circle: { center: { latitude: 44.8378, longitude: -0.5792 }, radius: 25000 } };
  }
  if (/^[a-z_]{3,40}$/.test(body.type || '')) { payload.includedType = body.type; payload.strictTypeFiltering = true; }
  if (body.pageToken) payload.pageToken = String(body.pageToken).slice(0, 2000);

  let r, data;
  try {
    r = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELDS },
      body: JSON.stringify(payload)
    });
    data = await r.json().catch(() => ({}));
  } catch (e) {
    return res.status(502).json({ error: 'Google injoignable : ' + e.message });
  }
  if (!r.ok) {
    const g = data.error || {};
    return res.status(502).json({ error: `Google ${g.code || r.status} ${g.status || ''} : ${g.message || 'erreur inconnue'}`.trim() });
  }

  const raw = data.places || [];
  const places = raw
    .filter(pl => !pl.businessStatus || pl.businessStatus === 'OPERATIONAL')
    .map(pl => ({
      id: pl.id,
      name: pl.displayName && pl.displayName.text,
      type: pl.primaryTypeDisplayName && pl.primaryTypeDisplayName.text,
      address: pl.formattedAddress,
      phone: pl.nationalPhoneNumber || pl.internationalPhoneNumber || '',
      website: pl.websiteUri || '',
      rating: pl.rating || null,
      reviews: pl.userRatingCount || 0,
      maps: pl.googleMapsUri || ''
    }));

  return res.status(200).json({ count: raw.length, next: data.nextPageToken || null, places });
};
