import type { RequestHandler } from 'express';

/**
 * Every outside address the browser talks to. A new service has to be added here on purpose,
 * otherwise the browser refuses it, which is the point: an injected script cannot send data elsewhere.
 */
const CSP = [
  `default-src 'self'`,
  `script-src 'self'`,
  // Leaflet and React write inline style attributes; scripts stay strict.
  `style-src 'self' 'unsafe-inline' https://fonts.googleapis.com`,
  `font-src 'self' https://fonts.gstatic.com`,
  `img-src 'self' data: blob: https://*.tile.openstreetmap.org https://*.tile.opentopomap.org https://server.arcgisonline.com https://*.basemaps.cartocdn.com`,
  [
    `connect-src 'self'`,
    'https://nominatim.openstreetmap.org',
    'https://api.open-meteo.com',
    'https://router.project-osrm.org',
    'https://data.bmkg.go.id',
    'https://earthquake.usgs.gov',
    'https://www.seismicportal.eu',
    // The phone sends SOS itself when our server cannot be reached (see sosFallback.ts).
    'https://api.telegram.org',
    'https://api.callmebot.com',
  ].join(' '),
  `media-src 'self' data: blob:`,
  `worker-src 'self'`,
  `manifest-src 'self'`,
  `object-src 'none'`,
  `base-uri 'self'`,
  `form-action 'self'`,
  `frame-ancestors 'none'`,
].join('; ');

const BASE_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(self), camera=(), microphone=(), payment=(), usb=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

/** `hsts` is for HTTPS deployments only; sent over plain HTTP it would be ignored or, worse, stick to localhost. */
export function securityHeaders({ hsts }: { hsts: boolean }): RequestHandler {
  const headers = hsts ? { ...BASE_HEADERS, 'Strict-Transport-Security': 'max-age=31536000' } : BASE_HEADERS;
  return (_req, res, next) => {
    for (const [name, value] of Object.entries(headers)) res.setHeader(name, value);
    next();
  };
}
