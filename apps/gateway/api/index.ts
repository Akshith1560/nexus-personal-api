import { gateway } from "../src/app.js";
export const config = { runtime: "edge" };
const app = gateway(process.env.CORE_API_URL);
export default function handler(request: Request) {
  return app.fetch(request, {
    ip: request.headers.get("x-vercel-forwarded-for"),
  });
}
