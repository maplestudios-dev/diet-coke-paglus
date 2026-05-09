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

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    if (!GEMINI_API_KEY) return json(500, { error: "AI not configured — GEMINI_API_KEY missing" });

    // Auth: extract user from JWT
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) return json(401, { error: "Sign in required" });
    const token = authHeader.replace("Bearer ", "");

    const userClient = createClient(
      SUPABASE_URL,
      Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );
    const { data: userData, error: userErr } = await userClient.auth.getUser(token);
    if (userErr || !userData.user) return json(401, { error: "Invalid session" });
    const userId = userData.user.id;

    const body = await req.json().catch(() => ({}));
    const imagePath: string | undefined = body.image_path;
    if (!imagePath || typeof imagePath !== "string") {
      return json(400, { error: "image_path required" });
    }
    if (!imagePath.startsWith(`${userId}/`)) {
      return json(403, { error: "Path does not belong to user" });
    }

    // Service-role client to read the private object
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE);
    const { data: file, error: dlErr } = await admin.storage.from("can-scans").download(imagePath);
    if (dlErr || !file) return json(404, { error: "Image not found" });

    const bytes = new Uint8Array(await file.arrayBuffer());
    // Base64 encode
    let binary = "";
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    const b64 = btoa(binary);
    const mime = file.type || "image/jpeg";

    // Call Google Gemini Vision API directly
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
                  text: "Count the number of Diet Coke cans (silver cans with red Diet Coke logo) visible in this image. Respond ONLY with a JSON object in this exact format: {\"count\": <number>, \"confidence\": \"low|medium|high\", \"notes\": \"<brief description>\"}. No markdown, no explanation, just the JSON.",
                },
                {
                  inline_data: {
                    mime_type: mime,
                    data: b64,
                  },
                },
              ],
            },
          ],
          generationConfig: {
            temperature: 0.1,
            maxOutputTokens: 256,
          },
        }),
      }
    );

    if (!geminiResp.ok) {
      if (geminiResp.status === 429) return json(429, { error: "Rate limit — try again in a moment." });
      const t = await geminiResp.text();
      console.error("Gemini API error:", geminiResp.status, t);
      return json(502, { error: "Vision service failed" });
    }

    const geminiData = await geminiResp.json();
    const rawText = geminiData.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    let count = 0;
    let confidence = "low";
    let notes = "";

    try {
      // Strip any markdown code fences if present
      const cleaned = rawText.replace(/```json?\n?/g, "").replace(/```/g, "").trim();
      const parsed = JSON.parse(cleaned);
      count = Math.max(0, Math.min(50, Number(parsed.count ?? 0)));
      confidence = parsed.confidence ?? "low";
      notes = parsed.notes ?? "";
    } catch (e) {
      console.error("Gemini response parse error:", e, "raw:", rawText);
      return json(502, { error: "Could not parse AI response" });
    }

    if (count === 0) {
      return json(200, { count: 0, confidence, notes, inserted: false });
    }

    // Insert can record
    const KCAL_PER_CAN = 1;
    const calories = count * KCAL_PER_CAN;
    const { error: insertErr } = await admin.from("cans").insert({
      user_id: userId,
      count,
      calories,
      source: "ai_count",
      image_path: imagePath,
    });
    if (insertErr) {
      console.error("Insert error", insertErr);
      return json(500, { error: "Could not save your scan" });
    }

    return json(200, { count, calories, confidence, notes, inserted: true });
  } catch (e) {
    console.error("scan-cans error", e);
    return json(500, { error: "Internal server error" });
  }
});