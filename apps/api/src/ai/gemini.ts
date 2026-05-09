/**
 * Google Gemini wrapper.
 *
 * Thin layer over `fetch` to the Gemini REST API — chosen over the
 * `@google/generative-ai` SDK to match the existing Supabase edge
 * functions byte-for-byte (parity matters during the migration; we
 * can swap for the SDK later if the surface stabilises).
 *
 * Two surfaces:
 *   generate({ model, parts, generationConfig?, timeoutMs? })
 *     → calls generateContent and returns the parsed JSON response
 *
 *   parseJsonText(rawText)
 *     → strips markdown fences and JSON.parses; returns
 *       { ok: true, data } | { ok: false, error }
 *
 * Feature modules (scan, import — PRs #7a/#7b) compose those into
 * domain-specific calls. This file holds zero scan/import logic.
 */

import { env } from "../config/env.js";
import { HttpError } from "../lib/http-errors.js";

export const GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
export const DEFAULT_GEMINI_MODEL = "gemini-2.0-flash";
export const DEFAULT_GEMINI_TIMEOUT_MS = 30_000;

export interface GeminiInlineData {
  /** MIME type, e.g. "image/jpeg". */
  mimeType: string;
  /** base64-encoded payload (no data: prefix). */
  data: string;
}

export type GeminiPart = { text: string } | { inlineData: GeminiInlineData };

export interface GeminiGenerationConfig {
  temperature?: number;
  topK?: number;
  topP?: number;
  maxOutputTokens?: number;
  responseMimeType?: "text/plain" | "application/json";
}

export interface GeminiCallOptions {
  model?: string;
  parts: GeminiPart[];
  generationConfig?: GeminiGenerationConfig;
  timeoutMs?: number;
  /** Override the API key (default: env.GEMINI_API_KEY). */
  apiKey?: string;
}

export interface GeminiResponse {
  /** First candidate's text — most callers want this. Empty string if missing. */
  text: string;
  /** Reason the model stopped, if reported. */
  finishReason?: string;
  /** Raw JSON from the API for callers that need more. */
  raw: unknown;
}

/**
 * POST to generateContent and return a normalized response.
 *
 * Throws HttpError on:
 *   - missing GEMINI_API_KEY (500)
 *   - network/timeout failure (502)
 *   - 429 from Gemini (429, propagated)
 *   - other non-2xx (502, body logged)
 */
export async function generate(opts: GeminiCallOptions): Promise<GeminiResponse> {
  const apiKey = opts.apiKey ?? env.GEMINI_API_KEY;
  if (!apiKey) {
    throw HttpError.internal("AI is not configured (GEMINI_API_KEY missing)");
  }

  const model = opts.model ?? DEFAULT_GEMINI_MODEL;
  const timeoutMs = opts.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;

  // Convert our normalized parts to Gemini's wire format. Gemini wants
  // snake_case `inline_data` with `mime_type`/`data`; our public API
  // exposes camelCase.
  const wireParts = opts.parts.map((p) =>
    "text" in p
      ? { text: p.text }
      : { inline_data: { mime_type: p.inlineData.mimeType, data: p.inlineData.data } },
  );

  const body = {
    contents: [{ parts: wireParts }],
    generationConfig: opts.generationConfig,
  };

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);

  let resp: Response;
  try {
    resp = await fetch(
      `${GEMINI_BASE_URL}/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      },
    );
  } catch (err) {
    clearTimeout(timer);
    if ((err as { name?: string }).name === "AbortError") {
      throw new HttpError(504, "GATEWAY_TIMEOUT", `Gemini timed out after ${timeoutMs}ms`);
    }
    throw new HttpError(502, "BAD_GATEWAY", "Could not reach Gemini");
  }
  clearTimeout(timer);

  if (resp.status === 429) {
    throw HttpError.tooManyRequests("Gemini rate limit — try again in a moment");
  }
  if (!resp.ok) {
    const detail = await resp.text().catch(() => "");
    throw new HttpError(502, "BAD_GATEWAY", `Gemini ${resp.status}: ${detail.slice(0, 200)}`);
  }

  const raw = (await resp.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
      finishReason?: string;
    }>;
  };

  const candidate = raw.candidates?.[0];
  const text = candidate?.content?.parts?.[0]?.text ?? "";
  return { text, finishReason: candidate?.finishReason, raw };
}

/**
 * Parse text the model emitted as JSON, tolerating markdown fences.
 *
 * Returns a discriminated union so callers can react to parse failures
 * without try/catch noise:
 *   const r = parseJsonText(text);
 *   if (!r.ok) throw HttpError.unprocessable("Bad AI response", r.error);
 *   const data = r.data;
 */
export type ParseJsonResult<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string; raw: string };

export function parseJsonText<T = unknown>(rawText: string): ParseJsonResult<T> {
  const cleaned = rawText
    .replace(/^\s*```json\s*/i, "")
    .replace(/^\s*```\s*/i, "")
    .replace(/\s*```\s*$/i, "")
    .trim();

  if (!cleaned) {
    return { ok: false, error: "empty response", raw: rawText };
  }

  try {
    return { ok: true, data: JSON.parse(cleaned) as T };
  } catch (err) {
    return {
      ok: false,
      error: (err as Error).message || "JSON.parse failed",
      raw: rawText,
    };
  }
}
