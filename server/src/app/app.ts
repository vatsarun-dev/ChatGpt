import express from "express";
import { existsSync } from "node:fs";
import path from "path";
import url from "url";
import securityMiddleware from "../middlewares/security.middleware.ts";
import errorHandler from "../middlewares/error.middleware.ts";
import authRoutes from "../modules/auth/auth.routes.ts";
import chatRoutes from "../modules/chat/chat.routes.ts";
import ApiError from "../shared/error/ApiError.ts";

const __dirname = path.dirname(url.fileURLToPath(import.meta.url));
const publicFolder = path.join(__dirname, "..", "public");
const frontendFolder = existsSync(path.join(publicFolder, "index.html"))
  ? publicFolder
  : path.join(__dirname, "../../../src/public");

export const app = express();
app.set("trust proxy", 1);
securityMiddleware(app);

app.use("/api/auth", authRoutes);
app.use("/api/person1", chatRoutes);
app.use("/api", (_req, _res, next) => {
  next(new ApiError(404, "API route not found"));
});

app.use(express.static(frontendFolder));
app.get("/{*name}", (req, res, next) => {
  if (path.extname(req.path) || !req.accepts("html")) {
    return next();
  }
  res.sendFile(path.join(frontendFolder, "index.html"));
});

app.use((_req, _res, next) => {
  next(new ApiError(404, "Route not found"));
});
app.use(errorHandler);
