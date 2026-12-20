// Content-Security-Policy as a <meta> tag: GitHub Pages can't send headers. Everything the site loads is its own
// (self-hosted fonts, no analytics, no CDN), so a future XSS couldn't send data anywhere.
// 'unsafe-inline' scripts: Next's static export inlines its bootstrap scripts and ThemeScript.
// Production only: `next dev` needs eval for hot reload.
const POLICY = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "frame-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

/** First thing in <head>: a meta CSP only covers what comes after it. */
export function Csp() {
  if (process.env.NODE_ENV !== "production") return null;
  return <meta httpEquiv="Content-Security-Policy" content={POLICY} />;
}
