import { Router } from "express";
import crypto from "node:crypto";
import { Order } from "../models.js";

const router = Router();

const ZONE_FEES = {
  "Lagos Mainland": 2000,
  "Lagos Island": 3500,
  Interstate: 6000,
};

function isHtmx(req) {
  return req.get("HX-Request") === "true";
}

router.get("/", async (req, res, next) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).limit(50).lean();
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

router.post("/", async (req, res, next) => {
  try {
    const { channel, customerName, itemTitle, amountNgn, deliveryZone } =
      req.body;
    const numericAmount = Number(amountNgn);
    if (
      !customerName ||
      !itemTitle ||
      !Number.isFinite(numericAmount) ||
      numericAmount < 100
    ) {
      return res
        .status(400)
        .send(
          "<p>Enter valid customer name, item, and amount (at least ₦100).</p>",
        );
    }
    const fee = ZONE_FEES[deliveryZone] ?? 2500;
    const reference = `OB-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    const order = await Order.create({
      reference,
      channel: channel || "WhatsApp",
      customerName: String(customerName || "").trim(),
      itemTitle: String(itemTitle || "").trim(),
      amountNgn: Number(amountNgn),
      deliveryZone: deliveryZone || "Lagos Mainland",
      deliveryFeeNgn: fee,
    });

    if (isHtmx(req)) {
      const orders = await Order.find()
        .sort({ createdAt: -1 })
        .limit(30)
        .lean();
      res.set("HX-Trigger", "auditUpdated");
      return res.render("partials/orders-table", { orders });
    }

    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
});

router.post("/:reference/advance-delivery", async (req, res, next) => {
  try {
    const order = await Order.findOne({ reference: req.params.reference });
    if (!order) {
      return res.status(404).json({ error: "Order not found" });
    }

    if (order.status === "PAID") {
      order.status = "DISPATCH_ASSIGNED";
      order.courierName = order.courierName || "GIG / Lagos Rider";
      order.trackingCode =
        order.trackingCode ||
        `TRK-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    } else if (order.status === "DISPATCH_ASSIGNED") {
      order.status = "DELIVERED";
    }

    await order.save();

    if (isHtmx(req)) {
      const orders = await Order.find()
        .sort({ createdAt: -1 })
        .limit(30)
        .lean();
      return res.render("partials/orders-table", { orders });
    }

    res.json({ order });
  } catch (err) {
    next(err);
  }
});

export default router;
