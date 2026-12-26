import { describe, it, expect } from "vitest";
import nextConfig, { SECURITY_HEADERS } from "@/next.config";

// Unit level: the configuration. The real responses of the built server are
// checked by scripts/check-security-headers.mjs (a host or a proxy can drop
// or override headers).

const byKey = Object.fromEntries(SECURITY_HEADERS.map((h) => [h.key, h.value]));

describe("security headers", () => {
  it("applies them to every path", async () => {
    const rules = await nextConfig.headers!();
    expect(rules).toEqual([{ source: "/:path*", headers: SECURITY_HEADERS }]);
  });

  it("does not advertise Next.js", () => {
    expect(nextConfig.poweredByHeader).toBe(false);
  });

  it("forbids framing the site (clickjacking), old and new browsers", () => {
    expect(byKey["Content-Security-Policy"]).toContain("frame-ancestors 'none'");
    expect(byKey["X-Frame-Options"]).toBe("DENY");
  });

  it("sets the minimum set of protections", () => {
    expect(byKey).toMatchObject({
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "strict-origin-when-cross-origin",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    });
    expect(byKey["Content-Security-Policy"]).toContain("base-uri 'self'");
    expect(byKey["Content-Security-Policy"]).toContain("object-src 'none'");
    expect(byKey["Strict-Transport-Security"]).toMatch(/^max-age=\d{8,}$/);
  });

  it("keeps the flows that leave the site working", () => {
    const csp = byKey["Content-Security-Policy"];
    // form-action would block the redirect to Stripe Checkout; a strict
    // script-src needs nonces for Next.js inline scripts.
    expect(csp).not.toMatch(/form-action|script-src|default-src/);
    // same-origin COOP breaks the Firebase Google sign-in popup.
    expect(byKey["Cross-Origin-Opener-Policy"]).toBeUndefined();
  });
});
