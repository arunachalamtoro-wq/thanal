import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { synthesizeCalmNarrator } from "../calmVoice";
import { createContext } from "./context";
import { ENV, assertProductionConfig } from "./env";
import {
  applySecurityHeaders,
  assertRateLimit,
  createCorsMiddleware,
  getClientIp,
  parseTrustProxySetting,
} from "./security";
import { serveStatic, setupVite } from "./vite";

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    await import("dotenv/config");
  }
  assertProductionConfig();

  const app = express();
  const server = createServer(app);

  app.disable("x-powered-by");
  app.set("trust proxy", parseTrustProxySetting(ENV.trustProxy));
  app.use(applySecurityHeaders());
  app.use(createCorsMiddleware(ENV.allowedOrigins));

  // Limit JSON payload size while still supporting base64 voice dictation uploads
  app.use(express.json({ limit: "20mb" }));
  app.use(express.urlencoded({ limit: "1mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  app.post("/api/voice/calm-tts", async (req, res) => {
    try {
      const clientIp = getClientIp(req);
      try {
        assertRateLimit(clientIp, "voiceCalmTTS", 45);
      } catch {
        return res.status(429).json({ error: "Rate limit exceeded — please wait a moment and try again." });
      }

      const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
      const lang = req.body?.lang === "en" ? "en" : "ml";
      const voice = req.body?.voice === "man" ? "man" : "woman";
      if (!text) {
        return res.status(400).json({ error: "Missing text" });
      }
      if (text.length > 420) {
        return res.status(400).json({ error: "Text exceeds maximum length of 420 characters" });
      }
      const result = await synthesizeCalmNarrator({ text, lang, voice });
      return res.json(result);
    } catch (err) {
      console.warn(
        "[/api/voice/calm-tts] error:",
        err instanceof Error ? err.message : "unknown error"
      );
      return res.status(500).json({ error: "TTS failed" });
    }
  });
  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => { console.error("Server failed:", error.message); process.exit(1); });
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
}

startServer().catch(error => {
  console.error(error instanceof Error ? error.message : "Server startup failed");
  process.exit(1);
});
