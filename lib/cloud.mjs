export const localKey = "am-mvp-1";
export const draftKey = "am-cloud-draft-v1";
export const returnKey = "am-return-v1";
const pick = (data, fields) =>
  Object.fromEntries(
    fields
      .split(" ")
      .filter((k) => Object.hasOwn(data, k))
      .map((k) => [k, data[k]]),
  );
// Explicit allowlists keep files, previews, filenames and OCR evidence local.
export function snapshot(s) {
  return {
    ...pick(
      s,
      "division resolutions targets reviewed batch minor target lab mode interval period sat start end style commute pins history region clubs hasEvents mid manual imported weekends breaks choices",
    ),
    source: "",
    rows: s.rows.map((r) => ({
      ...pick(
        r,
        "day start end name type batch minor division policy units enabled skip code cellId slotCode",
      ),
      region: !!r.region,
      review: !!r.review,
    })),
    events: s.events.map((e) =>
      pick(e, "from to kind name credit missed until keep"),
    ),
  };
}
export async function readAccount(client, user) {
  const { data, error } = await client
    .from("attendance_plans")
    .select("plan,updated_at")
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) throw new Error("Couldn’t load your saved plan. Try again.");
  return data;
}
export async function writeAccount(client, user, plan, previous) {
  const table = client.from("attendance_plans");
  const record = { plan: snapshot(plan), updated_at: new Date().toISOString() };
  const query = previous
    ? table
        .update(record)
        .eq("user_id", user.id)
        .eq("updated_at", previous.updated_at)
    : table.insert({ ...record, user_id: user.id });
  const { data, error } = await query.select("updated_at").maybeSingle();
  if (error || !data)
    throw new Error(
      "Couldn’t save this copy. Reload to check for a newer plan.",
    );
}
