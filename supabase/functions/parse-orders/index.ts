import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const MAX_INPUT = 20_000;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const PUB = Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!;
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) return json(500, { error: "AI not configured — GEMINI_API_KEY missing" });

    // Auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json(401, { error: "Sign in required" });
    const userClient = createClient(SUPABASE_URL, PUB, { global: { headers: { Authorization: authHeader } } });
    const { data: userData, error: userErr } = await userClient.auth.getUser(authHeader.replace("Bearer ", ""));
    if (userErr || !userData.user) return json(401, { error: "Invalid session" });

    // Input validation
    const body = await req.json().catch(() => ({}));
    const text = typeof body?.text === "string" ? body.text.trim() : "";
    const source = typeof body?.source === "string" ? body.source.toLowerCase() : "unknown";
    if (!text) return json(400, { error: "text required" });
    if (text.length > MAX_INPUT) return json(400, { error: `text too long (max ${MAX_INPUT} chars)` });
    if (!["blinkit", "swiggy", "instamart", "zepto", "unknown", "other"].includes(source)) {
      return json(400, { error: "invalid source" });
    }

    const systemPrompt = `You parse pasted order history text from grocery/quick-commerce apps (Blinkit, Swiggy Instamart, Zepto) and extract ONLY Diet Coke / Coca-Cola Diet / Coca-Cola Light / Coke Zero / Coca-Cola Zero items. Ignore regular Coke, Pepsi, other sodas, food, and non-diet drinks. For each matching line, return an entry with: count (number of cans/bottles purchased = quantity × pack size), size_ml (per unit volume in ml if detectable, else null), ordered_at (ISO date if a date is in the text, else null), product (detected product name), raw (original line). Multi-pack like '12-pack' or 'pack of 6' multiplies the unit. If quantity is unclear, assume 1.

Respond ONLY with a JSON object in this exact format, no markdown:
{"entries": [{"count": <int>, "size_ml": <int or null>, "ordered_at": "<ISO date or null>", "product": "<name>", "raw": "<original line>"}], "notes": "<optional notes>"}`;

    const geminiResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `${systemPrompt}\n\nSOURCE: ${source}\n\n---\n${text}`,
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 2048,
          },
        }),
      }
    );

    if (!geminiResp.ok) {
      if (geminiResp.status === 429) return json(429, { error: "Rate limit — try again in a moment." });
      const t = await geminiResp.text();
      console.error("Gemini API error:", geminiResp.status, t);
      return json(502, { error: "AI parse failed" });
    }

    const geminiData = await geminiResp.json();
    const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    let entries: any[] = [];
    let notes = "";

    try {
      const cleaned = rawText.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleaned);
      entries = Array.isArray(parsed.entries) ? parsed.entries : [];
      notes = typeof parsed.notes === "string" ? parsed.notes : "";
    } catch (e) {
      console.error("Gemini response parse error:", e, "raw:", rawText);
      return json(502, { error: "Could not parse AI response" });
    }

    // Server-side hardening: clamp values
    const cleaned = entries
      .filter((e) => e && typeof e.count === "number" && e.count >= 1 && typeof e.product === "string")
      .slice(0, 50)
      .map((e) => ({
        count: Math.min(200, Math.max(1, Math.floor(Number(e.count)))),
        size_ml: e.size_ml == null ? null : Math.min(2000, Math.max(100, Math.floor(Number(e.size_ml)))),
        ordered_at:
          typeof e.ordered_at === "string" && !isNaN(Date.parse(e.ordered_at)) ? e.ordered_at : null,
        product: String(e.product).slice(0, 200),
        raw: typeof e.raw === "string" ? e.raw.slice(0, 400) : "",
      }));

    return json(200, { entries: cleaned, notes, source });
  } catch (e) {
    console.error("parse-orders error", e);
    return json(500, { error: "Internal server error" });
  }
});