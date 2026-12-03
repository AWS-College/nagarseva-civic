import { handleAnalyzeRequest } from '../server/analyzeHandler.js';

/**
 * Serverless / Node HTTP handler for POST /api/analyze.
 * Reads GEMINI_API_KEY strictly from server environment variables.
 */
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
    const result = await handleAnalyzeRequest(payload, {
      apiKey: process.env.GEMINI_API_KEY || '',
    });
    res.status(200).json(result);
  } catch (err) {
    res.status(400).json({ error: err.message || 'Invalid analyze request' });
  }
}
