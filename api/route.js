import { handleRouteRequest } from '../server/routeHandler.js';

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  try {
    const payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const result = await handleRouteRequest(payload);
    res.status(200).json(result);
  } catch (err) {
    res.status(502).json({ error: err.message || 'Road routing unavailable' });
  }
}
