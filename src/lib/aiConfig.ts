/**
 * Dijeljena konfiguracija Gemini poziva — jedino mjesto gdje se mijenja model, umjesto dosad
 * duplicirane konstante u ai.ts i mealPlanAi.ts. Provjereno 27.12.2026. uz službenu Gemini API
 * dokumentaciju: 'gemini-3.5-flash-lite' je važeći, stabilan model.
 */
export const GEMINI_MODEL = 'gemini-3.5-flash-lite';
export const GEMINI_API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

/** Nakon ovoliko sekundi bez odgovora, AI poziv se prekida s jasnom greškom umjesto vječnog čekanja. */
export const GEMINI_TIMEOUT_MS = 45_000;
