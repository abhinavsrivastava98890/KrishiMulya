export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'API route not found' });
}

export function errorHandler(err, _req, res, _next) {
  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Receipt file must be 5 MB or smaller.' });
  }
  const status = err?.status || 500;
  const message = err?.message || 'Internal server error';
  if (status >= 500) {
    console.error('[KrishiMulya API Error]', err);
  }
  res.status(status).json({
    error: message,
    ...(err?.details ? { details: err.details } : {}),
  });
}
