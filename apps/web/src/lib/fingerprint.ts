/**
 * fingerprint.ts
 *
 * Builds a stable, device-bound identifier from browser signals and hashes
 * them with SHA-256. This is the closest legal web equivalent to a hardware ID.
 *
 * Signals used:
 *   – userAgent, language, timezone, screen dimensions, color depth
 *   – hardwareConcurrency, deviceMemory, maxTouchPoints
 *   – Canvas 2D rendering output (GPU-dependent)
 *   – OfflineAudioContext output (audio hardware-dependent)
 *
 * The result is a 64-char hex string stored in localStorage["fc_device_id"].
 * Same device + same browser = same hash on every visit.
 */

// ─── Canvas fingerprint ────────────────────────────────────────────────────
function getCanvasFingerprint(): string {
  try {
    const canvas = document.createElement("canvas");
    canvas.width = 280;
    canvas.height = 60;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "no-canvas";

    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#F70000";
    ctx.fillRect(0, 0, 280, 60);
    ctx.fillStyle = "#0D0D0D";
    ctx.font = "bold 18px Arial";
    ctx.fillText("Can Gang 🥤 #01", 10, 35);
    ctx.fillStyle = "rgba(200,200,200,0.5)";
    ctx.font = "italic 14px Georgia";
    ctx.fillText("you sip. we rank.", 10, 55);

    return canvas.toDataURL("image/png");
  } catch {
    return "canvas-error";
  }
}

// ─── Audio fingerprint ─────────────────────────────────────────────────────
async function getAudioFingerprint(): Promise<string> {
  try {
    const ctx = new OfflineAudioContext(1, 44100, 44100);
    const osc = ctx.createOscillator();
    const analyser = ctx.createAnalyser();
    const gain = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(10_000, ctx.currentTime);
    gain.gain.setValueAtTime(0, ctx.currentTime);

    osc.connect(analyser);
    analyser.connect(gain);
    gain.connect(ctx.destination);

    osc.start(0);
    const buffer = await ctx.startRendering();
    const data = buffer.getChannelData(0);

    // Sum a slice of samples — value is hardware-dependent
    let sum = 0;
    for (let i = 0; i < 500; i++) sum += Math.abs(data[i]);
    return sum.toFixed(10);
  } catch {
    return "audio-error";
  }
}

// ─── WebGL fingerprint ─────────────────────────────────────────────────────
function getWebGLFingerprint(): string {
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    if (!gl) return "no-webgl";
    const ext = (gl as WebGLRenderingContext).getExtension(
      "WEBGL_debug_renderer_info"
    );
    if (!ext) return "no-ext";
    const vendor = (gl as WebGLRenderingContext).getParameter(
      ext.UNMASKED_VENDOR_WEBGL
    );
    const renderer = (gl as WebGLRenderingContext).getParameter(
      ext.UNMASKED_RENDERER_WEBGL
    );
    return `${vendor}::${renderer}`;
  } catch {
    return "webgl-error";
  }
}

// ─── SHA-256 via Web Crypto API ────────────────────────────────────────────
async function sha256(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// ─── Main export ───────────────────────────────────────────────────────────

/** Session-level cache key — prevents hash drift if hardware APIs fluctuate mid-session */
const SESSION_KEY = "fc_device_id_session";

/**
 * Returns a stable device fingerprint for this browser.
 * Priority: localStorage cache → sessionStorage cache → fresh computation.
 * Storing in both ensures:
 *   - Same identity across tabs/refreshes (localStorage)
 *   - Stability within a single session if localStorage was just cleared (sessionStorage)
 */
export async function getOrCreateFingerprint(): Promise<string> {
  // 1. Fastest: localStorage persists across sessions
  const lsCached = localStorage.getItem("fc_device_id");
  if (lsCached && lsCached.length === 64) {
    // Mirror to sessionStorage so it survives localStorage clears mid-session
    sessionStorage.setItem(SESSION_KEY, lsCached);
    return lsCached;
  }

  // 2. If localStorage was just cleared but we're still in the same tab session,
  //    use the sessionStorage copy — prevents a new identity on every refresh
  const ssCached = sessionStorage.getItem(SESSION_KEY);
  if (ssCached && ssCached.length === 64) {
    // Restore to localStorage
    localStorage.setItem("fc_device_id", ssCached);
    return ssCached;
  }

  // 3. Compute hardware signals fresh
  const [audio, canvas, webgl] = await Promise.all([
    getAudioFingerprint(),
    Promise.resolve(getCanvasFingerprint()),
    Promise.resolve(getWebGLFingerprint()),
  ]);

  // Detect degraded privacy mode (incognito with blocked hardware APIs).
  // If ALL 3 signals failed, the hash would change every refresh — fall back
  // to a stable random UUID stored in both localStorage and sessionStorage.
  const allFailed = [audio, canvas, webgl].every(
    (s) => s.includes("error") || s.includes("no-")
  );

  if (allFailed) {
    // Prefer existing fallback UUID so the same incognito session is stable
    const fallback =
      localStorage.getItem("fc_device_id_fallback") ??
      sessionStorage.getItem("fc_device_id_fallback") ??
      crypto.randomUUID();
    localStorage.setItem("fc_device_id_fallback", fallback);
    sessionStorage.setItem("fc_device_id_fallback", fallback);
    const hashed = await sha256(fallback);
    localStorage.setItem("fc_device_id", hashed);
    sessionStorage.setItem(SESSION_KEY, hashed);
    return hashed;
  }

  // Normal mode: hash all browser signals
  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { effectiveType?: string };
  };
  const signals = [
    nav.userAgent,
    nav.language,
    (nav.languages ?? []).join(","),
    String(nav.hardwareConcurrency ?? ""),
    String(nav.deviceMemory ?? ""),
    String(nav.maxTouchPoints ?? 0),
    `${screen.width}x${screen.height}x${screen.colorDepth}`,
    String(screen.availWidth) + "x" + String(screen.availHeight),
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    canvas,
    audio,
    webgl,
  ].join("|DELIM|");

  const fresh = await sha256(signals);
  localStorage.setItem("fc_device_id", fresh);
  sessionStorage.setItem(SESSION_KEY, fresh);
  return fresh;
}

/** Computes fingerprint from scratch — use getOrCreateFingerprint() in app code. */
export async function computeFingerprint(): Promise<string> {
  const [audio, canvas, webgl] = await Promise.all([
    getAudioFingerprint(),
    Promise.resolve(getCanvasFingerprint()),
    Promise.resolve(getWebGLFingerprint()),
  ]);

  const nav = navigator as Navigator & {
    deviceMemory?: number;
    connection?: { effectiveType?: string };
  };

  const signals = [
    nav.userAgent,
    nav.language,
    (nav.languages ?? []).join(","),
    String(nav.hardwareConcurrency ?? ""),
    String(nav.deviceMemory ?? ""),
    String(nav.maxTouchPoints ?? 0),
    `${screen.width}x${screen.height}x${screen.colorDepth}`,
    String(screen.availWidth) + "x" + String(screen.availHeight),
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    canvas,
    audio,
    webgl,
  ].join("|DELIM|");

  return sha256(signals);
}

/**
 * Clears ALL stored fingerprint data so the next page load starts completely fresh.
 * Removes localStorage, sessionStorage, and the fallback UUID.
 */
export function clearFingerprint(): void {
  localStorage.removeItem("fc_device_id");
  localStorage.removeItem("fc_device_id_fallback");
  sessionStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem("fc_device_id_fallback");
}
