import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { writeFileSync } from "node:fs";
const roles = ["Owner", "Manager", "Waiter", "Chef", "Housekeeping", "Cashier"];
const token = () => randomBytes(32).toString("hex");
const hash = (password, salt = token()) =>
  salt + ":" + scryptSync(password, salt, 64).toString("hex");
export function deny(message = "Access denied", status = 403) {
  throw Object.assign(Error(message), { status });
}
export function access(db, port, demo) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS accounts (username TEXT PRIMARY KEY, name TEXT, role TEXT, secret TEXT, enabled INTEGER DEFAULT 1)",
  );
  const get = (name) =>
    db.prepare("SELECT * FROM accounts WHERE username=?").get(name);
  const empty = () => !db.prepare("SELECT 1 FROM accounts LIMIT 1").get();
  function add({ username, name, role, password }) {
    if (
      !roles.includes(role) ||
      !/^[-a-z0-9._]{3,36}$/.test(username) ||
      typeof name !== "string" ||
      !name.trim() ||
      name.length > 60
    )
      deny(
        "Check name, role and username. Use 3–36 letters, numbers, dots, underscores or hyphens.",
        400,
      );
    if (get(username)) deny("Username already in use", 409);
    db.prepare(
      "INSERT INTO accounts(username,name,role,secret) VALUES(?,?,?,?)",
    ).run(username, name.trim(), role, hash(password));
  }
  if (demo && empty()) {
    let lines = [
      "Aurelia • Demo logins only. Keep private. Passwords shown are initial values.",
      "Username     Password",
    ];
    db.exec("BEGIN");
    for (let [i, role] of roles.entries()) {
      let username = role.toLowerCase(),
        password =
          process.env.DB_FILE === ":memory:"
            ? "TestOnly-" + role + "-900"
            : randomBytes(12).toString("base64url");
      add({
        username,
        password,
        role,
        name: [
          "Aditi Rao",
          "Arjun Mehta",
          "Raj Malhotra",
          "Ravi Kumar",
          "Neha Verma",
          "Pooja Shah",
        ][i],
      });
      lines.push(username.padEnd(13) + password);
    }
    if (process.env.DB_FILE !== ":memory:")
      writeFileSync("Demo logins.txt", lines.join("\n"), {
        mode: 0o600,
        flag: "wx",
      });
    db.exec("COMMIT");
  }
  let sessions = new Map(),
    attempts = new Map(),
    cookie = "aurelia_" + port;
  function revoke(username) {
    for (let [id, s] of sessions)
      if (s.username === username) sessions.delete(id);
  }
  function identify(req, res, local) {
    const id = req.headers.cookie
      ?.split("; ")
      .find((x) => x.startsWith(cookie + "="))
      ?.split("=")[1];
    const session = sessions.get(id);
    if (session && session.until <= Date.now()) sessions.delete(id);
    const account = sessions.has(id) ? get(session.username) : null;
    const user = account?.enabled
      ? { username: account.username, name: account.name, role: account.role }
      : null;
    const send = (value) => res.end(JSON.stringify(value));
    function setCookie(value, seconds) {
      res.setHeader(
        "Set-Cookie",
        cookie +
          "=" +
          value +
          "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
          seconds +
          (req.socket.encrypted ? "; Secure" : ""),
      );
    }
    return {
      user,
      async handle(data) {
        if (!data) return send({ user, setup: local && empty(), demo });
        let { action, password, name, role } = data;
        let username = String(data.username || "")
          .trim()
          .toLowerCase();
        if (action === "logout") {
          sessions.delete(id);
          setCookie("", 0);
          return send({});
        }
        if (action === "login" || action === "setup") {
          let address = req.socket.remoteAddress,
            now = Date.now();
          let recent = (attempts.get(address) || []).filter(
            (t) => t > now - 60000,
          );
          if (recent.length >= 12)
            deny("Too many attempts. Try again in a minute.", 429);
          attempts.set(address, [...recent, now]);
          if (action === "setup") {
            if (!local || !empty()) deny();
            check(password);
            add({ name, username, password, role: "Owner" });
          }
          let record = get(username);
          if (typeof password !== "string" || password.length > 128)
            deny("Invalid login", 401);
          let actual = hash(password, record?.secret.split(":")[0]);
          if (
            !record?.enabled ||
            !timingSafeEqual(Buffer.from(actual), Buffer.from(record.secret))
          )
            deny("Incorrect username or password", 401);
          attempts.delete(address);
          sessions.delete(id);
          let fresh = token();
          sessions.set(fresh, { username, until: now + 8 * 3600000 });
          setCookie(fresh, 28800);
          return send({ ok: true });
        }
        if (!user) deny("Sign in again", 401);
        if (action === "change") {
          if (
            typeof data.current !== "string" ||
            data.current.length > 128 ||
            !timingSafeEqual(
              Buffer.from(hash(data.current, account.secret.split(":")[0])),
              Buffer.from(account.secret),
            )
          )
            deny("Current password is incorrect");
          username = user.username;
        } else if (user.role !== "Owner") deny();
        if (action === "create") {
          check(password);
          add({ username, password, name, role });
        } else if (action === "reset" || action === "change") {
          if (
            !get(username) ||
            (action === "reset" && get(username).role === "Owner")
          )
            deny();
          check(password);
          db.prepare("UPDATE accounts SET secret=? WHERE username=?").run(
            hash(password),
            username,
          );
          revoke(username);
        } else if (
          action === "toggle" &&
          get(username) &&
          get(username).role !== "Owner"
        ) {
          db.prepare(
            "UPDATE accounts SET enabled=1-enabled WHERE username=?",
          ).run(username);
          revoke(username);
        } else deny();
        send({ ok: true });
      },
    };
  }
  function check(p) {
    if (typeof p !== "string" || p.trim().length < 12 || p.length > 128)
      deny("Use 12–128 characters for the password", 400);
  }
  return {
    identify,
    list: () =>
      db
        .prepare(
          "SELECT username,name,role,enabled FROM accounts ORDER BY rowid",
        )
        .all(),
  };
}
