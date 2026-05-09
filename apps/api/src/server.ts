/**
 * @dcc/api server entry point.
 *
 * Loads + validates env, builds the app, and starts listening.
 * Graceful shutdown on SIGINT / SIGTERM.
 */

// IMPORTANT: env runs validation as a top-level side effect, so import it
// before anything else. A misconfigured .env exits the process with a
// clear list of issues instead of crashing inside a route handler.
import { env } from "./config/env.js";
import { buildApp } from "./app.js";

const PORT = env.PORT;
const HOST = env.HOST;

async function main() {
  const app = await buildApp();

  const close = async (signal: string) => {
    app.log.info({ signal }, "shutting down");
    await app.close();
    process.exit(0);
  };

  process.on("SIGINT", () => void close("SIGINT"));
  process.on("SIGTERM", () => void close("SIGTERM"));

  try {
    await app.listen({ port: PORT, host: HOST });
    app.log.info(`@dcc/api listening on http://${HOST}:${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

void main();
