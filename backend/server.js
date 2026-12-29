const express = require("express");
const colors = require("colors");
const dotenv = require("dotenv");
const morgan = require("morgan");
const connect = require("./config/db");
const authRoute = require("./routes/authRoute");
const categoryRoute = require("./routes/categoryRoutes");
const productRoute = require("./routes/productRoutes");
const cors = require("cors");
const serverless = require("serverless-http");

dotenv.config();

connect();

const app = express();

app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

// Structured request logging (shows up in CloudWatch on Lambda)
app.use((req, res, next) => {
  const started = Date.now();
  console.log(`[req] ${req.method} ${req.originalUrl}`);
  if (req.method !== "GET" && req.body && Object.keys(req.body).length) {
    console.log("[req] body=%j", req.body);
  }
  res.on("finish", () => {
    console.log(
      `[res] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - started}ms)`
    );
  });
  next();
});

app.use("/api/v1/auth", authRoute);
app.use("/api/v1/category", categoryRoute);
app.use("/api/v1/product", productRoute);

app.get("/", (req, res) => {
  res.send("<h1>welcome to ecommerce app</h1>");
});

// Catch JSON parse / unhandled route errors with logs
app.use((err, req, res, next) => {
  console.error("[error]", err.message || err);
  if (err instanceof SyntaxError && "body" in err) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON body",
      error: err.message,
    });
  }
  res.status(err.status || 500).json({
    success: false,
    message: err.message || "Internal server error",
  });
});

const PORT = process.env.PORT || 8080;

if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, () => {
    console.log(`Your server is running on port ${PORT}`.bgMagenta.white);
  });
}

// Express 5 + serverless-http v3: express.json() is skipped on Lambda
// (socket.readable=false), so POST body stays a Buffer → filters see empty body.
const serverlessHandler = serverless(app, {
  binary: [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "image/avif",
    "image/*",
  ],
  request: (req) => {
    if (!Buffer.isBuffer(req.body)) return;

    const contentType = String(
      req.headers["content-type"] || req.headers["Content-Type"] || ""
    ).toLowerCase();

    if (!contentType.includes("application/json")) return;

    try {
      const raw = req.body.toString("utf8").trim();
      req.body = raw ? JSON.parse(raw) : {};
      console.log("[lambda] parsed JSON body keys=%j", Object.keys(req.body));
    } catch (err) {
      console.error("[lambda] JSON body parse failed:", err.message);
      req.body = {};
    }
  },
});

module.exports.handler = async (event, context) => {
  console.log(
    "[lambda] event=%j",
    {
      httpMethod: event.httpMethod || event.requestContext?.http?.method,
      path: event.path || event.rawPath,
      resource: event.resource,
      pathParameters: event.pathParameters,
      queryStringParameters: event.queryStringParameters,
      headers: event.headers,
      body: event.body,
      isBase64Encoded: event.isBase64Encoded,
      requestId: context.awsRequestId,
      remainingTimeMs: context.getRemainingTimeInMillis?.(),
    }
  );

  try {
    const result = await serverlessHandler(event, context);
    console.log(
      "[lambda] response status=%s isBase64Encoded=%s",
      result?.statusCode,
      result?.isBase64Encoded
    );
    return result;
  } catch (err) {
    console.error("[lambda] handler error:", err);
    throw err;
  }
};
