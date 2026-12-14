import crypto from "node:crypto";

export function computeHmacSha256Hex(rawBuffer, secret) {
  return crypto.createHmac("sha256", secret).update(rawBuffer).digest("hex");
}

export function verifyHmacSignature(rawBuffer, signatureHeader, secret) {
  if (
    !Buffer.isBuffer(rawBuffer) ||
    typeof signatureHeader !== "string" ||
    !secret
  ) {
    return false;
  }

  const normalizedHeader = signatureHeader.startsWith("sha256=")
    ? signatureHeader.slice(7).trim()
    : signatureHeader.trim();

  const expectedHex = computeHmacSha256Hex(rawBuffer, secret);

  const receivedBuf = Buffer.from(normalizedHeader, "utf8");
  const expectedBuf = Buffer.from(expectedHex, "utf8");

  if (receivedBuf.length !== expectedBuf.length || receivedBuf.length === 0) {
    return false;
  }

  return crypto.timingSafeEqual(receivedBuf, expectedBuf);
}
