import { chromium } from "playwright";
import assert from "node:assert/strict";
process.env.DB_FILE = ":memory:";
process.env.PORT = "4199";
await import("./server.mjs");
let browser = await chromium.launch({ channel: "msedge" });
try {
  let page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
  page.setDefaultTimeout(9000);
  page.on("pageerror", console.error);
  await page.goto("http://localhost:4199");
  const base = "http://localhost:4199";
  async function login(p, role) {
    p.setDefaultTimeout(10000);
    await p.goto(base);
    await p.fill("[name=username]", role.toLowerCase());
    await p.fill("[name=password]", "TestOnly-" + role + "-900");
    await p.getByRole("button", { name: "Sign in" }).click();
    await p.getByText(role + " dashboard", { exact: true }).waitFor();
  }
  let api = (p) => p.request.get(base + "/api").then((r) => r.json());
  let post = (p, path, data) => p.request.post(base + path, { data });
  assert.equal((await page.request.get(base + "/api")).status(), 401);
  assert.equal(
    (
      await post(page, "/auth", {
        action: "login",
        username: "owner",
        password: "incorrect",
      })
    ).status(),
    401,
  );
  await page.locator("form").waitFor();
  await page.screenshot({ path: "login.png" });
  await login(page, "Owner");
  await page.screenshot({ path: "desktop.png" });
  let click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await click("New booking");
  await page.locator("[name=name]").fill("Test Guest");
  await page.locator("[name=room]").selectOption({ label: "404" });
  await click("Save");
  await click("Review");
  await click("Check in");
  await click("Check out");
  await click("Record payment & check out");
  await click("QR codes");
  let guest = await browser.newPage({ viewport: { width: 375, height: 800 } });
  await guest.goto(
    new URL(await page.locator("a[target]").getAttribute("href"), page.url())
      .href,
  );
  await guest.getByText("+", { exact: true }).first().click();
  await guest.getByText(/Place order/).click()
await guest.getByText(/Cancel request/).click()
await guest.getByText(/Place order/).click()
  await guest.getByText(/New order/).first().waitFor();
  let [manager, waiter, chef, hk] = await Promise.all(
    ["Manager", "Waiter", "Chef", "Housekeeping"].map(async (role) => {
      let p = await browser.newPage({ viewport: { width: 390, height: 760 } });
      await login(p, role);
      let x = await api(p);
      assert(!x.accounts);
      if (role !== "Manager")
        assert(!x.payments && !x.staff && !x.bookings && !x.keys);
      else assert("salary" in x.staff[0]);
      assert.equal(
        (
          await post(p, "/auth", { action: "toggle", username: "waiter" })
        ).status(),
        403,
      );
      return p;
    }),
  );
  let record = await api(manager);
  assert.equal(
    (
      await post(manager, "/api", { ...record, hotel: "Unauthorized" })
    ).status(),
    403,
  );
  assert.equal((await post(manager, "/api", record)).status(), 200);
  let order = (await api(waiter)).jobs[0];
  assert.equal((await post(chef, "/api", order)).status(), 403);
  assert.equal((await post(hk, "/api", order)).status(), 403);
  waiter.on("dialog", (d) => d.accept());
  await waiter.getByText("Confirm order").first().click();
  await guest.getByText(/Waiter confirmed/).first().waitFor();
  await chef.getByText("Start cooking").first().click();
  await guest.getByText(/Preparing/).first().waitFor();
  await chef.getByText("Mark ready").first().click();
  await waiter.getByText("Mark delivered").first().click();
  await guest.getByText(/Delivered/).first().waitFor();
  let cashier = await browser.newPage();
  await login(cashier, "Cashier");
  assert(!(await api(cashier)).staff);
  await cashier.getByText("Record payment").first().click();
  await guest.getByText(/Paid/).first().waitFor();
  console.log("Cashier settlement passed");
  await hk.getByText("Mark room ready").first().click();
  await hk.getByText("On the way", { exact: true }).first().waitFor();
  assert.equal(
    (
      await post(page, "/auth", { action: "toggle", username: "waiter" })
    ).status(),
    200,
  );
  assert.equal((await waiter.request.get(base + "/api")).status(), 401);
  await manager.getByRole("button", { name: "Sign out" }).click();
  await manager.getByRole("button", { name: "Sign in" }).waitFor();
  console.log("Five roles, permissions, logout and revocation passed");
  console.log("Staff and order sync passed");
  let download=guest.waitForEvent('download')
  await guest.getByText('Download PDF',{exact:true}).click()
  assert((await download).suggestedFilename().endsWith('.pdf'))
  console.log('PDF downloaded')
  await page.reload();
  await page.getByText("Recent bookings").waitFor();
  for (let width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    console.log(width, await page.evaluate(() => document.body.scrollWidth));
    if (width === 390) await page.screenshot({ path: "mobile.png" });
  }
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser.close();
  process.exit();
}

