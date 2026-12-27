import { serve } from "@hono/node-server";
import { app } from "./app.js";
import { collabServer } from "./collab.js";
import { pool, runMigrations } from "./db/index.js";
import { env } from "./env.js";

await runMigrations();
await collabServer.listen();
const server = serve({ fetch: app.fetch, port: env.PORT });
console.log(`API on port ${env.PORT}, live editing on port ${env.COLLAB_PORT}`);

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  server.close();
  await collabServer.destroy(); // saves unsaved edits
  await pool.end();
  process.exit(0);
}
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
