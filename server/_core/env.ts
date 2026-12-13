// Platform and provider secrets are read strictly from process.env at use time.
// Never read .env files from the filesystem as a runtime fallback.
export const ENV = {
  get appId() { return process.env.MANUS_PROJECT_ID ?? ""; },
  get cookieSecret() { return process.env.MANUS_JWT_SECRET ?? ""; },
  get databaseUrl() { return process.env.DATABASE_URL ?? ""; },
  get oAuthServerUrl() { return process.env.MANUS_OAUTH_API_URL ?? ""; },
  // Preserve the legacy hint when supplied; otherwise roles remain application data.
  get ownerOpenId() { return process.env.OWNER_OPEN_ID ?? ""; },
  get isProduction() { return process.env.NODE_ENV === "production"; },
  get forgeApiUrl() { return process.env.MANUS_API_URL ?? ""; },
  get forgeApiKey() { return process.env.MANUS_API_KEY ?? ""; },
  get sarvamApiKey() { return process.env.SARVAM_API_KEY?.trim() ?? ""; },
  get elevenLabsApiKey() { return process.env.ELEVENLABS_API_KEY?.trim() ?? ""; },
  get openRouterApiKey() { return process.env.OPENROUTER_API_KEY?.trim() ?? ""; },
  get geminiApiKey() { return process.env.GEMINI_API_KEY?.trim() ?? ""; },
  get groqApiKey() { return process.env.GROQ_API_KEY?.trim() ?? ""; },
  get trustProxy() { return process.env.TRUST_PROXY?.trim() ?? ""; },
  get allowedOrigins() { return process.env.ALLOWED_ORIGINS?.trim() ?? ""; },
};

/**
 * Reads a required secret or config value from process.env.
 * Throws a clear server-side configuration error without exposing secret values.
 */
export function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Server configuration error: missing required environment variable ${name}`);
  }
  return value;
}

/**
 * Validates critical runtime configuration when running in production.
 */
export function assertProductionConfig(): void {
  if (!ENV.isProduction) return;
  if (!ENV.cookieSecret.trim()) {
    throw new Error("Server configuration error: MANUS_JWT_SECRET is required in production");
  }
}
