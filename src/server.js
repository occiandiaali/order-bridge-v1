import "dotenv/config";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import { connectDB } from "./db.js";
import dashboardRouter from "./routes/dashboard.js";
import ordersRouter from "./routes/orders.js";
import webhooksRouter from "./routes/webhooks.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "..", "views"));

// 1. Raw body route FIRST for HMAC verification
app.use(
  "/api/webhooks",
  express.raw({ type: "application/json", limit: "1mb" }),
  webhooksRouter,
);

// 2. Standard parsers for HTML forms, HTMX requests, and JSON API routes
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

app.use("/", dashboardRouter);
app.use("/api/orders", ordersRouter);

// app.use((err, req, res, next) => {
//   console.error(err);
//   res.status(500).json({ error: "Internal server error" });
// });
app.use((err, req, res, next) => {
  console.error("Unhandled route error:", err);
  if (res.headersSent) return next(err);
  if (req.get("HX-Request") === "true") {
    return res
      .status(500)
      .send(`<p style="color:#b91c1c;">Error: ${err.message}</p>`);
  }
  res.status(500).json({ error: err.message || "Internal server error" });
});

const port = Number(process.env.PORT || 3000);

connectDB(process.env.MONGODB_URI)
  .then(() => {
    app.listen(port, () => {
      console.log(`OrderBridge server running on http://localhost:${port}`);
    });
  })
  .catch((err) => {
    console.error("Failed to connect to MongoDB:", err);
    process.exit(1);
  });
