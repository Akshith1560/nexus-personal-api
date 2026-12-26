import { serve } from "@hono/node-server";
import { gateway } from "./app.js";
const app = gateway(process.env.CORE_API_URL);
serve({
  port: 8787,
  fetch: (req, env) =>
    app.fetch(req, { ip: env.incoming.socket.remoteAddress }),
});
