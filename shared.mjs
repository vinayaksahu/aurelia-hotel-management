export const day = () =>
  new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Kolkata" });
export const stages = (j) =>
  j.type === "Dining"
    ? ["New order", "Waiter confirmed", "Preparing", "Ready", "Delivered"]
    : ["Requested", "On the way", "Completed"];
export function allowed(j, role) {
  if (j.rejected) return false;
  if (role === "Cashier") return j.type === "Dining" && j.step === 4 && !j.paid;
  if (j.type === "Dining")
    return role === "Waiter"
      ? [0, 3].includes(j.step)
      : role === "Chef" && [1, 2].includes(j.step);
  return (
    j.step < 2 &&
    role === (j.place.startsWith("Table ") ? "Waiter" : "Housekeeping")
  );
}
export function deny(msg = "Access denied", status = 403) {
  throw Object.assign(new Error(msg), { status });
}
export function guest(s, place, device, data) {
  if (data.stars) {
    let stars = Number(data.stars);
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) deny();
    s.reviews.unshift({
      place,
      stars,
      note: String(data.note || "").slice(0, 400),
    });
    return;
  }
  let type = data.type === "Dining" ? "Dining" : "Housekeeping";
  let list =
    type === "Dining"
      ? s.menu.filter((m) => m.active)
      : (place.startsWith("Room ")
          ? ["Fresh towels", "Water", "Room cleaning", "Bedding"]
          : ["Call waiter", "Clean table", "Request bill"]
        ).map((name) => ({ name, id: name, price: 0 }));
  let lines = list.flatMap((m) => {
    let qty = data.cart?.[m.id];
    return Number.isInteger(qty) && qty > 0 && qty <= 50
      ? [{ name: m.name, qty, price: m.price }]
      : [];
  });
  let total = lines.reduce((a, m) => a + m.qty * m.price, 0);
  if (!lines.length || total !== data.total || !Number.isFinite(total))
    deny("Check menu prices and quantities.", 400);
  if (
    s.jobs.filter((j) => j.device === device && Date.now() - j.time < 60000)
      .length >= 8
  )
    deny("Please wait a minute before ordering again.", 429);
  let time = Date.now();
  s.jobs.unshift({
    device,
    place,
    lines,
    items: lines.map((m) => m.name + " × " + m.qty).join(", "),
    total,
    time,
    type,
    id: (s.jobs[0]?.id || 1042) + 1,
    step: 0,
    history: [{ time, by: "Guest", label: stages({ type })[0] }],
  });
}
function log(s, user, label, place, id) {
  let event = {
    time: Date.now(),
    by: user.name,
    username: user.username,
    role: user.role,
    label,
    place,
    id,
  };
  (s.activity ??= []).unshift(event);
  return event;
}
function transition(s, user, j, reject) {
  if (j.rejected || j.step >= stages(j).length - 1) deny();
  if (reject) {
    if (j.step !== 0) deny();
    j.rejected = true;
  } else j.step++;
  j.by = user.name;
  (j.history ??= []).push(
    log(s, user, reject ? "Rejected" : stages(j)[j.step], j.place, j.id),
  );
}
function settle(s, user, j, mode) {
  if (!allowed(j, "Cashier") || !["Cash", "UPI", "Card"].includes(mode)) deny();
  j.paid = true;
  s.payments.push({
    day: day(),
    mode,
    label: j.place + " #" + j.id + " · " + j.items,
    total: j.total,
    id: j.id,
    by: user.username,
  });
  (j.history ??= []).push(log(s, user, "Paid · " + mode, j.place, j.id));
}
export function update(s, user, d) {
  let role = user.role;
  if (role === "Housekeeping" && d.action === "ready") {
    let r = s.rooms.find((r) => r.name === d.room && r.clean === "Cleaning");
    if (!r) deny();
    r.clean = "Ready";
    log(s, user, "Room ready", r.name);
    return;
  }
  if (d.id && d.step !== undefined) {
    let j = s.jobs.find((x) => x.id === d.id);
    if (!j || !allowed(j, role) || j.step !== d.step) deny();
    if (role === "Cashier") return settle(s, user, j, d.mode);
    if (
      role === "Waiter" &&
      j.type === "Dining" &&
      !d.reject &&
      j.step === 0 &&
      !d.verified
    )
      deny("Confirm guest presence first.");
    transition(s, user, j, d.reject);
    return;
  }
  if (!["Owner", "Manager"].includes(role)) deny();
  if (d.rev !== s.rev) deny("Updated elsewhere. Please retry.", 409);
  if (role === "Owner") {
    s.hotel = d.hotel;
    s.manager = d.manager;
  } else if (
    d.hotel !== s.hotel ||
    d.manager !== s.manager ||
    d.staff.length !== s.staff.length
  )
    deny();
  for (let [i, m] of d.staff.entries()) {
    if (
      role !== "Owner" &&
      ["salary", "name", "role"].some((k) => m[k] !== s.staff[i][k])
    )
      deny();
    if (!Array.isArray(m.days) || m.salary < 0) deny();
    if (JSON.stringify(s.staff[i]) !== JSON.stringify(m))
      log(s, user, "Attendance / payroll", m.name);
  }
  if (
    !Array.isArray(d.rooms) ||
    !Array.isArray(d.menu) ||
    !Array.isArray(d.bookings) ||
    d.jobs.length !== s.jobs.length
  )
    deny();
  for (let r of d.rooms) {
    let prev = s.rooms.find((x) => x.name === r.name);
    if (!prev) s.keys[crypto.randomUUID()] = "Room " + r.name;
    if (r.clean !== prev?.clean) log(s, user, r.clean, "Room " + r.name);
  }
  for (let [i, j] of s.jobs.entries()) {
    let x = d.jobs[i];
    if (x.id !== j.id) deny();
    if (x.step !== j.step || (x.rejected && !j.rejected)) {
      if (!x.rejected && x.step !== j.step + 1) deny();
      transition(s, user, j, x.rejected);
    }
    if (x.paid && !j.paid) settle(s, user, j, d.payments.at(-1)?.mode);
  }
  for (let b of d.bookings) {
    let old = s.bookings.find((x) => x.id === b.id);
    if (old?.status !== b.status) {
      log(s, user, b.status, "Room " + b.room, b.id);
      if (b.status === "Checked out") {
        if (old?.status !== "Checked in") deny();
        let total =
          (old.rate * (Date.parse(old.end) - Date.parse(old.start))) / 86400000;
        s.payments.push({
          day: day(),
          label: old.name + " · Room " + old.room,
          total,
          mode: d.payments.at(-1)?.mode,
          by: user.username,
        });
      }
    }
  }
  if (JSON.stringify(s.menu) !== JSON.stringify(d.menu))
    log(s, user, "Menu updated", "Dining");
  Object.assign(s, {
    rooms: d.rooms,
    staff: d.staff,
    menu: d.menu,
    bookings: d.bookings,
  });
}
export function view(s, user, place, device, base, accounts) {
  let head = { hotel: s.hotel, rev: s.rev };
  if (place)
    return {
      ...head,
      place,
      menu: s.menu.filter((m) => m.active),
      jobs: s.jobs
        .filter((j) => j.place === place && j.device === device)
        .map(({ device, by, history, ...j }) => ({
          ...j,
          history: history?.map(({ time, label }) => ({ time, label })),
        })),
    };
  if (["Owner", "Manager"].includes(user.role))
    return {
      ...s,
      user,
      base,
      accounts,
      jobs: s.jobs.map(({ device, ...j }) => j),
    };
  return {
    ...head,
    user,
    jobs: s.jobs
      .filter((j) => allowed(j, user.role))
      .map(({ id, step, place, type, items, time, lines, total }) => ({
        id,
        step,
        place,
        type,
        items,
        time,
        ...(user.role === "Cashier" ? { lines, total } : {}),
      })),
    rooms:
      user.role === "Housekeeping"
        ? s.rooms.filter((r) => r.clean === "Cleaning").map((r) => r.name)
        : [],
    payments:
      user.role === "Cashier"
        ? s.payments.filter((x) => x.by === user.username && x.day === day())
        : undefined,
  };
}
