import {
  Assistant,
  food,
  Cashier,
  Countdown,
  Ticket,
  Combined,
} from "./Extras";
import { Metrics, Payroll, Board } from "./Manage";
import { Login, Accounts, Work, Profile, authCall } from "./Portals";
import React, { useState as use, useEffect } from "react";
import { createRoot } from "react-dom/client";
import * as I from "lucide-react";
import QR from "qrcode";
import "@fontsource-variable/dm-sans";
import "@fontsource/lora/500.css";
import "./style.css";
import Landscape from "./Landscape";
const nav = {
  Overview: I.LayoutDashboard,
  Bookings: I.CalendarDays,
  Rooms: I.BedDouble,
  Orders: I.ConciergeBell,
  Housekeeping: I.Brush,
  "Menu manager": I.Utensils,
  "QR codes": I.QrCode,
  Billing: I.ReceiptText,
  Staff: I.Users,
  Activity: I.History,
  Feedback: I.MessageSquareText,
  Settings: I.Settings,
  Accounts: I.ShieldCheck,
};
const day = (n = 0) => {
  let t = new Date();
  t.setDate(t.getDate() + n);
  return t.toLocaleDateString("sv-SE");
};
const date = (s, full = false) =>
  new Date(s + "T12:00").toLocaleDateString(
    "en-GB",
    full
      ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
      : { day: "numeric", month: "short" },
  );
const money = (n) => "₹" + Number(n).toLocaleString("en-IN");
const sum = (a) => a.reduce((n, x) => n + x.total, 0);
const nights = (b) =>
  Math.round((Date.parse(b.end) - Date.parse(b.start)) / 86400000);
const stages = (j) =>
  j.type === "Dining"
    ? ["New order", "Waiter confirmed", "Preparing", "Ready", "Delivered"]
    : ["Requested", "On the way", "Completed"];
const key = new URLSearchParams(location.search).get("key");
let device = (localStorage.device ||= Array.from(
  crypto.getRandomValues(new Uint32Array(4)),
).join("-"));
const api =
  "/api" + (key ? "?key=" + encodeURIComponent(key) + "&device=" + device : "");
const init = (name) =>
  name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2);
function Logo() {
  return (
    <strong className="logo">
      <I.Sunrise size={32} />
      Aurelia
    </strong>
  );
}
function Root() {
  const [session, S] = use(null);
  useEffect(() => {
    if (!key)
      authCall()
        .then(S)
        .catch((e) => S({ error: e.message }));
  }, []);
  if (key) return <App />;
  if (!session) return <center>Opening Aurelia…</center>;
  if (!session.user) return <Login session={session} />;
  return <App user={session.user} />;
}
function App({ user }) {
  const owner = user?.role === "Owner";
  let [s, set] = use(),
    [page, P] = use("Overview"),
    [modal, M] = use(),
    [open, O] = use(false),
    [msg, T] = use(""),
    [query, Q] = use(""),
    [period, D] = use(7),
    [hover, H] = use(null);
  async function request(body) {
    try {
      let response = await fetch(
          api,
          body
            ? {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(body),
              }
            : {},
        ),
        x = await response.json();
      if (
        !key &&
        (response.status === 401 ||
          (x.user && x.user.username !== user.username))
      ) {
        location.reload();
        return false;
      }
      if (x.error) throw Error(x.error);
      set((old) => (old?.rev >= x.rev ? old : x));
      return true;
    } catch (e) {
      T(e.message);
      return false;
    }
  }
  useEffect(() => {
    request();
    let timer = setInterval(() => request(), 2000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let t = setTimeout(() => T(""), 3500);
    return () => clearTimeout(t);
  }, [msg]);
  useEffect(() => {
    let close = (e) => {
      if (e.key === "Escape") {
        M(null);
        O(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, []);
  let toast = msg && (
    <div role="status" className="toast">
      {msg}
    </div>
  );
  if (!s) return <center>{msg || "Opening Aurelia…"}</center>;
  if (key)
    return (
      <>
        <Guest s={s} request={request} T={T} />
        {toast}
      </>
    );
  if (user.role === "Cashier")
    return (
      <>
        <Cashier s={s} request={request} />
        {toast}
      </>
    );
  if (!["Manager", "Owner"].includes(user.role))
    return (
      <>
        <Work s={s} request={request} stages={stages} />
        {toast}
      </>
    );
  let { rooms, bookings, jobs, payments, staff, menu } = s;
  let stay = bookings.filter((b) => b.status === "Checked in"),
    arrivals = bookings.filter(
      (b) => b.start === day() && b.status === "Confirmed",
    ),
    departures = stay.filter((b) => b.end <= day()),
    clean = rooms.filter((r) => r.clean === "Cleaning").length;
  let active = jobs.filter((j) => !j.rejected && j.step < stages(j).length - 1);
  let revenue = (n) => sum(payments.filter((x) => x.day === day(n)));
  let values = Array.from({ length: period }, (_, i) =>
      revenue(i - period + 1),
    ),
    max = Math.max(4000, Math.ceil(Math.max(...values) / 20000) * 20000);
  let points = values.map((v, i) => [
    (i * 560) / (period - 1),
    154 - (v / max) * 148,
  ]);
  let path = points.reduce((str, [x, y], i) => {
    if (!i) return "M0 " + y;
    let [a, b] = points[i - 1],
      c = (x + a) / 2;
    return str + " C" + c + " " + b + " " + c + " " + y + " " + x + " " + y;
  }, "");
  let go = (p, q = "") => {
    P(p);
    Q(q);
    M(null);
    O(false);
    window.scrollTo(0, 0);
  };
  async function edit(fn) {
    let next = structuredClone(s);
    fn(next);
    if (await request(next)) {
      M(null);
      T("Changes saved");
    }
  }
  let field = (label, name, value = "", type = "text", opts = {}) => (
    <label>
      {label}
      <input
        name={name}
        type={type}
        defaultValue={value}
        required
        pattern={type === "text" ? ".*\\S.*" : undefined}
        {...opts}
      />
    </label>
  );
  let select = (label, name, options, value) => (
    <label>
      {label}
      <select name={name} defaultValue={value}>
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
  let button = (title, fn) => (
    <button className="primary" onClick={fn}>
      <I.Plus />
      {title}
    </button>
  );
  let booking = (room) =>
    rooms.length ? M({ kind: "New booking", room }) : M({ kind: "Add room" });
  let table = (headers, rows) => (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {headers.map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, k) => (
                <td key={k}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <center>No records found</center>}
    </div>
  );
  let match = (x) => x.toLowerCase().includes(query.toLowerCase());
  let bookTable = (list) =>
    table(
      [
        "Guest name",
        "Room",
        "Check-in",
        "Check-out",
        "Status",
        "Amount",
        "Action",
      ],
      list.map((b) => [
        <b>
          <i>{init(b.name)}</i>
          {b.name}
        </b>,
        b.room,
        date(b.start),
        date(b.end),
        <span
          className={
            "pill " +
            (b.status === "Confirmed"
              ? "blue"
              : b.status === "Checked in"
                ? ""
                : "gray")
          }
        >
          {b.status}
        </span>,
        money(nights(b) * b.rate),
        <button onClick={() => M({ kind: "Booking #" + b.id, b })}>
          {b.status === "Confirmed"
            ? "Review"
            : b.status === "Checked in"
              ? "Check out"
              : "Details"}{" "}
          <I.ChevronRight />
        </button>,
      ]),
    );
  let occupied = stay.length,
    available = rooms.length - occupied - clean,
    percent = Math.round((occupied * 100) / (rooms.length || 1));
  let panel = (title, link, child) => (
    <section>
      <div className="row">
        <h2>{title}</h2>
        <button className="link" onClick={() => go(link)}>
          View all <I.ArrowUpRight />
        </button>
      </div>
      {child}
    </section>
  );
  let overview = (
    <>
      <div className="hero">
        <Landscape />
        <div>
          <div className="flex">
            <I.CalendarDays />
            {date(day(), true)}
          </div>
          <h1>
            Good{" "}
            {new Date().getHours() < 12
              ? "morning"
              : new Date().getHours() < 17
                ? "afternoon"
                : "evening"}
            , {user.name.split(" ")[0]}
          </h1>
          {button("New booking", () => booking())}
        </div>
      </div>
      <div className="stats">
        {[
          [
            "Today's revenue",
            money(revenue(0)),
            I.IndianRupee,
            "Billing",
            "",
            sum(payments.filter((p) => p.day === day(-1))),
          ],
          [
            "Occupied rooms",
            occupied,
            I.BedDouble,
            "Rooms",
            "blue",
            rooms.length,
          ],
          [
            "Check-ins",
            arrivals.length,
            I.LogIn,
            "Bookings",
            "amber",
            "Arrivals",
          ],
          [
            "Check-outs",
            departures.length,
            I.LogOut,
            "Bookings",
            "purple",
            "Departures",
          ],
        ].map(([label, v, Icon, p, color, target], i) => (
          <button
            key={label}
            className="stat"
            onClick={() => go(p, i > 1 ? target : "")}
          >
            <span className="flex">
              <em className={color}>
                <Icon />
              </em>
              {label}
            </span>
            <div>
              {v}
              {i === 1 && <small> / {target}</small>}
            </div>
            <span className="caption">
              {i === 0
                ? "Yesterday " + money(target)
                : i === 1
                  ? percent + "% occupancy"
                  : i === 2
                    ? "Arriving today"
                    : "Due for departure"}
            </span>
            <I.ArrowUpRight className="arrow" />
          </button>
        ))}
      </div>
      <Metrics s={s} />
      {!owner && (
        <div className="charts">
          <section>
            <div className="row">
              <h2>Shift priorities</h2>
              <span className="pill">Live</span>
            </div>
            {[
              [
                "Dining orders",
                "Orders",
                active.filter((j) => j.type === "Dining").length,
              ],
              [
                "Service requests",
                "Housekeeping",
                active.filter((j) => j.type !== "Dining").length,
              ],
              ["Rooms to clean", "Rooms", clean],
              [
                "Unpaid dining bills",
                "Billing",
                jobs.filter((j) => !j.rejected && j.total && !j.paid).length,
              ],
            ].map(([label, target, count]) => (
              <button
                key={label}
                className="priority"
                onClick={() => go(target)}
              >
                {label}
                <b>
                  {count}
                  <I.ChevronRight />
                </b>
              </button>
            ))}
          </section>
          <section>
            <h2>On duty today</h2>
            {staff
              .filter((m) => m.days.includes(day()))
              .map((m, i) => (
                <p className="row" key={i}>
                  {m.name}
                  <small>{m.role}</small>
                </p>
              ))}
            <button className="outline" onClick={() => go("Staff")}>
              Manage attendance
            </button>
          </section>
        </div>
      )}
      {
        <div className="charts">
          <section>
            <div className="row">
              <h2>Revenue overview</h2>
              <select
                aria-label="Revenue period"
                value={period}
                onChange={(e) => {
                  D(+e.target.value);
                  H(null);
                }}
              >
                {[7, 14, 30].map((n) => (
                  <option value={n} key={n}>
                    Last {n} days
                  </option>
                ))}
              </select>
            </div>
            <div className="amount">
              {money(values.reduce((a, b) => a + b, 0))}
            </div>
            <div
              className="plot"
              onPointerLeave={() => H(null)}
              onPointerMove={(e) => {
                let r = e.currentTarget.getBoundingClientRect();
                H(
                  Math.max(
                    0,
                    Math.min(
                      period - 1,
                      Math.round(
                        ((e.clientX - r.left) / r.width) * (period - 1),
                      ),
                    ),
                  ),
                );
              }}
            >
              {[0, 1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="gridline"
                  style={{ bottom: n * 24 + "%" }}
                >
                  <span>{n ? "₹" + (max * n) / 4000 + "k" : "₹0"}</span>
                </div>
              ))}
              <svg viewBox="0 0 560 154" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                    <stop stopColor="#3ab48d" stopOpacity=".35" />
                    <stop offset="1" stopColor="#3ab48d" stopOpacity=".02" />
                  </linearGradient>
                </defs>
                <path d={path + " V154H0Z"} fill="url(#fill)" />
                <path d={path} stroke="#128364" strokeWidth="3" fill="none" />
              </svg>
              {points.map(([x, y], i) => (
                <React.Fragment key={i}>
                  {(period === 7 || i === hover) && (
                    <div
                      className="dot"
                      style={{ left: x / 5.6 + "%", top: y / 1.54 + "%" }}
                    >
                      {hover === i && <strong>{money(values[i])}</strong>}
                    </div>
                  )}
                  {(i % Math.ceil(period / 7) === 0 || i === period - 1) && (
                    <small style={{ left: x / 5.6 + "%" }}>
                      {date(day(i - period + 1))}
                    </small>
                  )}
                </React.Fragment>
              ))}
            </div>
          </section>
          <section>
            <div className="row">
              <h2>Room status</h2>
              <button onClick={() => go("Rooms")} aria-label="View rooms">
                <I.ArrowUpRight />
              </button>
            </div>
            <div
              className="ring"
              style={{
                background: `conic-gradient(#117b60 0 ${percent}%,#dcece4 ${percent}% ${100 - (clean / (rooms.length || 1)) * 100}%,#efb454 0)`,
              }}
            >
              <div>
                <strong>{rooms.length}</strong>Total rooms
              </div>
            </div>
            {["Occupied", "Available", "Cleaning"].map((n, i) => (
              <div key={n} className="row legend">
                <span>
                  <u
                    style={{ background: ["#117b60", "#dcece4", "#efb454"][i] }}
                  />
                  {n}
                </span>
                <b>{[occupied, available, clean][i]}</b>
              </div>
            ))}
          </section>
        </div>
      }
      {panel("Recent bookings", "Bookings", bookTable(bookings.slice(0, 5)))}
    </>
  );
  let content, action;
  if (page === "Bookings") {
    action = button("New booking", () => booking());
    content = bookTable(
      query === "Arrivals"
        ? arrivals
        : query === "Departures"
          ? departures
          : bookings.filter((b) =>
              match(b.name + " " + b.room + " " + b.status),
            ),
    );
  }
  if (page === "Rooms") {
    action = button("Add room", () => M({ kind: "Add room" }));
    content = (
      <div className="cards">
        {rooms.map((r) => {
          let b = stay.find((b) => b.room === r.name);
          return (
            <article key={r.name}>
              <div className="row">
                <h2>Room {r.name}</h2>
                <I.BedDouble />
              </div>
              {r.type} · {money(r.rate)} / night<p>{b?.name || r.clean}</p>
              <button
                className="outline"
                onClick={() =>
                  b
                    ? M({ kind: "Booking #" + b.id, b })
                    : r.clean === "Cleaning"
                      ? edit(
                          (n) =>
                            (n.rooms.find((x) => x.name === r.name).clean =
                              "Ready"),
                        )
                      : booking(r.name)
                }
              >
                {b
                  ? "View stay"
                  : r.clean === "Cleaning"
                    ? "Mark ready"
                    : "Book room"}
              </button>
            </article>
          );
        })}
      </div>
    );
  }
  let jobTable = (list) =>
    table(
      ["Location", "Request", "Received", "Status", "Action"],
      list.map((j) => [
        j.place,
        j.items,
        new Date(j.time).toLocaleTimeString(),
        <div>
          <span className="pill">
            {j.rejected ? "Rejected" : stages(j)[j.step]}
          </span>
          {j.by && <p>{j.by}</p>}
        </div>,
        j.rejected ? (
          "Closed"
        ) : j.step < stages(j).length - 1 ? (
          <button
            className="outline"
            onClick={() =>
              (j.step !== 0 ||
                j.type !== "Dining" ||
                confirm(
                  "Have you verified guest presence at " + j.place + "?",
                )) &&
              edit((n) => n.jobs.find((x) => x.id === j.id).step++)
            }
          >
            {stages(j)[j.step + 1]} <I.ArrowRight />
          </button>
        ) : !j.rejected && j.total && !j.paid ? (
          <button onClick={() => M({ kind: "Settle bill", j })}>
            Settle bill
          </button>
        ) : j.paid ? (
          "Paid"
        ) : (
          "Done"
        ),
      ]),
    );
  if (["Orders", "Housekeeping", "Notifications"].includes(page))
    content = (
      <>
        {jobTable(
          page === "Notifications"
            ? active
            : jobs.filter(
                (j) => j.type === (page === "Orders" ? "Dining" : page),
              ),
        )}
        {page === "Housekeeping" &&
          rooms
            .filter((r) => r.clean === "Cleaning")
            .map((r) => (
              <p className="row" key={r.name}>
                Room {r.name} · Cleaning required
                <button
                  className="outline"
                  onClick={() =>
                    edit(
                      (n) =>
                        (n.rooms.find((x) => x.name === r.name).clean =
                          "Ready"),
                    )
                  }
                >
                  Mark ready
                </button>
              </p>
            ))}
      </>
    );
  if (page === "Menu manager") {
    action = button("Add item", () => M({ kind: "Menu item" }));
    content = table(
      ["Item", "Category", "Price", "Availability", "Action"],
      menu.map((m) => [
        m.name,
        m.category,
        money(m.price),
        <button
          onClick={() =>
            edit((n) => (n.menu.find((x) => x.id === m.id).active = !m.active))
          }
        >
          {m.active ? "Available" : "Hidden"} <I.RefreshCw />
        </button>,
        <button onClick={() => M({ kind: "Menu item", m })}>
          Edit <I.Pencil />
        </button>,
      ]),
    );
  }
  if (page === "QR codes") content = <Codes s={s} />;
  if (page === "Billing")
    content = (
      <>
        <h2>Unpaid dining orders</h2>
        {jobTable(jobs.filter((j) => !j.rejected && j.total && !j.paid))}
        <h2>Payments · {money(sum(payments))}</h2>
        {table(
          ["Date", "Description", "Method", "Amount", "Receipt"],
          payments
            .slice()
            .reverse()
            .map((p) => [
              p.day,
              p.label,
              p.mode,
              money(p.total),
              <button onClick={() => M({ kind: "Receipt", p })}>
                <I.Printer /> Print
              </button>,
            ]),
        )}
      </>
    );
  if (page === "Staff") {
    action = owner && button("Add staff", () => M({ kind: "Add staff" }));
    content = <Payroll staff={staff} edit={edit} />;
  }
  if (page === "Activity")
    content = table(
      ["When", "Employee", "Role", "Location", "Action", "ID"],
      (s.activity || []).map((x) => [
        new Date(x.time).toLocaleString(),
        x.by + " · " + x.username,
        x.role,
        x.place,
        x.label,
        x.id || "—",
      ]),
    );
  if (page === "Feedback")
    content = table(
      ["Location", "Rating", "Guest feedback"],
      s.reviews.map((r) => [r.place, "★".repeat(r.stars), r.note]),
    );
  if (page === "Accounts" && owner) content = <Accounts s={s} T={T} />;
  if (page === "Profile") content = <Profile user={user} />;
  if (page === "Settings" && owner)
    content = (
      <form
        onSubmit={(e) => {
          e.preventDefault();
          let data = Object.fromEntries(new FormData(e.target));
          edit((n) => Object.assign(n, data));
        }}
      >
        {field("Hotel name", "hotel", s.hotel)}
        {field("Manager", "manager", s.manager)}
        <button className="primary">Save settings</button>
      </form>
    );
  let { kind, b, j, m, p } = modal || {};
  let modes = select("Payment method", "mode", ["Cash", "UPI", "Card"]);
  function submit(e) {
    e.preventDefault();
    let data = Object.fromEntries(new FormData(e.target));
    for (let k in data) data[k] = data[k].trim();
    let { room, start, end, name, mode } = data;
    if (kind === "New booking") {
      if (start >= end) return T("Check-out must be after check-in");
      if (
        bookings.some(
          (x) =>
            x.room === room &&
            ["Confirmed", "Checked in"].includes(x.status) &&
            x.start < end &&
            x.end > start,
        )
      )
        return T("This room is already booked for those dates");
      return edit((n) =>
        n.bookings.unshift({
          ...data,
          id: (bookings[0]?.id || 1200) + 1,
          rate: rooms.find((r) => r.name === room).rate,
          status: "Confirmed",
        }),
      );
    }
    if (kind === "Add room") {
      if (rooms.some((r) => r.name === name)) return T("Room already exists");
      return edit((n) => {
        n.rooms.push({ ...data, rate: +data.rate, clean: "Ready" });
      });
    }
    if (kind === "Add staff")
      return edit((n) =>
        n.staff.push({
          ...data,

          salary: +data.salary,
          days: [],
        }),
      );
    if (kind === "Menu item")
      return edit((n) => {
        let item = { ...data, price: +data.price };
        if (m)
          Object.assign(
            n.menu.find((x) => x.id === m.id),
            item,
          );
        else n.menu.push({ ...item, active: true, id: Date.now() });
      });
    if (j || b)
      edit((n) => {
        if (j) n.jobs.find((x) => x.id === j.id).paid = true;
        else {
          n.bookings.find((x) => x.id === b.id).status = "Checked out";
          n.rooms.find((x) => x.name === b.room).clean = "Cleaning";
        }
        n.payments.push({
          day: day(),
          mode,
          label: j
            ? j.place + " #" + j.id + " · " + j.items
            : b.name + " · Room " + b.room + " · " + nights(b) + " nights",
          total: j ? j.total : nights(b) * b.rate,
        });
      });
  }
  let change = (status) => {
    if (
      status === "Checked in" &&
      (stay.some((x) => x.room === b.room) ||
        rooms.find((r) => r.name === b.room).clean !== "Ready" ||
        b.start > day() ||
        b.end <= day())
    )
      return T("Check the stay dates and room readiness");
    edit((n) => (n.bookings.find((x) => x.id === b.id).status = status));
  };
  return (
    <>
      <aside className={open ? "open" : ""}>
        <Logo />
        <nav>
          {Object.entries(nav)
            .filter(([k]) => owner || !["Settings", "Accounts"].includes(k))
            .map(([name, Icon], i) => (
              <React.Fragment key={name}>
                {[0, 3, 7].includes(i) && (
                  <small>
                    {i === 0
                      ? "Front desk"
                      : i === 3
                        ? "Operations"
                        : "Management"}
                  </small>
                )}
                <button
                  className={page === name ? "selected" : ""}
                  onClick={() => go(name)}
                >
                  <Icon />
                  {name}
                  {[3, 4].includes(i) && (
                    <sup>
                      {
                        active.filter(
                          (j) =>
                            j.type === (i === 3 ? "Dining" : "Housekeeping"),
                        ).length
                      }
                    </sup>
                  )}
                </button>
              </React.Fragment>
            ))}
        </nav>
        <button className="user" onClick={() => go("Profile")}>
          <i>{init(user.name)}</i>
          <div>
            {user.name}
            <small>{user.role}</small>
          </div>
          <I.ChevronsUpDown />
        </button>
      </aside>
      {open && <div className="back" onClick={() => O(false)} />}
      <main>
        <header className="row">
          <div className="flex">
            <button
              className="mobile"
              onClick={() => O(true)}
              aria-label="Navigation"
            >
              <I.Menu />
            </button>
            <b>{page === "Overview" ? user.role + " dashboard" : page}</b>
          </div>
          <div className="flex">
            <button onClick={() => go("Profile")}>
              <I.Building2 />
              {s.hotel}
              <I.ChevronDown />
            </button>
            <button
              aria-label="Notifications"
              className="bell"
              onClick={() => go("Notifications")}
            >
              <I.Bell />
              {active.length > 0 && <u />}
            </button>
            <button onClick={() => go("Profile")}>
              <i>{init(user.name)}</i>
            </button>
            <button
              title="Sign out"
              aria-label="Sign out"
              onClick={() =>
                authCall({ action: "logout" }).then(() => location.reload())
              }
            >
              <I.LogOut />
            </button>
          </div>
        </header>
        <div className="body">
          {page === "Overview" ? (
            overview
          ) : (
            <section>
              <div className="row">
                <h2>{page}</h2>
                {action}
              </div>
              {page === "Bookings" && (
                <input
                  placeholder="Search by guest, room or status"
                  value={query}
                  onChange={(e) => Q(e.target.value)}
                />
              )}
              {content}
            </section>
          )}
        </div>
      </main>
      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) M(null);
          }}
        >
          <section role="dialog">
            <div className="row">
              <h2>{kind}</h2>
              <button aria-label="Close" onClick={() => M(null)}>
                <I.X />
              </button>
            </div>
            <form onSubmit={submit}>
              {kind === "New booking" && (
                <>
                  {field("Guest name", "name")}
                  {field("Phone", "phone", "", "tel", { required: false })}
                  {select(
                    "Room",
                    "room",
                    rooms.map((r) => r.name),
                    modal.room,
                  )}
                  {field("Check-in", "start", day(), "date", { min: day() })}
                  {field("Check-out", "end", day(1), "date", { min: day(1) })}
                </>
              )}
              {kind === "Add room" && (
                <>
                  {field("Room number", "name")}
                  {field("Room type", "type")}
                  {field("Nightly rate (₹)", "rate", "", "number", { min: 1 })}
                </>
              )}
              {kind === "Menu item" && (
                <>
                  {field("Dish name", "name", m?.name)}
                  {field("Category", "category", m?.category)}
                  {field("Price (₹)", "price", m?.price, "number", { min: 1 })}
                </>
              )}
              {kind === "Add staff" && (
                <>
                  {field("Name", "name")}
                  {field("Role", "role")}
                  {field("Monthly salary (₹)", "salary", "", "number", {
                    min: 0,
                  })}
                </>
              )}
              {b && (
                <>
                  <h2>
                    {b.name} · Room {b.room}
                  </h2>
                  {b.phone} {b.start} → {b.end}
                  <strong>
                    {nights(b)} nights × {money(b.rate)} ={" "}
                    {money(nights(b) * b.rate)}
                  </strong>
                  {b.status === "Confirmed" ? (
                    <>
                      <button
                        type="button"
                        className="primary"
                        onClick={() => change("Checked in")}
                      >
                        Check in
                      </button>
                      <button type="button" onClick={() => change("Cancelled")}>
                        Cancel booking
                      </button>
                    </>
                  ) : b.status === "Checked in" ? (
                    <>
                      Dining is billed separately.{modes}
                      <button className="primary">
                        Record payment & check out
                      </button>
                    </>
                  ) : (
                    b.status
                  )}
                </>
              )}
              {j && (
                <>
                  {j.place} · {j.items}
                  <strong>{money(j.total)}</strong>
                  {modes}
                </>
              )}
              {p && (
                <>
                  <h2>{s.hotel}</h2>
                  {p.day} · {p.label}
                  <strong>
                    Paid via {p.mode} · {money(p.total)}
                  </strong>
                  <button
                    type="button"
                    className="primary"
                    onClick={() => print()}
                  >
                    Print receipt
                  </button>
                </>
              )}
              {!b && !p && (
                <button className="primary">
                  {j ? "Record payment" : "Save"}
                </button>
              )}
            </form>
          </section>
        </div>
      )}
      {toast}
    </>
  );
}
function Codes({ s }) {
  const links = s.keys;
  let [id, set] = use(Object.keys(s.keys)[0]),
    [src, S] = use("");
  let url = s.base + "/?key=" + id;
  useEffect(() => {
    QR.toDataURL(url, { width: 600 }).then(S);
  }, [url]);
  return (
    <center>
      <select value={id} onChange={(e) => set(e.target.value)}>
        {Object.entries(links).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
      <h2>
        {s.hotel} · {links[id]}
      </h2>
      <img width="250" src={src} alt="Guest QR code" />
      <p>
        {s.keys[id]
          ? "Scan to order or request service"
          : "Private staff access · Do not share with guests"}
      </p>
      <a download={links[id] + ".png"} href={src}>
        Download QR
      </a>{" "}
      ·{" "}
      <a href={"/?key=" + id} target="_blank">
        {s.keys[id] ? "Open guest menu" : "Open menu"}
      </a>
      <Board hotel={s.hotel} src={src} url={url} place={links[id]} />
      <p>{url}</p>
    </center>
  );
}
function Guest({ s, request, T }) {
  let [cart, C] = use({}),
    [tab, A] = use("Dining"),
    [busy, B] = use(false);
  let [category, K] = use("All"),
    [pending, P] = use(null);
  let room = s.place.startsWith("Room"),
    service = room ? "Housekeeping" : "Service";
  let items =
    tab === "Dining"
      ? s.menu
      : (room
          ? ["Fresh towels", "Water", "Room cleaning", "Bedding"]
          : ["Call waiter", "Clean table", "Request bill"]
        ).map((name) => ({ name, id: name, price: 0 }));
  let total = items.reduce((a, m) => a + m.price * (cart[m.id] || 0), 0);
  async function send(body) {
    B(true);
    if (await request(body)) {
      C({});
      A("Status");
      T("Thank you!");
    }
    B(false);
  }
  return (
    <div className="guest">
      {pending && (
        <Countdown
          cancel={() => P(null)}
          submit={() => {
            P(null);
            send(pending);
          }}
        />
      )}
      <div className="hero">
        <Landscape />
        <div>
          <h1>{s.hotel}</h1>
          <h2>{s.place}</h2>
        </div>
      </div>
      <nav>
        {["Dining", service, "Status", "Feedback"].map((n) => (
          <button
            key={n}
            className={tab === n ? "selected" : ""}
            onClick={() => {
              C({});
              A(n);
            }}
          >
            {n}
          </button>
        ))}
      </nav>
      {tab === "Feedback" ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            P(Object.fromEntries(new FormData(e.target)));
          }}
        >
          <select name="stars">
            {[5, 4, 3, 2, 1].map((n) => (
              <option value={n} key={n}>
                {"★".repeat(n)}
              </option>
            ))}
          </select>
          <textarea name="note" placeholder="How was your experience?" />
          <button disabled={busy} className="primary">
            Send feedback
          </button>
        </form>
      ) : tab === "Status" ? (
        <>
          {!s.jobs.length && <center>No requests yet</center>}
          <Combined s={s} />
          {s.jobs.map((j) => (
            <Ticket key={j.id} s={s} j={j} />
          ))}
        </>
      ) : (
        <>
          {tab === "Dining" && (
            <>
              <Assistant
                items={items}
                C={(x) => {
                  C(x);
                  K("All");
                }}
              />
              <div className="cats">
                {["All", ...new Set(items.map((i) => i.category))].map((n) => (
                  <button
                    key={n}
                    className={n === category ? "marked" : ""}
                    onClick={() => K(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </>
          )}
          {items
            .filter(
              (m) =>
                tab !== "Dining" ||
                category === "All" ||
                m.category === category,
            )
            .map((m) => (
              <article className="row" key={m.id}>
                <div>
                  <b>
                    {m.category && food(m.name)} {m.name}
                  </b>
                  {m.category && (
                    <p>
                      {m.category} · {money(m.price)}
                    </p>
                  )}
                </div>
                <div className="flex">
                  <button
                    disabled={!cart[m.id]}
                    onClick={() => C({ ...cart, [m.id]: cart[m.id] - 1 })}
                  >
                    −
                  </button>
                  {cart[m.id] || 0}
                  <button
                    disabled={cart[m.id] >= 50}
                    onClick={() =>
                      C({ ...cart, [m.id]: (cart[m.id] || 0) + 1 })
                    }
                  >
                    +
                  </button>
                </div>
              </article>
            ))}
          <button
            className="primary"
            disabled={busy || !Object.values(cart).some(Boolean)}
            onClick={() => P({ cart, type: tab, total })}
          >
            {total ? "Place order · " + money(total) : "Send request"}
          </button>
        </>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<Root />);
