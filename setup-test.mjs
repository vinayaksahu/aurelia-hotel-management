import assert from "node:assert/strict";
process.env.EMPTY_HOTEL = "1";
process.env.DB_FILE = ":memory:";
process.env.PORT = "4198";
await import("./server.mjs");
const base = "http://localhost:4198";
let cookie = "";
async function auth(action, body = {}) {
  let response = await fetch(base + "/auth", {
    method: "POST",
    headers: { cookie, "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...body }),
  });
  if (response.headers.has("set-cookie"))
    cookie = response.headers.get("set-cookie").split(";")[0];
  return response.status;
}
let owner = {
  name: "Test",
  username: "owner",
  password: "temporary-test-owner",
};
let staff = {
  name: "Test staff",
  role: "Manager",
  username: "manager",
  password: "temporary-test-manager",
};
try {
  assert.equal(await auth("setup", owner), 200);
  assert.equal(await auth("setup", owner), 403);
  assert.equal(await auth("create", staff), 200);
  assert.equal(
    await auth("reset", {
      username: "manager",
      password: "changed-test-password",
    }),
    200,
  );
  assert.equal(await auth("logout"), 200);
  assert.equal(await auth("login", staff), 401);
  assert.equal(
    await auth("login", { ...staff, password: "changed-test-password" }),
    200,
  );
  assert.equal(
    await auth("change", {
      current: "changed-test-password",
      password: "new-password-test",
    }),
    200,
  );
  assert.equal(
    (await fetch(base + "/api", { headers: { cookie } })).status,
    401,
  );
  console.log(
    "Setup, login creation, password reset and session revocation passed",
  );
  process.exit(0);
} catch (e) {
  console.error(e);
  process.exit(1);
}
