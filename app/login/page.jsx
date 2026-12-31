"use client";
import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
import { ArrowLeft, ArrowUpRight, CloudCheck } from "lucide-react";
import {
  localKey,
  draftKey,
  returnKey,
  readAccount,
  writeAccount,
} from "../../lib/cloud.mjs";

let client;
function connect() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  client ??= createClient(url, key);
  return client;
}
export default function Login() {
  const [mode, setMode] = useState("login"),
    [user, setUser] = useState(null),
    [draft, setDraft] = useState(null),
    [record, setRecord] = useState(undefined),
    [notice, say] = useState(""),
    [busy, setBusy] = useState(true),
    [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    async function init() {
      try {
        const saving = new URLSearchParams(location.search).has("save");
        if (saving) setDraft(JSON.parse(sessionStorage.getItem(draftKey)));
        if (
          new URLSearchParams(location.hash.slice(1)).has("error") ||
          new URLSearchParams(location.search).has("error")
        ) {
          say("Sign-in didn’t finish. Try again or use email.");
        }
        const sb = connect();
        if (!sb) {
          say(
            "Cloud saving isn’t connected yet. You can still use your plan on this device.",
          );
          return;
        }
        setReady(true);
        const { data } = await sb.auth.getSession();
        if (!live || !data.session) return;
        const {
          data: { user },
        } = await sb.auth.getUser();
        if (!live || !user) return;
        setUser(user);
        const existing = await readAccount(sb, user);
        if (live) setRecord(existing);
      } catch {
        if (live) say("Couldn’t open your account. Reload to try again.");
      } finally {
        if (live) setBusy(false);
      }
    }
    init();
    return () => {
      live = false;
    };
  }, []);
  async function act(fn) {
    if (busy) return;
    setBusy(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(e.message || "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  function googleLogin() {
    act(async () => {
      const { error } = await connect().auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: location.origin + "/login" + (draft ? "?save=1" : ""),
          queryParams: { prompt: "select_account" },
        },
      });
      if (error) throw error;
    });
  }
  function authenticate(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const credentials = {
      email: fields.get("email").trim(),
      password: fields.get("password"),
    };
    act(async () => {
      const auth = connect().auth;
      const { data, error } =
        mode === "signup"
          ? await auth.signUp({
              ...credentials,
              options: {
                emailRedirectTo:
                  location.origin + "/login" + (draft ? "?save=1" : ""),
              },
            })
          : await auth.signInWithPassword(credentials);
      if (error) throw error;
      if (!data.session) {
        setMode("login");
        say(
          "Check your email to confirm your account, then sign in here to finish.",
        );
        return;
      }
      setUser(data.user);
      setRecord(await readAccount(connect(), data.user));
    });
  }
  function back() {
    if (draft) {
      sessionStorage.setItem(returnKey, JSON.stringify({ plan: draft }));
      sessionStorage.removeItem(draftKey);
    }
    location.replace(draft ? "/?resume=1" : "/");
  }
  function storePlan() {
    act(async () => {
      await writeAccount(connect(), user, draft, record);
      sessionStorage.setItem(
        returnKey,
        JSON.stringify({ plan: draft, saved: true }),
      );
      sessionStorage.removeItem(draftKey);
      location.replace("/?resume=1");
    });
  }
  function restore() {
    act(async () => {
      if (
        localStorage.getItem(localKey) &&
        !confirm("Replace the plan on this browser with your cloud copy?")
      )
        return;
      sessionStorage.setItem(
        returnKey,
        JSON.stringify({ plan: record.plan, saved: true }),
      );
      location.replace("/?resume=1");
    });
  }
  const signup = mode === "signup";
  return (
    <main className="account-page">
      <section className="account-card">
        <button className="back-link" disabled={busy} onClick={back}>
          <ArrowLeft size={18} />
          {draft ? "Back to plan" : "Home"}
        </button>
        <h2>
          {user
            ? draft
              ? "Save your plan"
              : "Your plan"
            : !ready && !busy
              ? "Cloud saving"
              : signup
                ? "Create account"
                : "Log in"}
        </h2>
        {!ready && !busy && !user ? (
          <>
            <p>
              Cloud saving isn’t connected on this deployment yet. Build a plan
              on this device — it stays in your browser until cloud login is
              configured.
            </p>
            <button className="primary" onClick={back}>
              Back to planner
            </button>
          </>
        ) : user ? (
          <>
            <p>
              Signed in as <b>{user.email}</b>
            </p>
            {record !== undefined && (
              <>
                {record && (
                  <p>
                    Saved{" "}
                    {new Date(record.updated_at).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}{" "}
                    · {record.plan.rows.length} weekly classes
                  </p>
                )}
                {draft ? (
                  <>
                    <p>
                      {draft.rows.length} weekly classes · {draft.start} to{" "}
                      {draft.end}
                    </p>
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={storePlan}
                    >
                      <CloudCheck size={18} />
                      {record ? "Replace cloud copy" : "Save to account"}
                    </button>
                  </>
                ) : record ? (
                  <button className="primary" disabled={busy} onClick={restore}>
                    Open saved plan <ArrowUpRight size={18} />
                  </button>
                ) : (
                  <p>
                    No saved plan yet. Build one and choose Save to account.
                  </p>
                )}
              </>
            )}
            <button
              className="plain"
              disabled={busy}
              onClick={() =>
                act(async () => {
                  const { error } = await connect().auth.signOut({
                    scope: "local",
                  });
                  if (error) throw error;
                  setUser(null);
                  setRecord(undefined);
                  setMode("login");
                })
              }
            >
              Sign out
            </button>
          </>
        ) : (
          ready && (
            <>
              <p>
                {draft
                  ? "Keep your timetable, attendance and leave dates across devices."
                  : "Open your saved Attendance Maxxing plan."}
              </p>
              <button
                type="button"
                className="primary"
                onClick={googleLogin}
                disabled={busy}
              >
                Continue with Google <ArrowUpRight size={18} />
              </button>
              <form onSubmit={authenticate}>
                <span>or use email</span>
                <label className="field">
                  Email
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    required
                  />
                </label>
                <label className="field">
                  Password
                  <input
                    type="password"
                    name="password"
                    autoComplete={signup ? "new-password" : "current-password"}
                    minLength={signup ? 8 : 1}
                    required
                  />
                </label>
                <button className="primary" disabled={busy}>
                  {signup ? "Create account" : "Log in"}{" "}
                  <ArrowUpRight size={18} />
                </button>
              </form>
              <button
                className="plain"
                disabled={busy}
                onClick={() => {
                  say("");
                  setMode(signup ? "login" : "signup");
                }}
              >
                {signup
                  ? "Already have an account? Log in"
                  : "New here? Create an account"}
              </button>
            </>
          )
        )}
        <div role="status">
          {busy ? "Please wait…" : ready || user ? notice : ""}
        </div>
      </section>
    </main>
  );
}
