/**
 * App-wide constants shared between web and api.
 */

export const APP_NAME = "Diet Coke Club";
export const SHARED_PACKAGE_VERSION = "0.0.0";

/** Frontend → backend session cookie name. */
export const SESSION_COOKIE_NAME = "dcc_session";

/** Routes preserved from the existing app. Any new route should be added here. */
export const WEB_ROUTES = {
  landing: "/",
  welcome: "/welcome",
  feed: "/feed",
  leaderboard: "/leaderboard",
  scan: "/scan",
  importPage: "/import",
  profile: (handle: string) => `/u/${handle}`,
  settings: "/settings",
} as const;
