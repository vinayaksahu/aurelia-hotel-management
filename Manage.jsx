import React, { useState } from "react";
import { day } from "./shared.mjs";
const money = (n) =>
  "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export function Metrics({ s }) {
  let reviews = s.reviews,
    paid = s.payments.filter((p) => p.day === day());
  return (
    <section className="row">
      <b>Today’s bills · {paid.length}</b>
      <b>
        Guest rating ·{" "}
        {reviews.length
          ? (reviews.reduce((n, r) => n + r.stars, 0) / reviews.length).toFixed(
              1,
            ) + " / 5"
          : "—"}{" "}
        ({reviews.length})
      </b>
    </section>
  );
}
export function Payroll({ staff, edit }) {
  let [date, D] = useState(day()),
    month = date.slice(0, 7),
    days = new Date(+date.slice(0, 4), +date.slice(5, 7), 0).getDate();
  return (
    <>
      <label>
        Attendance date
        <input
          type="date"
          max={day()}
          value={date}
          onChange={(e) => {
            if (e.target.value && e.target.value <= day()) D(e.target.value);
          }}
        />
      </label>
      <p>
        {month} · Salary earned = monthly salary × credited days ÷ {days}{" "}
        calendar days. Half day counts as 0.5. Advances and salary payments
        reduce the balance.
      </p>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {[
                "Staff",
                "Monthly",
                "Attendance",
                "Days",
                "Earned",
                "Paid / advance",
                "Balance",
                "Payment",
              ].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {staff.map((m, i) => {
              let credit = m.days
                .filter((d) => d.startsWith(month))
                .reduce((v, d) => v + (m.half?.includes(d) ? 0.5 : 1), 0);
              let earned = Math.round(((m.salary * credit) / days) * 100) / 100;
              let entries = m.ledger?.filter((x) => x.month === month) || [],
                paid = entries.reduce((a, p) => a + p.amount, 0);
              return (
                <tr key={i}>
                  <td>
                    {m.name}
                    <br />
                    {m.role}
                  </td>
                  <td>{money(m.salary)}</td>
                  <td>
                    <select
                      aria-label={"Attendance " + m.name}
                      value={
                        m.days.includes(date)
                          ? m.half?.includes(date)
                            ? "Half day"
                            : "Full day"
                          : "Absent"
                      }
                      onChange={(e) =>
                        edit((n) => {
                          let a = n.staff[i];
                          a.days = a.days.filter((x) => x !== date);
                          a.half = (a.half || []).filter((x) => x !== date);
                          if (e.target.value !== "Absent") a.days.push(date);
                          if (e.target.value === "Half day") a.half.push(date);
                        })
                      }
                    >
                      <option>Absent</option>
                      <option>Half day</option>
                      <option>Full day</option>
                    </select>
                  </td>
                  <td>{credit}</td>
                  <td>{money(earned)}</td>
                  <td>
                    <details>
                      <summary>{money(paid)}</summary>
                      {entries.map((p, k) => (
                        <p key={k}>
                          {p.date} · {p.type} · {money(p.amount)}
                        </p>
                      ))}
                    </details>
                  </td>
                  <td>{money(earned - paid)}</td>
                  <td>
                    <form
                      className="pay"
                      onSubmit={(e) => {
                        e.preventDefault();
                        let form = e.currentTarget,
                          amount = +form.amount.value,
                          type = form.kind.value;
                        if (
                          confirm(
                            "Record " +
                              money(amount) +
                              " for " +
                              m.name +
                              " · " +
                              month +
                              "?",
                          )
                        ) {
                          edit((n) =>
                            (n.staff[i].ledger ??= []).push({
                              amount,
                              month,
                              date: day(),
                              type,
                            }),
                          );
                          form.reset();
                        }
                      }}
                    >
                      <input
                        name="amount"
                        placeholder="Amount"
                        type="number"
                        min=".01"
                        step=".01"
                        required
                      />
                      <select name="kind">
                        <option>Salary</option>
                        <option>Advance</option>
                      </select>
                      <button className="outline">Record</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}
export function Board({ src, url, place, hotel }) {
  let [note, N] = useState(""),
    [logo, L] = useState("");
  async function download() {
    let canvas = document.createElement("canvas"),
      c = canvas.getContext("2d");
    canvas.width = 900;
    canvas.height = 1200;
    c.fillStyle = "#0c4239";
    c.fillRect(0, 0, 900, 1200);
    c.strokeStyle = "#deb97a";
    c.lineWidth = 5;
    c.strokeRect(32, 32, 836, 1136);
    c.textAlign = "center";
    if (logo) {
      let img = new Image();
      img.src = logo;
      await img.decode();
      let k = Math.min(400 / img.width, 125 / img.height);
      c.drawImage(
        img,
        450 - (img.width * k) / 2,
        65,
        img.width * k,
        img.height * k,
      );
    }
    c.font = "bold 65px Georgia";
    c.fillStyle = "#f6dfab";
    c.fillText(hotel, 450, 250, 760);
    c.font = "40px Arial";
    c.fillStyle = "white";
    c.fillText(place, 450, 330, 760);
    let img = new Image();
    img.src = src;
    await img.decode();
    c.imageSmoothingEnabled = false;
    c.drawImage(img, 150, 390, 600, 600);
    c.fillText("Scan to order", 450, 1090);
    let a = document.createElement("a");
    a.href = canvas.toDataURL();
    a.download = place + "-board.png";
    a.click();
  }
  async function write() {
    if (!("NDEFReader" in window))
      return N(
        "Use a Web NFC browser on Android or write this URL as a URI record with an NFC writer.",
      );
    try {
      N("Hold an unlocked writable NFC tag near the phone…");
      await new NDEFReader().write(
        { records: [{ recordType: "url", data: url }] },
        { overwrite: false, signal: AbortSignal.timeout(30000) },
      );
      N("Tag written. Tap it with a second phone to verify.");
    } catch (e) {
      N(
        "Could not write tag. Check NFC permissions and use a blank writable tag.",
      );
    }
  }
  return (
    <>
      <label>
        Board logo (optional)
        <input
          type="file"
          accept="image/png,image/jpeg"
          onChange={(e) => {
            let f = e.target.files[0];
            if (f) L(URL.createObjectURL(f));
          }}
        />
      </label>
      <div className="flex">
        <button className="primary" disabled={!src} onClick={download}>
          Download branded board
        </button>
        <button className="outline" onClick={write}>
          Write NFC tag
        </button>
      </div>
      <p role="status">{note}</p>
    </>
  );
}
