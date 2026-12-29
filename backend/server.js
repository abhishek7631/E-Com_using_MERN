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

app.use("/api/v1/auth", authRoute);
app.use("/api/v1/category", categoryRoute);
app.use("/api/v1/product", productRoute);

app.get("/", (req, res) => {
  res.send("<h1>welcome to ecommerce app</h1>");
});

const PORT = process.env.PORT || 8080;

if (process.env.NODE_ENV !== "production") {
  app.listen(PORT, () => {
    console.log(`Your server is running on port ${PORT}`.bgMagenta.white);
  });
}

// Base64-encode image responses so API Gateway can return real binary bytes
module.exports.handler = serverless(app, {
  binary: ["image/*"],
});
