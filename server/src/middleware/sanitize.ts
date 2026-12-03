import type { RequestHandler } from 'express';

/** Removes keys that start with "$" or contain "." so user input can never become a MongoDB operator (NoSQL injection). */
function clean(value: unknown): void {
  if (Array.isArray(value)) {
    value.forEach(clean);
    return;
  }
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    for (const key of Object.keys(obj)) {
      if (key.startsWith('$') || key.includes('.')) {
        delete obj[key];
      } else {
        clean(obj[key]);
      }
    }
  }
}

export const sanitize: RequestHandler = (req, _res, next) => {
  clean(req.body);
  clean(req.query);
  clean(req.params);
  next();
};
