"use client";
import { useEffect, useState } from "react";
import {
  createClassGroup,
  joinClassGroup,
  leaveClassGroup,
  listGroupUpdates,
  listMyClassGroups,
  postGroupUpdate,
  retractGroupUpdate,
} from "../lib/class-groups.mjs";

export function ClassGroupPanel({ client, user, batch, onUpdatesChange }) {
  const [groups, setGroups] = useState([]);
  const [activeGroup, setActiveGroup] = useState(null);
  const [updates, setUpdates] = useState([]);
  const [groupName, setGroupName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [form, setForm] = useState({
    kind: "add",
    date: "",
    targetDate: "",
    name: "",
    type: "Lab",
    start: "14:00",
    end: "16:00",
    units: 2,
    batch: batch || "",
  });
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function refreshUpdates(group) {
    if (!group) {
      setUpdates([]);
      onUpdatesChange?.([]);
      return;
    }
    const list = await listGroupUpdates(client, group.id);
    setUpdates(list);
    onUpdatesChange?.(list);
  }

  useEffect(() => {
    if (!client || !user) return;
    listMyClassGroups(client, user)
      .then((list) => {
        setGroups(list);
        if (list.length) {
          setActiveGroup(list[0]);
          return refreshUpdates(list[0]);
        }
      })
      .catch((e) => setStatus(e.message));
  }, [client, user?.id]);

  if (!client || !user) {
    return (
      <section className="card">
        <h3>Shared Class Group</h3>
        <p>Sign in to create or join a class group for dated schedule updates.</p>
      </section>
    );
  }

  async function handleCreate(e) {
    e.preventDefault();
    if (!groupName.trim() || !joinCode.trim()) return;
    setBusy(true);
    setStatus("");
    try {
      const g = await createClassGroup(client, user, groupName, joinCode);
      setGroups((prev) => [...prev, g]);
      setActiveGroup(g);
      setGroupName("");
      setJoinCode("");
      await refreshUpdates(g);
      setStatus(`Created ${g.name} (${g.join_code}).`);
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(e) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setBusy(true);
    setStatus("");
    try {
      const g = await joinClassGroup(client, user, joinCode);
      setGroups((prev) =>
        prev.some((x) => x.id === g.id) ? prev : [...prev, g],
      );
      setActiveGroup(g);
      setJoinCode("");
      await refreshUpdates(g);
      setStatus(`Joined ${g.name}.`);
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handlePost(e) {
    e.preventDefault();
    if (!activeGroup || !form.date || !form.name.trim()) return;
    setBusy(true);
    setStatus("");
    try {
      await postGroupUpdate(client, user, activeGroup.id, form);
      await refreshUpdates(activeGroup);
      setForm((f) => ({ ...f, name: "" }));
      setStatus("Shared update saved and plan updated.");
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleRetract(id) {
    if (!activeGroup) return;
    setBusy(true);
    setStatus("");
    try {
      await retractGroupUpdate(client, user, id);
      await refreshUpdates(activeGroup);
      setStatus("Update retracted.");
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleLeave() {
    if (!activeGroup) return;
    setBusy(true);
    setStatus("");
    try {
      await leaveClassGroup(client, user, activeGroup.id);
      const next = groups.filter((g) => g.id !== activeGroup.id);
      setGroups(next);
      const nextActive = next[0] || null;
      setActiveGroup(nextActive);
      await refreshUpdates(nextActive);
      setStatus("Left class group.");
    } catch (err) {
      setStatus(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h3>Shared Class Group</h3>
      <p>
        Share dated additions, cancellations, and reschedules. Your attendance
        history and leave choices stay private.
      </p>
      {status && <p role="status">{status}</p>}
      {!activeGroup ? (
        <div style={{ display: "grid", gap: "1rem" }}>
          <form onSubmit={handleJoin}>
            <input
              placeholder="Join code (e.g. CS101-A)"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
            />
            <button type="submit" disabled={busy}>
              Join group
            </button>
          </form>
          <form onSubmit={handleCreate}>
            <input
              placeholder="Class name"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
            />
            <input
              placeholder="Join code"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value)}
            />
            <button type="submit" disabled={busy}>
              Create group
            </button>
          </form>
        </div>
      ) : (
        <div>
          <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
            <strong>
              {activeGroup.name} ({activeGroup.join_code})
            </strong>
            <button type="button" onClick={() => refreshUpdates(activeGroup)} disabled={busy}>
              Refresh
            </button>
            <button type="button" onClick={handleLeave} disabled={busy}>
              Leave
            </button>
          </div>
          <form onSubmit={handlePost} style={{ marginTop: "0.75rem" }}>
            <select
              value={form.kind}
              onChange={(e) => setForm({ ...form, kind: e.target.value })}
            >
              <option value="add">Add extra class</option>
              <option value="cancel">Cancel class</option>
              <option value="reschedule">Reschedule class</option>
            </select>
            <input
              type="date"
              value={form.date}
              onChange={(e) => setForm({ ...form, date: e.target.value })}
              required
            />
            {form.kind === "reschedule" && (
              <input
                type="date"
                value={form.targetDate}
                onChange={(e) => setForm({ ...form, targetDate: e.target.value })}
              />
            )}
            <input
              placeholder="Subject name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <input
              placeholder="Batch (optional)"
              value={form.batch}
              onChange={(e) => setForm({ ...form, batch: e.target.value })}
            />
            <button type="submit" disabled={busy}>
              Share update
            </button>
          </form>
          <ul>
            {updates.map((u) => (
              <li key={u.id}>
                <span>
                  {u.kind.toUpperCase()} {u.date}: {u.name} ({u.type})
                  {u.batch ? ` [${u.batch}]` : ""}
                </span>
                <button
                  type="button"
                  onClick={() => handleRetract(u.id)}
                  disabled={busy}
                >
                  Retract
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
