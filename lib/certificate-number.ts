import { randomBytes } from "node:crypto";

/** Generate an unpredictable, collision-resistant public certificate identifier. */
export function generateCertificateNo(prefix: "AIM-CERT" | "AIM-LVL" | "AIM-PRG"): string {
  const year = new Date().getFullYear();
  const randomPart = randomBytes(16).toString("hex").toUpperCase();
  return `${prefix}-${year}-${randomPart}`;
}
