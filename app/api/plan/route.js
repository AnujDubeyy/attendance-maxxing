import { plan } from "../../../lib/plan.mjs";
export async function POST(req) {
  try {
    const raw = await req.text();
    if (raw.length > 250000) throw Error("Plan too large.");
    const s = JSON.parse(raw);
    if (
      !Array.isArray(s.rows) ||
      !Array.isArray(s.events) ||
      (s.unresolved !== undefined && !Array.isArray(s.unresolved)) ||
      s.rows.length > 250 ||
      s.events.length > 450 ||
      ![0, 1, 2].includes(+s.interval)
    )
      throw Error("Invalid schedule or too many entries.");
    return Response.json(plan(s), { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 400 });
  }
}
