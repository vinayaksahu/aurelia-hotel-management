import { deny, update, view, guest } from "./shared.mjs";
import activation from "./activation.mjs";
import { subscribe, notify } from "./push.mjs";
import assets from "./assets.json";
import { connect } from "./postgres/database.mjs";
const encode = (s) => new TextEncoder().encode(s);
const hex = (a) =>
  Array.from(new Uint8Array(a), (x) => x.toString(16).padStart(2, "0")).join(
    "",
  );
const digest = async (s) =>
  hex(await crypto.subtle.digest("SHA-256", encode(s)));
async function hash(password, salt = crypto.randomUUID()) {
  if (
    typeof password !== "string" ||
    password.length > 128 ||
    password.trim().length < 12
  )
    deny("Use 12–128 characters.", 400);
  let key = await crypto.subtle.importKey(
    "raw",
    encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  return (
    salt +
    ":" +
    hex(
      await crypto.subtle.deriveBits(
        {
          name: "PBKDF2",
          hash: "SHA-256",
          salt: encode(salt),
          iterations: 100000,
        },
        key,
        256,
      ),
    )
  );
}
async function verify(p, a) {
  if (typeof p !== "string" || p.trim().length < 12 || p.length > 128)
    deny("Incorrect login", 401);
  let x = await hash(p, a?.secret.split(":")[0]);
  if (!a?.enabled || x !== a.secret) deny("Incorrect login", 401);
}
const initial = () => ({
  hotel: "Aurelia",
  manager: "Manager",
  rev: 1,
  keys: Object.fromEntries(
    Array.from({ length: 12 }, (_, i) => [
      crypto.randomUUID(),
      "Table " + String(i + 1).padStart(2, "0"),
    ]),
  ),
  menu: [],
  bookings: [],
  staff: [],
  reviews: [],
  rooms: [],
  jobs: [],
  payments: [],
});
export default {
  async fetch(req, env, ctx) {
    try {
      let url = new URL(req.url),
        path = url.pathname;
      if (!["/api", "/auth", "/alerts"].includes(path)) {
        let asset = assets[path === "/" ? "/index.html" : path];
        if (!Array.isArray(asset))
          return new Response("Not found", { status: 404 });
        return new Response(
          Uint8Array.from(atob(asset[1]), (c) => c.charCodeAt(0)),
          {
            headers: {
              "Content-Type": asset[0],
              "Referrer-Policy": "no-referrer",
              "X-Content-Type-Options": "nosniff",
              "Content-Security-Policy":
                "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; base-uri 'none'; frame-ancestors 'none'",
              "Cache-Control": path.startsWith("/assets/")
                ? "public,max-age=31536000,immutable"
                : "no-cache",
            },
          },
        );
      }
      let db = connect(env.DATABASE_URL),
        sql = db.query,
        first = async (...a) => (await sql(...a)).rows[0],
        run = async (...a) => await sql(...a),
        json = (x, cookie) =>
          Response.json(x, {
            headers: {
              "Cache-Control": "no-store",
              ...(cookie
                ? {
                    "Set-Cookie":
                      "__Host-aurelia=" +
                      cookie +
                      "; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=28800",
                  }
                : {}),
            },
          });
      let d = null,
        now = Date.now();
      if (req.method === "POST") {
        if (
          req.headers.get("origin") !== url.origin ||
          req.headers.get("content-type") !== "application/json"
        )
          deny();
        let raw = await req.text();
        if (raw.length > 1800000) deny("Record limit reached", 413);
        d = JSON.parse(raw);
        if (!d || typeof d !== "object") deny();
      } else if (req.method !== "GET") deny();
      const id = await digest(
        req.headers
          .get("cookie")
          ?.match(/(?:^|; )__Host-aurelia=([^;]+)/)?.[1] || "",
      );
      const key = url.searchParams.get("key"),
        device = url.searchParams.get("device");
      let account = key
        ? null
        : await first(
            "SELECT a.username,a.role,a.name,a.enabled,a.secret FROM aurelia.accounts a JOIN aurelia.sessions s ON a.username=s.username WHERE s.id=$1 AND s.expires_ms>$2 AND a.enabled=1",
            id,
            now,
          );
      let user = account
        ? { username: account.username, name: account.name, role: account.role }
        : null;
      if (d && (!user || path === "/auth")) {
        let bucket = Math.floor(now / 60000);
        let k =
          bucket +
          ":" +
          (req.headers.get("cf-connecting-ip") || "local") +
          path;
        let r = await first(
          "INSERT INTO aurelia.throttle AS t VALUES($1,1) ON CONFLICT(id) DO UPDATE SET counter=t.counter+1 RETURNING counter",
          k,
        );
        if (r.counter > (path === "/auth" ? 20 : 120))
          deny("Please retry in one minute", 429);
        if (r.counter === 1)
          ctx.waitUntil(
            run("DELETE FROM aurelia.throttle WHERE id<$1", String(bucket - 5)),
          );
      }
      if (path === "/auth") {
        let setup = !(await first("SELECT 1 FROM aurelia.accounts LIMIT 1"));
        if (!d) return json({ user, setup, activation: setup });
        let { action, password, name, role } = d,
          username = String(d.username || "")
            .trim()
            .toLowerCase();
        if (action === "logout") {
          await run("DELETE FROM aurelia.sessions WHERE id=$1", id);
          return json({}, "deleted");
        }
        if (action === "setup" || action === "create") {
          if (action === "setup") {
            if (
              !setup ||
              (await digest(String(d.code || "").trim())) !== activation
            )
              deny("Invalid activation code");
            role = "Owner";
          } else if (
            user?.role !== "Owner" ||
            !["Manager", "Waiter", "Chef", "Housekeeping", "Cashier"].includes(
              role,
            )
          )
            deny();
          if (
            !/^[a-z0-9._-]{3,36}$/.test(username) ||
            typeof name !== "string" ||
            !name.trim() ||
            name.length > 60
          )
            deny("Invalid name or username", 400);
          let result = await run(
            "INSERT INTO aurelia.accounts(username,name,role,secret) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING",
            username,
            name.trim(),
            role,
            await hash(password),
          );
          if (!result.rowCount) deny("Account already exists", 409);
          if (action === "create") return json({ ok: true });
        }
        if (["login", "setup"].includes(action)) {
          let a = await first(
            "SELECT secret,enabled FROM aurelia.accounts WHERE username=$1",
            username,
          );
          await verify(password, a);
          let session = crypto.randomUUID() + crypto.randomUUID();
          await db.batch([
            sql(
              "DELETE FROM aurelia.sessions WHERE expires_ms<$1 OR id=$2",
              now,
              id,
            ),
            sql(
              "INSERT INTO aurelia.sessions VALUES($1,$2,$3)",
              await digest(session),
              username,
              now + 28800000,
            ),
          ]);
          return json({ ok: true }, session);
        }
        if (!user) deny();
        if (action === "change") {
          await verify(d.current, account);
          username = user.username;
        } else if (
          user.role !== "Owner" ||
          !(await first(
            "SELECT username FROM aurelia.accounts WHERE username=$1 AND role!='Owner'",
            username,
          ))
        )
          deny();
        if (!["change", "reset", "toggle"].includes(action)) deny();
        await db.batch([
          action === "toggle"
            ? sql(
                "UPDATE aurelia.accounts SET enabled=1-enabled WHERE username=$1",
                username,
              )
            : sql(
                "UPDATE aurelia.accounts SET secret=$1 WHERE username=$2",
                await hash(password),
                username,
              ),
          sql("DELETE FROM aurelia.sessions WHERE username=$1", username),
        ]);
        return json({ ok: true });
      }
      if (!key && !user) deny("Login required", 401);
      if (path === "/alerts") {
        if (!user) deny();
        return json(await subscribe(sql, id, d));
      }
      let row = await first("SELECT data FROM aurelia.hotel WHERE id=1");
      if (!row) {
        if (!user) deny();
        await run(
          "INSERT INTO aurelia.hotel VALUES(1,$1::jsonb) ON CONFLICT DO NOTHING",
          JSON.stringify(initial()),
        );
        row = await first("SELECT data FROM aurelia.hotel WHERE id=1");
      }
      let s = row.data,
        place = key ? s.keys[key] : null;
      if (key && (typeof place !== "string" || !device || device.length > 100))
        deny();
      if (d) {
        let prev = s.rev,
          old = structuredClone(s);
        if (key) guest(s, place, device, d);
        else update(s, user, d);
        s.rev++;
        let saved = await run(
          "UPDATE aurelia.hotel SET data=$1::jsonb WHERE id=1 AND (data->>'rev')::bigint=$2",
          JSON.stringify(s),
          prev,
        );
        if (!saved.rowCount) deny("Updated elsewhere. Retry.", 409);
        ctx.waitUntil(notify(sql, old, s, url.origin));
      }
      let accounts =
        user?.role === "Owner"
          ? (
              await sql(
                "SELECT username,name,role,enabled FROM aurelia.accounts ORDER BY username",
              )
            ).rows
          : undefined;
      return json(view(s, user, place, device, url.origin, accounts));
    } catch (e) {
      return Response.json(
        {
          error:
            e.status && !e.name?.includes("Neon")
              ? e.message
              : "Could not process request",
        },
        { status: e.status || 503 },
      );
    }
  },
};
