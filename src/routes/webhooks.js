import { Router } from "express";
import { Order, WebhookEvent } from "../models.js";
import { verifyHmacSignature } from "../hmac.js";

const router = Router();

router.post("/events", async (req, res, next) => {
  const rawBuffer = Buffer.isBuffer(req.body)
    ? req.body
    : Buffer.from(String(req.body || ""), "utf8");
  const rawText = rawBuffer.toString("utf8");
  const sigHeader = req.get("x-orderbridge-signature") || "";
  const secret = process.env.WEBHOOK_SECRET || "";

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return res.status(400).json({ error: "Invalid JSON payload" });
  }

  const eventId = String(parsed.eventId || "").trim();
  const source = parsed.source === "COURIER" ? "COURIER" : "PAYMENT";
  const eventType = String(parsed.eventType || "").trim();
  const orderReference = String(parsed.orderReference || "").trim();

  if (!eventId || !eventType || !orderReference) {
    return res
      .status(400)
      .json({ error: "eventId, eventType, and orderReference are required" });
  }

  const isValidSig = verifyHmacSignature(rawBuffer, sigHeader, secret);

  if (!isValidSig) {
    try {
      await WebhookEvent.create({
        eventId: `${eventId}-invalid-${Date.now()}`,
        source,
        eventType,
        orderReference,
        signatureValid: false,
        outcome: "REJECTED_INVALID_SIGNATURE",
        rawPayload: rawText,
      });
    } catch {
      // Ignore audit log write issues on rejected request
    }
    return res.status(401).json({ error: "Invalid HMAC signature" });
  }

  // Idempotency claim: unique index on eventId prevents double-processing retries
  try {
    await WebhookEvent.create({
      eventId,
      source,
      eventType,
      orderReference,
      signatureValid: true,
      outcome: "PROCESSED",
      rawPayload: rawText,
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return res.status(200).json({
        status: "DUPLICATE_IGNORED",
        eventId,
        message: "Event already processed",
      });
    }
    return next(err);
  }

  const order = await Order.findOne({ reference: orderReference });
  if (order) {
    if (source === "PAYMENT" && eventType === "payment.succeeded") {
      if (order.status === "PENDING_PAYMENT") {
        order.status = "PAID";
      }
    } else if (source === "COURIER") {
      if (eventType === "dispatch.assigned" && order.status === "PAID") {
        order.status = "DISPATCH_ASSIGNED";
        order.courierName = parsed.courierName || "Dispatch Rider";
        order.trackingCode =
          parsed.trackingCode || `TRK-${orderReference.slice(-6)}`;
      } else if (
        eventType === "delivery.completed" &&
        ["PAID", "DISPATCH_ASSIGNED"].includes(order.status)
      ) {
        order.status = "DELIVERED";
      }
    }
    await order.save();
  }

  return res.status(200).json({
    status: "PROCESSED",
    eventId,
    orderStatus: order ? order.status : "ORDER_NOT_FOUND",
  });
});

export default router;
