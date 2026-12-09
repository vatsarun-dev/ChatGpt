import express from "express";
import { existsSync } from "node:fs";
import path from "node:path";
import securityMiddleware from "../middlewares/security.middleware.ts";
import errorHandler from "../middlewares/error.middleware.ts";
import authRoutes from "../modules/auth/auth.routes.ts";
import chatRoutes from "../modules/chat/chat.routes.ts";

const publicFolder = path.resolve(import.meta.dirname, "../public");
const sourcePublicFolder = path.resolve(import.meta.dirname, "../../../src/public");
const frontendFolder = existsSync(path.join(publicFolder, "index.html"))
  ? publicFolder
  : sourcePublicFolder;

export default function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  securityMiddleware(app);
  app.use("/api/auth", authRoutes);
  app.use("/api/person1", chatRoutes);
  app.use("/api", (_req, res) => {
    res.status(404).json({ message: "API route not found" });
  });

  app.use(express.static(frontendFolder));
  app.get("/{*splat}", (req, res, next) => {
    if (path.extname(req.path) || !req.accepts("html")) {
      return next();
    }
    res.sendFile("index.html", { root: frontendFolder });
  });

  app.use(errorHandler);
  return app;
}
