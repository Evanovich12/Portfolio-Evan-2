// Fonction serveur Vercel : recherche d'entreprises via Google Places API (New).
// La clé (GOOGLE_PLACES_KEY) et le mot de passe (ADMIN_PASSWORD) restent dans les variables d'environnement Vercel.
const crypto = require('crypto');

const FIELDS = [
  'places.id', 'places.displayName', 'places.formattedAddress', 'places.nationalPhoneNumber',
  'places.internationalPhoneNumber', 'places.websiteUri', 'places.rating', 'places.userRatingCount',
  'places.googleMapsUri', 'places.primaryTypeDisplayName', 'places.businessStatus', 'nextPageToken'
].join(',');

// Bordeaux Métropole : cercle de 25 km autour du centre
const BIAS = { circle: { center: { latitude: 44.8378, longitude: -0.5792 }, radius: 25000 } };

const same = (a, b) => {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée' });

  const { GOOGLE_PLACES_KEY: key, ADMIN_PASSWORD: pass } = process.env;
  if (!key || !pass) return res.status(500).json({ error: 'Variables GOOGLE_PLACES_KEY / ADMIN_PASSWORD manquantes sur Vercel' });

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
  const maxPages = Math.min(Math.max(parseInt(body.pages, 10) || 1, 1), 3);

  const all = [];
  let pageToken;
  for (let p = 0; p < maxPages; p++) {
    const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': FIELDS },
      body: JSON.stringify({ textQuery: query, languageCode: 'fr', regionCode: 'FR', pageSize: 20, locationBias: BIAS, ...(pageToken ? { pageToken } : {}) })
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = (data.error && data.error.message) || ('Erreur Google ' + r.status);
      return res.status(502).json({ error: msg, partial: all });
    }
    all.push(...(data.places || []));
    pageToken = data.nextPageToken;
    if (!pageToken) break;
    await new Promise(r2 => setTimeout(r2, 300));
  }

  const places = all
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

  return res.status(200).json({ query, total: places.length, places });
};
