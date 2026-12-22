/**
 * Shared class group helpers for dated schedule updates.
 * Attendance history and leave choices remain private in `attendance_plans`.
 */

export function normalizeUpdate(row) {
  const payload = row.payload || {};
  return {
    id: row.id,
    groupId: row.group_id,
    kind: row.kind,
    date: row.date,
    targetDate: row.target_date || row.date,
    batch: row.batch || "",
    name: payload.name || "",
    type: payload.type || "Theory",
    start: payload.start || "",
    end: payload.end || "",
    newStart: payload.newStart || "",
    newEnd: payload.newEnd || "",
    units: payload.units ?? 1,
    policy: payload.policy || "count",
    createdBy: row.created_by,
    createdAt: row.created_at,
    retractedAt: row.retracted_at || null,
    retractedBy: row.retracted_by || null,
  };
}

export async function createClassGroup(client, user, name, joinCode) {
  const { data: group, error } = await client
    .from("class_groups")
    .insert({ name: name.trim(), join_code: joinCode.trim(), created_by: user.id })
    .select("id,name,join_code,created_by,created_at")
    .single();
  if (error) throw new Error("Couldn’t create class group.");
  const { error: memberError } = await client
    .from("class_group_members")
    .insert({ group_id: group.id, user_id: user.id, role: "owner" });
  if (memberError) throw new Error("Couldn’t join created class group.");
  return group;
}

export async function joinClassGroup(client, user, joinCode) {
  const { data: group, error } = await client.rpc("join_class_group", {
    p_join_code: String(joinCode || "").trim(),
  });
  if (error || !group) throw new Error("Class group not found.");
  return group;
}

export async function listMyClassGroups(client, user) {
  const { data: memberships, error } = await client
    .from("class_group_members")
    .select("group_id")
    .eq("user_id", user.id);
  if (error) throw new Error("Couldn’t load your class groups.");
  if (!memberships?.length) return [];
  const ids = memberships.map((m) => m.group_id);
  const { data: groups, error: groupError } = await client
    .from("class_groups")
    .select("id,name,join_code,created_by,created_at")
    .in("id", ids);
  if (groupError) throw new Error("Couldn’t load your class groups.");
  return groups || [];
}

export async function leaveClassGroup(client, user, groupId) {
  const { error } = await client
    .from("class_group_members")
    .delete()
    .eq("group_id", groupId)
    .eq("user_id", user.id);
  if (error) throw new Error("Couldn’t leave class group.");
}

export async function listGroupUpdates(client, groupId) {
  const { data, error } = await client
    .from("class_group_updates")
    .select(
      "id,group_id,kind,date,target_date,batch,payload,created_by,created_at,retracted_at,retracted_by",
    )
    .eq("group_id", groupId)
    .is("retracted_at", null)
    .order("created_at", { ascending: true });
  if (error) throw new Error("Couldn’t load class updates.");
  return (data || []).map(normalizeUpdate);
}

export async function postGroupUpdate(client, user, groupId, update) {
  const payload = {
    name: String(update.name || "").trim(),
    type: update.type || "Lecture",
    start: update.start || "",
    end: update.end || "",
    newStart: update.newStart || "",
    newEnd: update.newEnd || "",
    units: update.units ?? 1,
    policy: update.policy || "count",
  };
  const { data, error } = await client
    .from("class_group_updates")
    .insert({
      group_id: groupId,
      kind: update.kind,
      date: update.date,
      target_date: update.targetDate || null,
      batch: update.batch ? String(update.batch).trim() : null,
      payload,
      created_by: user.id,
    })
    .select(
      "id,group_id,kind,date,target_date,batch,payload,created_by,created_at,retracted_at,retracted_by",
    )
    .single();
  if (error) throw new Error("Couldn’t post class update.");
  return normalizeUpdate(data);
}

export async function retractGroupUpdate(client, user, updateId) {
  const { data, error } = await client
    .from("class_group_updates")
    .update({
      retracted_at: new Date().toISOString(),
      retracted_by: user.id,
    })
    .eq("id", updateId)
    .select("id,retracted_at,retracted_by")
    .single();
  if (error) throw new Error("Couldn’t retract class update.");
  return data;
}
