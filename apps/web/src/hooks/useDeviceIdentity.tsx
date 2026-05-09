/**
 * useDeviceIdentity.tsx
 *
 * Replaces useAuth for the device-fingerprint auth system.
 * On mount:
 *   1. Computes / retrieves SHA-256 device fingerprint
 *   2. Calls upsert_device_identity RPC → gets username
 *   3. Signs into Supabase anonymously (no email/password/OAuth)
 *   4. Links the anon user_id back to the device row
 *
 * Provides: username, userId, isNew, loading, deviceId, signOut,
 *           consentCamera, grantCameraConsent, recoverByHandle
 */

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  type ReactNode,
} from "react";
import { supabase } from "@/integrations/supabase/client";
import { getOrCreateFingerprint, clearFingerprint } from "@/lib/fingerprint";

// ─── Types ────────────────────────────────────────────────────────────────

type IdentityState = {
  /** The SHA-256 device fingerprint */
  deviceId: string | null;
  /** Supabase anonymous user id */
  userId: string | null;
  /** The generated Can Gang handle, e.g. "fizz_cold_wolf_4821" */
  username: string | null;
  /** True on the very first visit for this device */
  isNew: boolean;
  /** True while fingerprinting / RPC / auth is in flight */
  loading: boolean;
  /** True if user has granted camera consent through our UI */
  consentCamera: boolean;
  /** Error message if identity resolution fails */
  error: string | null;
};

type IdentityCtx = IdentityState & {
  /** Records camera consent in DB then updates local state */
  grantCameraConsent: () => Promise<void>;
  /**
   * Handle recovery: if user clears storage or switches browser,
   * they can type their old handle to reclaim their identity.
   * Returns true on success.
   */
  recoverByHandle: (handle: string) => Promise<boolean>;
  /** Clears fingerprint + signs out of Supabase */
  signOut: () => Promise<void>;
  /**
   * Called by Welcome.tsx when onboarding is complete.
   * Flips isNew → false without re-running init(), preventing the
   * redirect loop when React Router navigates from /welcome to /.
   */
  markOnboardingComplete: () => void;
  /** Full reset: clears fingerprint, consent, session, and state */
  clearAllAndReset: () => Promise<void>;
  /** Allows user to set a custom handle */
  updateHandle: (newHandle: string) => Promise<{ success: boolean; error?: string }>;
};

const defaultState: IdentityState = {
  deviceId: null,
  userId: null,
  username: null,
  isNew: false,
  loading: true,
  consentCamera: false,
  error: null,
};

const Ctx = createContext<IdentityCtx>({
  ...defaultState,
  grantCameraConsent: async () => {},
  recoverByHandle: async () => false,
  signOut: async () => {},
  markOnboardingComplete: () => {},
  clearAllAndReset: async () => {},
  updateHandle: async () => ({ success: false, error: "Not ready" }),
});

// ─── Provider ─────────────────────────────────────────────────────────────

export const DeviceIdentityProvider = ({ children }: { children: ReactNode }) => {
  const [state, setState] = useState<IdentityState>(defaultState);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        // ── 1. Get or compute fingerprint ─────────────────────────────
        const deviceId = await getOrCreateFingerprint();
        if (cancelled) return;

        const { data: rpcData, error: rpcError } = await (supabase as any)
          .rpc("upsert_device_identity", { p_device_id: deviceId });

        if (cancelled) return;

        if (rpcError || !rpcData) {
          setState((s) => ({
            ...s,
            loading: false,
            error: "Could not reach identity server. Check your connection.",
          }));
          return;
        }

        const { username, user_id: existingUserId, is_new, consent_camera } =
          rpcData as unknown as {
            username: string;
            user_id: string | null;
            is_new: boolean;
            consent_camera: boolean;
          };

        // ── 3. Sign in anonymously to get a real Supabase session ─────
        let userId = existingUserId;

        // Check if we already have a valid session (returning visit)
        const { data: sessionData } = await supabase.auth.getSession();
        if (cancelled) return;

        if (sessionData?.session?.user) {
          userId = sessionData.session.user.id;
        } else {
          // New session needed
          const { data: anonData, error: anonError } =
            await supabase.auth.signInAnonymously();
          if (cancelled) return;

          if (anonError) {
            // Non-fatal — identity still works without a full session
            console.warn("[DeviceIdentity] Anonymous auth failed:", anonError.message);
          } else if (anonData?.user) {
            userId = anonData.user.id;
          }
        }

        // ── 4. Link user_id ↔ device_id if not already linked ─────────
        if (userId) {
          await (supabase as any).rpc("link_device_to_user", {
            p_device_id: deviceId,
            p_user_id: userId,
          });
        }

        if (cancelled) return;

        setState({
          deviceId,
          userId,
          username,
          isNew: is_new,
          loading: false,
          consentCamera: consent_camera,
          error: null,
        });
      } catch (err) {
        if (cancelled) return;
        console.error("[DeviceIdentity] init error:", err);
        setState((s) => ({
          ...s,
          loading: false,
          error: "Something went wrong setting up your identity.",
        }));
      }
    }

    init();
    return () => { cancelled = true; };
  }, []);

  // ── grantCameraConsent ───────────────────────────────────────────────────
  const grantCameraConsent = useCallback(async () => {
    if (!state.deviceId) return;
    await (supabase as any).rpc("record_camera_consent", { p_device_id: state.deviceId });
    setState((s) => ({ ...s, consentCamera: true }));
  }, [state.deviceId]);

  // ── recoverByHandle ──────────────────────────────────────────────────────
  const recoverByHandle = useCallback(async (handle: string): Promise<boolean> => {
    const { data, error } = await (supabase as any).rpc("find_device_by_username", {
      p_username: handle.trim().toLowerCase(),
    });

    if (error || !data || !(data as any).found) return false;

    const recovered = data as unknown as {
      device_id: string;
      username: string;
      user_id: string | null;
      found: boolean;
    };

    // Overwrite localStorage so future visits use this device_id
    localStorage.setItem("fc_device_id", recovered.device_id);

    setState((s) => ({
      ...s,
      deviceId: recovered.device_id,
      username: recovered.username,
      userId: recovered.user_id,
      isNew: false,
    }));

    return true;
  }, []);

  // ── signOut ──────────────────────────────────────────────────────────────────────
  // Full reset: clears fingerprint, consent, session, then reloads the page
  // so DeviceIdentityProvider re-initialises with a brand-new identity.
  const signOut = useCallback(async () => {
    clearFingerprint();
    localStorage.removeItem("fc_consent");
    await supabase.auth.signOut();
    window.location.href = "/";
  }, []);

  // ── markOnboardingComplete ───────────────────────────────────────────────
  // Called by Welcome.tsx BEFORE navigate("/") to prevent redirect loop.
  const markOnboardingComplete = useCallback(() => {
    setState((s) => ({ ...s, isNew: false }));
  }, []);

  // ── clearAllAndReset ─────────────────────────────────────────────────────────────
  // Full wipe: clears fingerprint, consent flag, session.
  // Also removes fc_consent so the consent banner re-appears for DPDP compliance.
  // Reloads to a clean state.
  const clearAllAndReset = useCallback(async () => {
    clearFingerprint();
    localStorage.removeItem("fc_consent");
    await supabase.auth.signOut();
    // Force a full page reload so DeviceIdentityProvider re-initialises cleanly
    window.location.href = "/";
  }, []);

  // ── updateHandle ────────────────────────────────────────────────────────────
  // Allows users to set a custom handle.
  const updateHandle = useCallback(async (newHandle: string) => {
    if (!state.deviceId) return { success: false, error: "Identity not ready." };
    const { data, error } = await (supabase as any).rpc("update_device_handle", {
      p_device_id: state.deviceId,
      p_new_handle: newHandle,
    });
    if (error) return { success: false, error: error.message };
    const res = data as any;
    if (res.success) {
      setState((s) => ({ ...s, username: res.username }));
      return { success: true };
    }
    return { success: false, error: res.error };
  }, [state.deviceId]);

  return (
    <Ctx.Provider value={{ ...state, grantCameraConsent, recoverByHandle, signOut, markOnboardingComplete, clearAllAndReset, updateHandle }}>
      {children}
    </Ctx.Provider>
  );

};

// ─── Hook ─────────────────────────────────────────────────────────────────

export const useDeviceIdentity = () => useContext(Ctx);
