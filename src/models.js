import mongoose from "mongoose";

const OrderSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, unique: true, index: true },
    channel: {
      type: String,
      enum: ["WhatsApp", "Instagram", "Telegram", "Facebook"],
      required: true,
    },
    customerName: { type: String, required: true, trim: true },
    itemTitle: { type: String, required: true, trim: true },
    amountNgn: { type: Number, required: true, min: 100 },
    deliveryZone: {
      type: String,
      enum: ["Lagos Mainland", "Lagos Island", "Interstate"],
      required: true,
    },
    deliveryFeeNgn: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["PENDING_PAYMENT", "PAID", "DISPATCH_ASSIGNED", "DELIVERED"],
      default: "PENDING_PAYMENT",
    },
    courierName: { type: String, default: "" },
    trackingCode: { type: String, default: "" },
  },
  { timestamps: true },
);

const WebhookEventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: true, unique: true, index: true },
    source: { type: String, enum: ["PAYMENT", "COURIER"], required: true },
    eventType: { type: String, required: true },
    orderReference: { type: String, required: true, index: true },
    signatureValid: { type: Boolean, required: true },
    outcome: {
      type: String,
      enum: ["PROCESSED", "DUPLICATE_IGNORED", "REJECTED_INVALID_SIGNATURE"],
      required: true,
    },
    rawPayload: { type: String, required: true },
  },
  { timestamps: true },
);

export const Order = mongoose.model("Order", OrderSchema);
export const WebhookEvent = mongoose.model("WebhookEvent", WebhookEventSchema);
