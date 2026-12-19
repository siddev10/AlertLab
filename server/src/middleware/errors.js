export function notFound(_req, res) {
  res.status(404).json({ success: false, message: 'Route not found' });
}

export function handleError(error, _req, res, next) {
  if (res.headersSent) return next(error);

  const messages = {
    400: 'Bad request',
    413: 'Request body too large',
    415: 'Unsupported media type',
  };
  const status = Object.hasOwn(messages, error.status) ? error.status : 500;
  const message =
    error.type === 'entity.parse.failed'
      ? 'Malformed JSON'
      : (messages[status] ?? 'Internal server error');
  res.status(status).json({ success: false, message });
}
