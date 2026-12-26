import type { NextConfig } from "next";

/**
 * Security headers sent on every response.
 *
 * - The CSP is kept short on purpose: a strict `script-src` breaks Next.js
 *   inline scripts without nonces, and `form-action` can block redirects to
 *   Stripe Checkout. Stripe Checkout and Google sign-in are redirects/popups,
 *   not frames, so `frame-ancestors 'none'` does not affect them.
 * - No Cross-Origin-Opener-Policy: `same-origin` would break Firebase's
 *   Google sign-in popup (signInWithPopup).
 * - HSTS matches what Vercel already sends (2 years), without
 *   includeSubDomains: other subdomains are not all known to be HTTPS-only.
 */
export const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

const nextConfig: NextConfig = {
  // Don't advertise the framework (X-Powered-By: Next.js).
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
};

export default nextConfig;
