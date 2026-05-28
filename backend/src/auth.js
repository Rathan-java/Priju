function requireAdmin(req, res, next) {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected) {
    return res.status(500).json({ error: 'server misconfigured: ADMIN_TOKEN not set' });
  }

  const header = req.get('authorization') || '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return res.status(401).json({ error: 'missing bearer token' });
  }

  const provided = match[1];
  // Constant-time-ish compare
  if (provided.length !== expected.length) {
    return res.status(401).json({ error: 'invalid token' });
  }
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) {
    mismatch |= expected.charCodeAt(i) ^ provided.charCodeAt(i);
  }
  if (mismatch !== 0) {
    return res.status(401).json({ error: 'invalid token' });
  }

  return next();
}

module.exports = { requireAdmin };
