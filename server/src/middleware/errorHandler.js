export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'API route not found' });
}

export function errorHandler(err, _req, res, _next) {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Uploaded file exceeds the allowed size limit.' });
  }
  if (err?.code === '22P02') {
    return res.status(400).json({ error: 'Invalid identifier or value format.' });
  }
  if (err?.code === '22003') {
    return res.status(400).json({ error: 'Numeric value is out of the allowed range.' });
  }
  if (err?.code === '23505') {
    return res.status(409).json({
      error: 'A record with this unique value already exists (duplicate phone, email, or slug).',
    });
  }
  const status = err?.status || 500;
  const message = err?.message || 'Internal server error';
  if (status >= 500) {
    console.error('[KrishiMulya API Error]', err);
  }
  res.status(status).json({
    error: status >= 500 ? 'Internal server error' : message,
    ...(err?.details ? { details: err.details } : {}),
  });
}
