import { PGlite } from "@electric-sql/pglite";
import { build } from "esbuild";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { predict } from "./orders.mjs";
import { statements } from "./postgres/migrate.mjs";
let pg = new PGlite();
for (let i = 0; i < 2; i++)
  await pg.transaction(async (t) => {
    for (let q of statements) await t.exec(q);
  });
globalThis.testConnect = () => {
  const query = (text, ...params) => ({
    text,
    params,
    then(done, fail) {
      pg.query(text, params).then(
        (r) => done({ ...r, rowCount: r.affectedRows }),
        fail,
      );
    },
  });
  return {
    query,
    batch: (qs) =>
      pg.transaction(async (t) => {
        for (let q of qs) await t.query(q.text, q.params);
      }),
  };
};
let { outputFiles } = await build({
  entryPoints: ["worker.mjs"],
  bundle: true,
  write: false,
  format: "esm",
  plugins: [
    {
      name: "test",
      setup(b) {
        b.onResolve(
          { filter: /assets\.json$|postgres\/database\.mjs$/ },
          (args) => ({ path: args.path, namespace: "test" }),
        );
        b.onLoad({ filter: /.*/, namespace: "test" }, (args) => ({
          contents: args.path.endsWith(".json")
            ? "export default {}"
            : "export const connect=globalThis.testConnect",
        }));
      },
    },
  ],
});
const worker = (
  await import(
    "data:text/javascript;base64," +
      Buffer.from(outputFiles[0].contents).toString("base64")
  )
).default;
let cookie = "",
  origin = "https://example.test",
  queue = [];
async function send(path, body, status = 200) {
  let r = await worker.fetch(
    new Request(origin + path, {
      headers: { cookie, origin, "Content-Type": "application/json" },
      method: body ? "POST" : "GET",
      body: JSON.stringify(body),
    }),
    {},
    {
      waitUntil(p) {
        queue.push(p);
      },
    },
  );
  await Promise.all(queue);
  queue = [];
  if (r.headers.get("set-cookie"))
    cookie = r.headers.get("set-cookie").split(";")[0];
  let v = await r.json();
  assert.equal(r.status, status, JSON.stringify(v.error));
  return v;
}
let menu = [
  { name: "Paneer Tikka", id: 1, price: 100, active: true },
  { name: "Butter Naan", id: 2, price: 45, active: true },
];
assert.deepEqual(predict("2 paneer tikka and three butter naan", menu), {
  1: 2,
  2: 3,
});
assert((await send("/auth")).setup);
let data = {
  action: "setup",
  username: "owner",
  password: crypto.randomUUID(),
  name: "Test Owner",
};
await send("/auth", data, 403);
await send("/auth", {
  ...data,
  code: readFileSync("../Live activation.txt", "utf8").trim(),
});
let s = await send("/api");
assert(s.user.role === "Owner");
s.menu = menu;
await send("/api", s);
await send("/api", s, 409);
let url = "/api?key=" + Object.keys(s.keys)[0] + "&device=demo";
let result = await send(url, { cart: { 1: 2 }, type: "Dining", total: 200 });
assert(!result.staff && result.jobs[0].total === 200);
const password = crypto.randomUUID(),
  id = result.jobs[0].id;
for (let role of ["Waiter", "Chef", "Cashier"])
  await send("/auth", {
    action: "create",
    name: role,
    username: role,
    password,
    role,
  });
await send("/auth", { action: "logout" });
await send("/api", undefined, 401);
for (let [step, username] of [
  "Waiter",
  "Chef",
  "Chef",
  "Waiter",
  "Cashier",
].entries()) {
  await send("/auth", { action: "login", username, password });
  if (step === 0) await send("/api", { id, step }, 403);
  await send("/api", { id, step, verified: true, mode: "Cash" });
}
assert((await send(url)).jobs[0].paid);
await send("/auth", { ...data, action: "login" });
assert.equal((await send("/api")).payments[0].total, 200);
await send("/auth", { action: "toggle", username: "cashier" });
await send("/auth", { action: "login", username: "cashier", password }, 401);
await pg.close();
console.log(
  "Postgres migration, setup, stale writes, guest order, staff workflow, payment and permissions passed",
);
