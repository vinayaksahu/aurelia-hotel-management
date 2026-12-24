import { Alerts } from "./Extras";
import React, { useState } from "react";
import {
  Sunrise,
  LockKeyhole,
  UserRound,
  ArrowRight,
  LogOut,
  ChefHat,
  BellRing,
  Brush,
  Eye,
  EyeOff,
  CheckCircle2,
  ShieldCheck,
} from "lucide-react";
import Landscape from "./Landscape";
import "./portals.css";
export async function authCall(data) {
  let res = await fetch(
      "/auth",
      data
        ? {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          }
        : {},
    ),
    x = await res.json();
  if (!res.ok) throw Error(x.error);
  return x;
}
const roles = ["Cashier", "Manager", "Waiter", "Chef", "Housekeeping"];
function Password({ label = "Password", name = "password", fresh = false }) {
  const [visible, V] = useState(false);
  return (
    <label>
      {label}
      <span className="pass">
        <LockKeyhole />
        <input
          name={name}
          type={visible ? "text" : "password"}
          required
          minLength={fresh ? 12 : 1}
          maxLength={128}
          autoComplete={fresh ? "new-password" : "current-password"}
          placeholder={fresh ? "At least 12 characters" : "Enter your password"}
        />
        <button
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          onClick={() => V(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </label>
  );
}
function Username() {
  return (
    <label>
      Username
      <span className="pass">
        <UserRound />
        <input
          required
          name="username"
          autoComplete="username"
          placeholder="Enter your username"
          maxLength={36}
        />
      </span>
    </label>
  );
}
function Form({ action, done, children, title, extra }) {
  let [error, E] = useState(""),
    [busy, B] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        let form = e.currentTarget;
        E("");
        B(true);
        try {
          await authCall({
            action,
            ...extra,
            ...Object.fromEntries(new FormData(form)),
          });
          form.reset();
          done();
        } catch (err) {
          E(err.message);
        } finally {
          B(false);
        }
      }}
    >
      {children}
      {error && (
        <span className="error" role="alert">
          {error}
        </span>
      )}
      <button disabled={busy} className="primary">
        {busy ? "Please wait…" : title}
        <ArrowRight />
      </button>
    </form>
  );
}
export function Login({ session }) {
  const setup = session.setup;
  return (
    <div className="login">
      <section>
        <div className="hero">
          <Landscape />
          <div>
            <strong className="logo">
              <Sunrise /> Aurelia
            </strong>
            <span>Hotel management</span>
          </div>
        </div>
        <div className="inside">
          <h1>{setup ? "Set up your hotel" : "Welcome back"}</h1>
          <p>
            {setup
              ? "Create the first owner account on this computer."
              : "Sign in to open your personal dashboard."}
          </p>
          {session.error ? (
            <p className="error">{session.error}</p>
          ) : (
            <Form
              action={setup ? "setup" : "login"}
              title={setup ? "Create owner account" : "Sign in"}
              done={() => location.reload()}
            >
              {session.activation && (
                <label>
                  Private activation code
                  <input
                    type="password"
                    name="code"
                    required
                    autoComplete="off"
                  />
                </label>
              )}
              {setup && (
                <label>
                  Owner name
                  <input name="name" required maxLength={60} />
                </label>
              )}
              <Username />
              <Password fresh={setup} />
            </Form>
          )}
          <small>
            <ShieldCheck />
            {session.demo
              ? "Demo hotel · Use your demo credentials"
              : "Access is based on your assigned role"}
          </small>
        </div>
      </section>
    </div>
  );
}
export function Profile({ user }) {
  return (
    <>
      <h2>
        {user.name} · {user.role}
      </h2>
      <p>Signed in as {user.username}</p>
      <Form
        action="change"
        title="Change password and sign out"
        done={() => location.reload()}
      >
        <Password label="Current password" name="current" />
        <Password label="New password" fresh />
      </Form>
    </>
  );
}
export function Accounts({ s, T }) {
  const [mode, M] = useState(null);
  function done() {
    location.reload();
  }
  return (
    <>
      <p>
        Staff can sign in at <b>{s.base}</b>. Keep individual passwords private.
      </p>
      <button className="primary" onClick={() => M("new")}>
        Create login
      </button>
      {mode && (
        <div className="overlay">
          <section>
            <div className="row">
              <h2>{mode === "new" ? "New login" : "Reset · " + mode.name}</h2>
              <button onClick={() => M(null)}>Cancel</button>
            </div>
            <Form
              action={mode === "new" ? "create" : "reset"}
              extra={{ username: mode.username }}
              title={mode === "new" ? "Create account" : "Reset password"}
              done={done}
            >
              {mode === "new" && (
                <>
                  <label>
                    Full name
                    <input required name="name" maxLength={60} />
                  </label>
                  <Username />
                  <label>
                    Role
                    <select name="role">
                      {roles.map((role) => (
                        <option key={role}>{role}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}
              <Password fresh />
            </Form>
          </section>
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Name",
                "Username",
                "Role",
                "Access",
                "Password",
                "Account",
              ].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {s.accounts.map((a) => (
              <tr key={a.username}>
                <td>{a.name}</td>
                <td>{a.username}</td>
                <td>{a.role}</td>
                <td>{a.enabled ? "Active" : "Disabled"}</td>
                {a.role === "Owner" ? (
                  <td colSpan="2">Manage in profile</td>
                ) : (
                  <>
                    <td>
                      <button onClick={() => M(a)}>Reset password</button>
                    </td>
                    <td>
                      <button
                        onClick={() =>
                          authCall({ action: "toggle", username: a.username })
                            .then(done)
                            .catch((e) => T(e.message))
                        }
                      >
                        {a.enabled ? "Disable" : "Enable"}
                      </button>
                    </td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
const config = {
  Waiter: [
    BellRing,
    "Table service",
    ["New orders", "Ready to serve", "Table requests"],
    ["Confirm order", "", "", "Mark delivered"],
  ],
  Chef: [
    ChefHat,
    "Kitchen",
    ["To prepare", "Cooking"],
    ["", "Start cooking", "Mark ready"],
  ],
  Housekeeping: [
    Brush,
    "Housekeeping",
    ["New requests", "In progress", "Room cleaning"],
    [],
  ],
};
export function Work({ s, request, stages }) {
  let { user, jobs, rooms } = s,
    role = user.role;
  let [Icon, title, labels, actions] = config[role];
  let [profile, P] = useState(false),
    [filter, F] = useState(-1);
  function group(j) {
    return role === "Chef"
      ? j.step - 1
      : role === "Housekeeping"
        ? j.step
        : j.type === "Dining"
          ? Number(j.step === 3)
          : 2;
  }
  const tasks = [
    ...jobs,
    ...rooms.map((name) => ({
      room: name,
      place: "Room " + name,
      step: 2,
      items: "Clean and prepare for the next guest",
    })),
  ];
  return (
    <div className="work">
      <header className="row">
        <strong className="logo">
          <Sunrise />
          Aurelia
        </strong>
        <div className="flex">
          <button onClick={() => P(!profile)}>
            <UserRound />
            {profile ? "Back to tasks" : user.name}
          </button>
          <button
            aria-label="Sign out"
            title="Sign out"
            onClick={() =>
              authCall({ action: "logout" }).then(() => location.reload())
            }
          >
            <LogOut />
          </button>
        </div>
      </header>
      <div className="body">
        {profile ? (
          <section>
            <Profile user={user} />
          </section>
        ) : (
          <>
            <div className="hero">
              <Landscape />
              <div>
                <b>
                  <Icon />
                  {s.hotel}
                </b>
                <h1>{title}</h1>
                <span>{role} dashboard</span>
              </div>
            </div>
            <Alerts tasks={tasks} />
            <div className="stats">
              {labels.map((l, i) => (
                <button
                  key={l}
                  className={"stat " + (filter === i ? "chosen" : "")}
                  onClick={() => F(filter === i ? -1 : i)}
                >
                  {l}
                  <div>{tasks.filter((j) => group(j) === i).length}</div>
                </button>
              ))}
            </div>
            <div className="row">
              <h2>{labels[filter] || "Active tasks"}</h2>
              <span className="pill">Live queue</span>
            </div>
            <div className="cards">
              {tasks
                .filter((j) => filter === -1 || filter === group(j))
                .map((j) => (
                  <article key={j.id || j.place}>
                    <div className="row">
                      <h2>{j.place}</h2>
                      <span className="pill">
                        {j.room ? "Cleaning" : stages(j)[j.step]}
                      </span>
                    </div>
                    {j.id && (
                      <small>
                        #{j.id} · {new Date(j.time).toLocaleTimeString()}
                      </small>
                    )}
                    <p>{j.items}</p>
                    {!j.room && j.step === 0 && (
                      <button
                        className="outline"
                        onClick={() =>
                          confirm("Reject this request?") &&
                          request({ id: j.id, step: j.step, reject: true })
                        }
                      >
                        Reject
                      </button>
                    )}
                    <button
                      className="primary"
                      onClick={() =>
                        (role !== "Waiter" ||
                          j.type !== "Dining" ||
                          j.step !== 0 ||
                          confirm("Guest verified at " + j.place + "?")) &&
                        request(
                          j.room
                            ? { action: "ready", room: j.room }
                            : { id: j.id, step: j.step, verified: true },
                        )
                      }
                    >
                      {j.room
                        ? "Mark room ready"
                        : j.type === "Dining"
                          ? actions[j.step]
                          : j.step === 0
                            ? "On the way"
                            : "Complete request"}{" "}
                      <ArrowRight />
                    </button>
                  </article>
                ))}
            </div>
            {!tasks.some((j) => filter === -1 || filter === group(j)) && (
              <center>
                <CheckCircle2 /> All caught up
              </center>
            )}
          </>
        )}
      </div>
    </div>
  );
}
