export default function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ message: 'Method not allowed' });
  }

  // These widget values are intended for the browser; read them at runtime.
  const env = process.env;
  const widgetId = env.NEXT_PUBLIC_MSG91_WIDGET_ID;
  const tokenAuth = env.NEXT_PUBLIC_MSG91_TOKEN_AUTH;
  if (!widgetId || !tokenAuth) return res.status(503).json({ message: 'Mobile verification is not configured.' });
  return res.status(200).json({ widgetId, tokenAuth });
}
