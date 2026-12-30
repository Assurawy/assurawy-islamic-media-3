import { strict as assert } from "node:assert";
import { checkRateLimit, clientIp, isRateLimited, resetRateLimit } from "../lib/rate-limit";
import { generateCertificateNo } from "../lib/certificate-number";
import { getDictionary } from "../lib/i18n";

const rateLimitKey = "security-test-" + Date.now();
const first = checkRateLimit(rateLimitKey, { limit: 2, windowMs: 60_000 });
const second = checkRateLimit(rateLimitKey, { limit: 2, windowMs: 60_000 });
const third = checkRateLimit(rateLimitKey, { limit: 2, windowMs: 60_000 });

assert.equal(first.allowed, true);
assert.equal(first.remaining, 1);
assert.equal(second.allowed, true);
assert.equal(second.remaining, 0);
assert.equal(third.allowed, false);
assert.equal(isRateLimited(rateLimitKey, 2), true);
resetRateLimit(rateLimitKey);
assert.equal(isRateLimited(rateLimitKey, 2), false);

const requestWithRealIp = new Request("https://example.test", {
  headers: { "x-real-ip": "203.0.113.10", "x-forwarded-for": "198.51.100.2, 203.0.113.11" },
});
assert.equal(clientIp(requestWithRealIp), "203.0.113.10");

const requestWithForwardedIp = new Request("https://example.test", {
  headers: { "x-forwarded-for": "198.51.100.2, 203.0.113.11" },
});
assert.equal(clientIp(requestWithForwardedIp), "203.0.113.11");

const certificateNumbers = new Set(
  Array.from({ length: 100 }, () => generateCertificateNo("AIM-CERT"))
);
assert.equal(certificateNumbers.size, 100);
for (const number of certificateNumbers) {
  assert.match(number, /^AIM-CERT-\d{4}-[A-F0-9]{32}$/);
}

assert.equal(getDictionary("ha")["Active Students"], "Ɗalibai Masu Aiki");
assert.equal(getDictionary("ar")["Our Mission"], "رسالتنا");
assert.equal(getDictionary("en")["Active Students"] ?? "Active Students", "Active Students");

console.log("Security and i18n smoke tests passed.");
