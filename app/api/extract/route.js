import { extractPage } from "../../../lib/extraction/vision.mjs";
import { Buffer } from "node:buffer";
export const runtime = "nodejs";
export const maxDuration = 60;
const json = (body, status = 200) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
export function GET() {
  return json({ available: Boolean(process.env.GEMINI_API_KEY) });
}

const limit = 3000000;
// Per-instance backstop. Use provider quotas and edge rate limits for a public deployment.
let requests = [];
export async function POST(req) {
  if (!process.env.GEMINI_API_KEY)
    return json(
      { error: "Vision is not configured. Use local recognition." },
      503,
    );
  if (
    req.headers.get("x-timetable-page") !== "1" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return json({ error: "Use the timetable upload form." }, 403);
  if (req.headers.get("content-type") !== "image/jpeg" || !req.body)
    return json({ error: "Expected one JPEG page." }, 415);
  const large = () =>
    json({ error: "Crop the page to the timetable and retry." }, 413);
  if (Number(req.headers.get("content-length")) > limit) return large();
  const chunks = [],
    reader = req.body.getReader();
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > limit) {
        await reader.cancel();
        return large();
      }
      chunks.push(value);
    }
    const bytes = Buffer.concat(chunks);
    if (bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255)
      return json({ error: "Invalid JPEG page." }, 400);
    const now = Date.now();
    requests = requests.filter((t) => t > now - 60000);
    if (requests.length >= 10)
      return json({ error: "Too many scans. Try again in one minute." }, 429);
    requests.push(now);
    return json(
      await extractPage(
        bytes.toString("base64"),
        process.env.GEMINI_API_KEY,
        process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      ),
    );
  } catch {
    return json(
      {
        error:
          "Vision did not return a valid timetable. Your local results are still available.",
      },
      502,
    );
  }
}
