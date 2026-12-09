import express from "express";
import securityMiddleware from "../middlewares/security.middleware.ts";
import errorHandler from "../middlewares/error.middleware.ts";
import authRoutes from "../modules/auth/auth.routes.ts";
import chatRoutes from "../modules/chat/chat.routes.ts";
import path from "path";
import { fileURLToPath } from "url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export default function createApp() {
  const app = express();
  app.set("trust proxy", 1);
  securityMiddleware(app);
  app.use(express.static(path.join(__dirname, "..", "public")));
  app.get("*", (req, res) => {
    res.sendFile(path.join(__dirname, "..", "public", "index.html"));
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/person1", chatRoutes);
  app.use(errorHandler);
  return app;
}
