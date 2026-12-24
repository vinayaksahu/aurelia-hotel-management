import React, { useEffect, useState } from "react";
import { predict } from "./orders.mjs";
import { day, stages } from "./shared.mjs";
import { authCall, Profile } from "./Portals";
import "./extra.css";
const money = (n) =>
  "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export const food = (n) =>
  /chai|tea|coffee/i.test(n)
    ? "☕"
    : /naan|roti|bread/i.test(n)
      ? "🫓"
      : /biryani|rice/i.test(n)
        ? "🍚"
        : /lassi|juice/i.test(n)
          ? "🥤"
          : /dessert|jamun/i.test(n)
            ? "🍨"
            : /pizza/i.test(n)
              ? "🍕"
              : /burger/i.test(n)
                ? "🍔"
                : /dal|soup/i.test(n)
                  ? "🥣"
                  : /dosa/i.test(n)
                    ? "🥞"
                    : "🍛";
export function Assistant({ items, C }) {
  const [value, V] = useState(""),
    [message, M] = useState(""),
    [lang, L] = useState("en-IN");
  function reply(text) {
    let cart = predict(text, items),
      summary = items
        .filter((m) => cart[m.id])
        .map((m) => cart[m.id] + " × " + m.name)
        .join(", ");
    if (!summary)
      return M("No clear match. Try a quantity followed by a dish name.");
    C(cart);
    M(
      "Proposed order · " +
        summary +
        ". Check quantities and add anything missed before placing your order.",
    );
  }
  function listen() {
    let Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech)
      return M(
        "Voice needs a speech-enabled browser such as Chrome. You can still type.",
      );
    let r = new Speech();
    r.lang = lang;
    r.onresult = (e) => {
      let t = e.results[0][0].transcript;
      V(t);
      reply(t);
    };
    r.onerror = (e) => M("Voice unavailable · " + e.error);
    r.onnomatch = () => M("Try again");
    r.start();
    M("Listening…");
  }
  return (
    <details className="assistant">
      <summary>AI ordering · Speak or type</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          reply(value);
        }}
      >
        <input
          aria-label="Food request"
          maxLength={240}
          value={value}
          onChange={(e) => V(e.target.value)}
          placeholder={"Try “2 " + (items[0]?.name || "naan") + "”"}
        />
        <div className="flex">
          <select
            aria-label="Voice language"
            value={lang}
            onChange={(e) => L(e.target.value)}
          >
            <option value="en-IN">English</option>
            <option value="hi-IN">हिन्दी</option>
          </select>
          <button type="button" className="outline" onClick={listen}>
            Speak
          </button>
          <button className="primary">Build cart</button>
        </div>
        <small>
          Matches menu items and replaces your cart. Speech may use your
          browser’s online service.
        </small>
        <b role="status">{message}</b>
      </form>
    </details>
  );
}
export function Countdown({ cancel, submit }) {
  let [left, L] = useState(5);
  useEffect(() => {
    let t = setInterval(() => L((x) => x - 1), 1000),
      end = setTimeout(submit, 5000);
    return () => {
      clearInterval(t);
      clearTimeout(end);
    };
  }, []);
  return (
    <div className="overlay">
      <section role="dialog">
        <h2>Sending in {left} seconds</h2>
        <progress max="5" value={left} />
        <button className="outline" onClick={cancel}>
          × Cancel request
        </button>
      </section>
    </div>
  );
}
async function pdf(hotel, place, jobs) {
  let { PDFDocument } = await import("pdf-lib"),
    doc = await PDFDocument.create(),
    c = document.createElement("canvas"),
    ctx = c.getContext("2d"),
    y;
  c.width = 1100;
  c.height = 1556;
  async function finish() {
    let img = await doc.embedJpg(c.toDataURL("image/jpeg", 0.95));
    doc
      .addPage([550, 778])
      .drawImage(img, { x: 0, y: 0, width: 550, height: 778 });
  }
  function page() {
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 1100, 1556);
    ctx.fillStyle = "#124c40";
    ctx.font = "bold 44px Arial";
    ctx.fillText(hotel, 60, 95, 980);
    ctx.font = "28px Arial";
    ctx.fillText(place + "   •   Dining bill", 60, 155);
    y = 225;
  }
  page();
  async function line(left, right = "") {
    if (y > 1460) {
      await finish();
      page();
    }
    ctx.textAlign = "left";
    ctx.fillText(left, 60, y, 710);
    ctx.textAlign = "right";
    ctx.fillText(right, 1040, y, 260);
    ctx.textAlign = "left";
    y += 50;
  }
  for (let j of jobs) {
    await line(
      "#" + j.id + " · " + new Date(j.time).toLocaleString(),
      j.paid ? "Paid" : "Unpaid",
    );
    for (let l of j.lines || [])
      await line(
        l.name + "   " + l.qty + " × " + money(l.price),
        money(l.qty * l.price),
      );
    if (!j.lines) await line(j.items, money(j.total));
    await line("Order total", money(j.total));
    y += 24;
  }
  await line("Total", money(jobs.reduce((v, j) => v + j.total, 0)));
  await line(
    "Balance due",
    money(jobs.reduce((v, j) => v + (j.paid ? 0 : j.total), 0)),
  );
  await finish();
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([await doc.save()], { type: "application/pdf" }),
  );
  a.download = "Aurelia-Bill-" + jobs[0].id + ".pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function Ticket({ s, j }) {
  return (
    <article>
      <div className="row">
        <b>
          #{j.id} · {j.rejected ? "Rejected" : stages(j)[j.step]}
        </b>
        <small>{new Date(j.time).toLocaleString()}</small>
      </div>
      {j.lines?.map((m, i) => (
        <p className="row" key={i}>
          {m.name} × {m.qty}
          {m.price > 0 && (
            <span>
              {money(m.price)} each · {money(m.price * m.qty)}
            </span>
          )}
        </p>
      )) || j.items}
      <ol className="timeline">
        {(j.history || [{ time: j.time, label: stages(j)[j.step] }]).map(
          (x, i) => (
            <li key={i}>
              {x.label} · {new Date(x.time).toLocaleTimeString()}
            </li>
          ),
        )}
      </ol>
      {!j.rejected && j.total > 0 && (
        <>
          <b>
            {money(j.total)} · {j.paid ? "Paid" : "Pay at hotel"}
          </b>
          <button
            className="outline"
            onClick={() => pdf(s.hotel, s.place, [j])}
          >
            Download PDF
          </button>
        </>
      )}
    </article>
  );
}
export function Combined({ s }) {
  let jobs = s.jobs.filter((j) => !j.rejected && j.total && !j.paid);
  return jobs.length > 0 ? (
    <button className="outline" onClick={() => pdf(s.hotel, s.place, jobs)}>
      Download my unpaid bill · {money(jobs.reduce((a, j) => a + j.total, 0))}
    </button>
  ) : null;
}
export function Cashier({ s, request }) {
  let [profile, P] = useState(false);
  return (
    <div className="work">
      <header className="row">
        <b>Cashier dashboard</b>
        <button onClick={() => P(!profile)}>
          {profile ? "Billing" : s.user.name}
        </button>
        <button
          onClick={() =>
            authCall({ action: "logout" }).then(() => location.reload())
          }
        >
          Sign out
        </button>
      </header>
      <div className="body">
        {profile ? (
          <Profile user={s.user} />
        ) : (
          <>
            <section>
              <h2>
                Collected today ·{" "}
                {money(s.payments.reduce((a, j) => a + j.total, 0))}
              </h2>
              {s.payments.map((p, i) => (
                <p key={i}>
                  {p.label} · {p.mode} · {money(p.total)}
                </p>
              ))}
            </section>
            <h2>Delivered & unpaid · {s.jobs.length}</h2>
            <div className="cards">
              {s.jobs.map((j) => (
                <article key={j.id}>
                  <h2>
                    {j.place} · #{j.id}
                  </h2>
                  <p>{j.items}</p>
                  <b>{money(j.total)}</b>
                  <button onClick={() => pdf(s.hotel, j.place, [j])}>
                    Bill PDF
                  </button>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      request({
                        id: j.id,
                        step: j.step,
                        mode: e.currentTarget.mode.value,
                      });
                    }}
                  >
                    <select name="mode">
                      {["Cash", "UPI", "Card"].map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                    <button className="primary">Record payment</button>
                  </form>
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
export function Alerts({ tasks }) {
  let [enabled, E] = useState(false),
    [note, N] = useState(""),
    prev = React.useRef(null);
  useEffect(() => {
    let ids = tasks.map((t) => (t.id ? t.id + "-" + t.step : t.place));
    let index = ids.findIndex((k) => !prev.current?.includes(k));
    if (prev.current && index >= 0) {
      let t = tasks[index];
      N("New task · " + t.place + " · " + t.items);
      if (enabled === "local" && Notification.permission === "granted")
        try {
          new Notification("Aurelia · " + t.place, { body: t.items });
        } catch {}
    }
    prev.current = ids;
  }, [tasks]);
  async function enable() {
    try {
      if (
        !window.Notification ||
        (await Notification.requestPermission()) !== "granted"
      )
        return N("Notifications blocked. Live alerts remain visible here.");
      E("local");
      let r = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      let { key } = await (await fetch("/alerts")).json();
      if (!key) throw Error();
      let sub =
        (await r.pushManager.getSubscription()) ||
        (await r.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key,
        }));
      if (
        !(
          await fetch("/alerts", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: sub.endpoint }),
          })
        ).ok
      )
        throw Error();
      E("push");
      N("Background alerts enabled for this session.");
    } catch {
      N(
        "Keep this tab open for alerts. Background delivery needs a supported browser on the live site.",
      );
    }
  }
  return (
    <div className="row">
      <b role="status">{note}</b>
      <button className="outline" onClick={enable}>
        {enabled === "push" ? "Alerts enabled" : "Enable alerts"}
      </button>
    </div>
  );
}
