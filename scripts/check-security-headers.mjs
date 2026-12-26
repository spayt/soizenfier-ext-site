#!/usr/bin/env node
/**
 * Checks the security headers on REAL responses (a host, a proxy or a route
 * can drop or override what next.config.ts declares).
 *
 *   node scripts/check-security-headers.mjs http://localhost:3000   (after npm run build && npm start)
 *   node scripts/check-security-headers.mjs https://www.soizenfier.com
 *
 * Covers a page, a redirect, a static file from /public and an API route.
 * Exits 1 if any header is missing or wrong.
 */
const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/+$/, "");

const expected = {
  "content-security-policy": (v) => v.includes("frame-ancestors 'none'") && v.includes("base-uri 'self'") && v.includes("object-src 'none'"),
  "x-frame-options": (v) => v === "DENY",
  "x-content-type-options": (v) => v === "nosniff",
  "referrer-policy": (v) => v === "strict-origin-when-cross-origin",
  "permissions-policy": (v) => v.includes("camera=()") && v.includes("geolocation=()"),
  "strict-transport-security": (v) => /max-age=\d{8,}/.test(v),
};

const targets = [
  { path: "/fr/realisations", method: "GET" },
  { path: "/", method: "GET" }, // redirect to the default locale
  { path: "/NysymbImages/desktop.jpg", method: "GET" },
  { path: "/api/stripe/portal", method: "POST" }, // 401 without a token
];

let failures = 0;
for (const { path, method } of targets) {
  const res = await fetch(base + path, { method, redirect: "manual", headers: { "content-type": "application/json" }, body: method === "POST" ? "{}" : undefined });
  const problems = [];
  for (const [name, ok] of Object.entries(expected)) {
    const value = res.headers.get(name);
    if (value === null) problems.push(`${name} missing`);
    else if (!ok(value)) problems.push(`${name} = ${value}`);
  }
  if (res.headers.get("x-powered-by")) problems.push(`x-powered-by = ${res.headers.get("x-powered-by")}`);
  failures += problems.length;
  console.log(`${problems.length ? "FAIL" : "PASS"}  ${method} ${path} (${res.status})${problems.length ? ": " + problems.join("; ") : ""}`);
}
console.log(failures ? `\n${failures} problem(s)` : "\nall headers present");
process.exit(failures ? 1 : 0);
