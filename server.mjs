import { update, guest, view } from "./shared.mjs";
import { access, deny } from "./access.mjs";
import http from "node:http";
import { readFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
const port = Number(process.env.PORT) || 4174;
const ip =
  Object.values(networkInterfaces())
    .flat()
    .find(
      (a) =>
        a.family === "IPv4" &&
        !a.internal &&
        /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address),
    )?.address || "localhost";
const day = (n = 0) => {
  let t = new Date();
  t.setDate(t.getDate() + n);
  return t.toLocaleDateString("sv-SE");
};
function seed() {
  let rooms = Array.from({ length: 32 }, (_, i) => ({
    name: String(101 + 100 * Math.floor(i / 8) + (i % 8)),
    type: ["Deluxe", "Premium", "Suite"][i % 3],
    rate: [3500, 5200, 7800][i % 3],
    clean: i > 28 ? "Cleaning" : "Ready",
  }));
  let names = [
    "Aarav Sharma",
    "Priya Mehta",
    "Kabir Singh",
    "Ananya Iyer",
    "Rohan Kapoor",
    "Diya Sen",
    "Karan Patel",
    "Sara Ali",
    "Vivaan Rao",
    "Tara Jain",
    "Akash Roy",
    "Maya Gupta",
  ];
  let bookings = rooms.slice(0, 26).map((r, i) => ({
    name: names[i % 12],
    room: r.name,
    rate: r.rate,
    start: day(i < 4 ? 0 : -2),
    end: day(i < 10 ? 3 : i < 16 ? 0 : 2),
    status: i < 4 ? "Confirmed" : "Checked in",
    id: 1206 - i,
  }));
  let places = [
    ...rooms.map((r) => "Room " + r.name),
    ...Array.from(
      { length: 12 },
      (_, i) => "Table " + String(i + 1).padStart(2, "0"),
    ),
  ];
  return {
    hotel: "Royal Palace",
    manager: "Arjun Mehta",
    rooms,
    bookings,
    keys: Object.fromEntries(places.map((p) => [randomUUID(), p])),
    menu: [
      "Paneer Tikka",
      "Butter Naan",
      "Dal Makhani",
      "Veg Biryani",
      "Masala Dosa",
      "Masala Chai",
      "Mango Lassi",
      "Gulab Jamun",
    ].map((name, i) => ({
      name,
      price: [320, 45, 280, 250, 150, 80, 140, 120][i],
      category: [
        "Starters",
        "Breads",
        "Mains",
        "Mains",
        "Breakfast",
        "Drinks",
        "Drinks",
        "Desserts",
      ][i],
      active: true,
      id: i + 1,
    })),
    jobs: ["Table 07", "Room 204", "Table 02", "Room 102"].map((place, i) => ({
      place,
      id: 1042 - i,
      time: Date.now() - i * 240000,
      type: i % 2 ? "Housekeeping" : "Dining",
      items:
        i % 2
          ? "Fresh towels × 2, Water × 1"
          : "Paneer Tikka × 1, Butter Naan × 2",
      total: i % 2 ? 0 : 410,
      step: i % 3,
    })),
    payments: [28600, 42300, 33500, 51800, 39800, 61200, 48650].map(
      (total, i) => ({
        day: day(i - 6),
        total,
        label: "Sample sales",
        mode: "Cash",
      }),
    ),
    staff: ["Raj Malhotra", "Neha Verma", "Ravi Kumar", "Pooja Shah"].map(
      (name, i) => ({
        name,
        role: ["Waiter", "Housekeeping", "Chef", "Reception"][i],
        salary: 18000 + i * 3000,
        days: [day()],
      }),
    ),
    reviews: [
      {
        place: "Room 204",
        stars: 5,
        note: "Wonderful service and a beautiful view.",
      },
    ],
  };
}
let db = new DatabaseSync(process.env.DB_FILE || "demo.db");
db.exec("CREATE TABLE IF NOT EXISTS hotel(id INTEGER PRIMARY KEY,data TEXT)");
let state =
  JSON.parse(
    db.prepare("SELECT data FROM hotel WHERE id=1").get()?.data || "null",
  ) || initial();
function initial() {
  const s = seed();
  if (process.env.EMPTY_HOTEL === "1") {
    for (let k of [
      "payments",
      "jobs",
      "reviews",
      "bookings",
      "staff",
      "rooms",
      "menu",
    ])
      s[k] = [];
    s.keys = Object.fromEntries(
      Object.entries(s.keys).filter(([, name]) => name.startsWith("Table")),
    );
  }
  return s;
}
const auth = access(
  db,
  port,
  process.env.EMPTY_HOTEL !== "1" &&
    ["demo.db", ":memory:"].includes(process.env.DB_FILE || "demo.db"),
);
for (const member of state.staff) delete member.token;
function save(s) {
  s.rev = (state.rev || 0) + 1;
  db.prepare("REPLACE INTO hotel VALUES(1,?)").run(JSON.stringify(s));
  state = s;
}
save(state);
http
  .createServer(async (req, res) => {
    try {
      let url = new URL(req.url, "http://localhost"),
        q = url.searchParams;
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("X-Frame-Options", "DENY");
      res.setHeader("Referrer-Policy", "no-referrer");
      res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
      );
      if (!["/api", "/auth"].includes(url.pathname)) {
        let path = url.pathname;
        if (path !== "/sw.js" && !/^\/assets\/[\w.-]+$/.test(path))
          path = "/index.html";
        res.setHeader(
          "Content-Type",
          { js: "text/javascript", css: "text/css", woff2: "font/woff2" }[
            path.split(".").pop()
          ] || "text/html",
        );
        return res.end(readFileSync(new URL("./dist/client" + path, import.meta.url)));
      }
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Content-Type", "application/json");
      let key = q.get("key"),
        device = q.get("device"),
        place = state.keys[key];
      let local =
        ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(
          req.socket.remoteAddress,
        ) &&
        ["localhost", "127.0.0.1"].includes(req.headers.host.split(":")[0]);
      if (!["GET", "POST"].includes(req.method)) deny();
      if (
        req.headers.origin &&
        req.headers.origin !== "http://" + req.headers.host
      )
        deny();
      let data = null;
      if (req.method === "POST") {
        if (req.headers["content-type"] !== "application/json")
          throw Error("Invalid request");
        let raw = "";
        req.setEncoding("utf8");
        for await (let chunk of req) {
          raw += chunk;
          if (raw.length > 2000000) throw Error("Request too large");
        }
        data = JSON.parse(raw);
        if (!data || typeof data !== "object") deny();
      }
      const { user, handle } = auth.identify(req, res, local);
      if (url.pathname === "/auth") return await handle(data);
      if (key ? typeof place !== "string" || !device : !user)
        deny("Sign in required", key ? 403 : 401);
      if (data) {
        let next = structuredClone(state);
        if (key) guest(next, place, device, data);
        else update(next, user, data);
        save(next);
      }
      res.end(
        JSON.stringify(
          view(
            state,
            user,
            place,
            device,
            "http://" + ip + ":" + port,
            user?.role === "Owner" ? auth.list() : undefined,
          ),
        ),
      );
    } catch (e) {
      res.statusCode = e.status || 400;
      res.end(
        JSON.stringify({ error: e.status ? e.message : "Invalid request" }),
      );
    }
  })
  .listen(port, "0.0.0.0", () =>
    console.log("Hotel running at http://localhost:" + port),
  );
