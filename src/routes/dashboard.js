import { Router } from "express";
import { Order, WebhookEvent } from "../models.js";

const router = Router();

router.get("/", async (req, res, next) => {
  try {
    const [orders, events] = await Promise.all([
      Order.find().sort({ createdAt: -1 }).limit(30).lean(),
      WebhookEvent.find().sort({ createdAt: -1 }).limit(30).lean(),
    ]);

    res.render("index", {
      orders,
      events,
      webhookSecret: process.env.WEBHOOK_SECRET || "",
      baseUrl:
        process.env.BASE_URL || `http://localhost:${process.env.PORT || 3000}`,
    });
  } catch (err) {
    next(err);
  }
});

router.get("/partials/orders", async (req, res, next) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).limit(30).lean();
    res.render("partials/orders-table", { orders });
  } catch (err) {
    next(err);
  }
});

router.get("/partials/audit", async (req, res, next) => {
  try {
    const events = await WebhookEvent.find()
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();
    res.render("partials/audit-log", { events });
  } catch (err) {
    next(err);
  }
});

export default router;
