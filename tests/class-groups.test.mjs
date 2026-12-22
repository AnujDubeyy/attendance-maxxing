import test from "node:test";
import assert from "node:assert/strict";
import { plan } from "../lib/plan.mjs";
import {
  createClassGroup,
  joinClassGroup,
  listGroupUpdates,
  normalizeUpdate,
  postGroupUpdate,
} from "../lib/class-groups.mjs";

const baseState = (overrides = [], extra = {}) => ({
  mode: "each",
  target: 75,
  lab: 75,
  interval: 0,
  sat: "off",
  start: "2026-12-21", // Monday
  end: "2027-01-03", // Sunday (2 weeks)
  batch: "B1",
  rows: [
    {
      day: 2, // Wednesday
      start: "09:00",
      end: "10:00",
      name: "Algorithms",
      type: "Theory",
      policy: "count",
      units: 1,
    },
  ],
  events: [],
  pins: {},
  history: {},
  overrides,
  ...extra,
});

const dayUnits = (result, date) => {
  const entry = result.timeline.find((d) => d.date === date);
  return entry ? entry.rows.reduce((sum, r) => sum + +r.units, 0) : 0;
};

test("acceptance: extra Wednesday lab for tomorrow affects both classmates once, leaves next Wednesday and outsiders unaffected", () => {
  const extraLabRow = {
    id: "upd-1",
    group_id: "grp-cs101",
    kind: "add",
    date: "2026-12-23", // Tomorrow (Wednesday)
    target_date: null,
    batch: null,
    payload: {
      name: "DBMS",
      type: "Lab",
      start: "14:00",
      end: "16:00",
      units: 2,
      policy: "count",
    },
    created_by: "student-a",
    created_at: "2026-12-22T10:00:00Z",
    retracted_at: null,
  };

  const normalized = normalizeUpdate(extraLabRow);

  // Student A (who posted it, with their own private leave pin on Monday)
  const studentA = plan(
    baseState([normalized], { pins: { "2026-12-21": "leave" } }),
  );
  // Student B (same class group, different private pins)
  const studentB = plan(
    baseState([normalized, normalized], { pins: { "2026-12-28": "go" } }),
  );
  // Student C (outside that class group)
  const outsider = plan(baseState([]));

  // Both classmates see the extra 2-unit lab tomorrow (1 + 2 = 3 units)
  assert.equal(dayUnits(studentA, "2026-12-23"), 3);
  // Reflected once even if duplicate update rows exist
  assert.equal(dayUnits(studentB, "2026-12-23"), 3);
  // Next Wednesday (2026-12-30) is unaffected (1 unit)
  assert.equal(dayUnits(studentA, "2026-12-30"), 1);
  assert.equal(dayUnits(studentB, "2026-12-30"), 1);
  // Outsider is unaffected tomorrow
  assert.equal(dayUnits(outsider, "2026-12-23"), 1);
});

test("batch scope: update for B1 applies to B1 and not B2", () => {
  const b1Only = normalizeUpdate({
    id: "upd-b1",
    group_id: "grp-cs101",
    kind: "add",
    date: "2026-12-23",
    batch: "B1",
    payload: {
      name: "OS",
      type: "Lab",
      start: "14:00",
      end: "16:00",
      units: 2,
    },
    created_at: "2026-12-22T10:00:00Z",
  });

  const b1Plan = plan(baseState([b1Only], { batch: "B1" }));
  const b2Plan = plan(baseState([b1Only], { batch: "B2" }));

  assert.equal(dayUnits(b1Plan, "2026-12-23"), 3);
  assert.equal(dayUnits(b2Plan, "2026-12-23"), 1);
});

test("cancellations, reschedules, and retractions only affect targeted dates", () => {
  const reschedule = normalizeUpdate({
    id: "upd-resched",
    group_id: "grp-cs101",
    kind: "reschedule",
    date: "2026-12-23",
    target_date: "2026-12-24", // Moved from Wed to Thu
    batch: null,
    payload: {
      name: "Algorithms",
      type: "Theory",
      start: "09:00",
      end: "10:00",
      newStart: "11:00",
      newEnd: "12:00",
      units: 1,
    },
    created_at: "2026-12-22T10:00:00Z",
  });

  const moved = plan(baseState([reschedule]));
  assert.equal(dayUnits(moved, "2026-12-23"), 0);
  assert.equal(dayUnits(moved, "2026-12-24"), 1);
  assert.equal(dayUnits(moved, "2026-12-30"), 1);

  // Retracting the mistaken update restores original schedule
  const retracted = { ...reschedule, retractedAt: "2026-12-22T11:00:00Z" };
  const restored = plan(baseState([retracted]));
  assert.equal(dayUnits(restored, "2026-12-23"), 1);
  assert.equal(dayUnits(restored, "2026-12-24"), 0);
});

test("add-then-cancel: cancelling a previously added extra class removes it chronologically", () => {
  const added = normalizeUpdate({
    id: "upd-add",
    group_id: "grp-cs101",
    kind: "add",
    date: "2026-12-23",
    batch: null,
    payload: {
      name: "DBMS",
      type: "Lab",
      start: "14:00",
      end: "16:00",
      units: 2,
      policy: "count",
    },
    created_at: "2026-12-22T10:00:00Z",
  });
  const cancelled = normalizeUpdate({
    id: "upd-cancel",
    group_id: "grp-cs101",
    kind: "cancel",
    date: "2026-12-23",
    batch: null,
    payload: {
      name: "DBMS",
      type: "Lab",
      start: "14:00",
      end: "16:00",
    },
    created_at: "2026-12-22T11:00:00Z",
  });

  const result = plan(baseState([added, cancelled]));
  assert.equal(dayUnits(result, "2026-12-23"), 1);
  assert.equal(dayUnits(result, "2026-12-30"), 1);
});

function createMockSupabase() {
  const db = {
    class_groups: [],
    class_group_members: [],
    class_group_updates: [],
  };
  let seq = 1;
  const asUser = (user) => {
    const isMember = (groupId) =>
      db.class_group_members.some(
        (m) => m.group_id === groupId && m.user_id === user.id,
      );
    return {
      async rpc(fn, args) {
        if (fn === "join_class_group") {
          const group = db.class_groups.find(
            (g) => g.join_code === args.p_join_code,
          );
          if (!group) return { data: null, error: { message: "Not found" } };
          if (!isMember(group.id)) {
            db.class_group_members.push({
              group_id: group.id,
              user_id: user.id,
              role: "member",
              joined_at: new Date().toISOString(),
            });
          }
          return { data: group, error: null };
        }
        return { data: null, error: { message: "Unknown RPC" } };
      },
      from(table) {
        const filters = [];
        let action = "select";
        let payload = null;
        const applyFilters = () => {
          let rows = db[table].slice();
          if (table === "class_groups") {
            rows = rows.filter(
              (r) => r.created_by === user.id || isMember(r.id),
            );
          } else if (table === "class_group_updates") {
            rows = rows.filter((r) => isMember(r.group_id));
          }
          for (const f of filters) rows = rows.filter(f);
          return rows;
        };
        const exec = async () => {
          if (action === "insert") {
            const row = {
              id: `id-${seq++}`,
              created_at: new Date(Date.now() + seq * 1000).toISOString(),
              retracted_at: null,
              retracted_by: null,
              ...payload,
            };
            if (table === "class_group_updates" && !isMember(row.group_id)) {
              return { data: null, error: { message: "RLS denied" } };
            }
            db[table].push(row);
            return { data: row, error: null };
          }
          if (action === "select") {
            return { data: applyFilters(), error: null };
          }
          return { data: null, error: null };
        };
        const builder = {
          insert(p) {
            action = "insert";
            payload = p;
            return builder;
          },
          select() {
            return builder;
          },
          eq(col, val) {
            filters.push((r) => r[col] === val);
            return builder;
          },
          is(col, val) {
            filters.push((r) => r[col] === val);
            return builder;
          },
          order(col, { ascending = true } = {}) {
            const p = exec().then((res) => {
              if (!res.data) return res;
              const sorted = [...res.data].sort((a, b) =>
                ascending
                  ? String(a[col]).localeCompare(String(b[col]))
                  : String(b[col]).localeCompare(String(a[col])),
              );
              return { data: sorted, error: null };
            });
            return p;
          },
          async single() {
            const res = await exec();
            if (res.error) return res;
            return {
              data: Array.isArray(res.data) ? res.data[0] || null : res.data,
              error: null,
            };
          },
          then(resolve, reject) {
            return exec().then(resolve, reject);
          },
        };
        return builder;
      },
    };
  };
  return { asUser };
}

test("integration: two students join a group, one posts an update, the other fetches it while keeping plans private", async () => {
  const supa = createMockSupabase();
  const studentA = { id: "user-a" };
  const studentB = { id: "user-b" };
  const outsider = { id: "user-c" };

  const clientA = supa.asUser(studentA);
  const clientB = supa.asUser(studentB);
  const clientC = supa.asUser(outsider);

  // Student A creates a class group
  const group = await createClassGroup(clientA, studentA, "CS101", "CS101-A");

  // Student B joins the same class group via RPC join_code (even before being a member)
  const joined = await joinClassGroup(clientB, studentB, "CS101-A");
  assert.equal(joined.id, group.id);

  // Student A posts an extra Wednesday lab for tomorrow
  await postGroupUpdate(clientA, studentA, group.id, {
    kind: "add",
    date: "2026-12-23",
    name: "DBMS",
    type: "Lab",
    start: "14:00",
    end: "16:00",
    units: 2,
    policy: "count",
  });

  // Student B fetches shared updates; outsider receives none
  const updatesA = await listGroupUpdates(clientA, group.id);
  const updatesB = await listGroupUpdates(clientB, group.id);
  const updatesC = await listGroupUpdates(clientC, group.id);
  assert.equal(updatesA.length, 1);
  assert.equal(updatesB.length, 1);
  assert.equal(updatesC.length, 0);

  // Both classmates recalculate their own plans with private pins
  const planA = plan(baseState(updatesA, { pins: { "2026-12-21": "leave" } }));
  const planB = plan(baseState(updatesB, { pins: { "2026-12-28": "go" } }));
  const planC = plan(baseState(updatesC));

  assert.equal(dayUnits(planA, "2026-12-23"), 3);
  assert.equal(dayUnits(planB, "2026-12-23"), 3);
  assert.equal(dayUnits(planC, "2026-12-23"), 1);
  // Next Wednesday is unaffected for everyone
  assert.equal(dayUnits(planA, "2026-12-30"), 1);
  assert.equal(dayUnits(planB, "2026-12-30"), 1);
});
