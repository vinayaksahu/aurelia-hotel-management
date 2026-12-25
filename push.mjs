import { deny, allowed } from "./shared.mjs";
const b64 = (b) =>
  btoa(String.fromCharCode(...new Uint8Array(b)))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
async function pair(sql) {
  let get = async () =>
    (await sql("SELECT subscription FROM aurelia.alerts WHERE id='vapid'"))
      .rows[0];
  let row = await get();
  if (!row) {
    let keys = await crypto.subtle.generateKey(
      { name: "ECDSA", namedCurve: "P-256" },
      true,
      ["sign", "verify"],
    );
    await sql(
      "INSERT INTO aurelia.alerts VALUES('vapid',$1) ON CONFLICT DO NOTHING",
      JSON.stringify({
        priv: await crypto.subtle.exportKey("jwk", keys.privateKey),
        pub: b64(await crypto.subtle.exportKey("raw", keys.publicKey)),
      }),
    );
    row = await get();
  }
  return JSON.parse(row.subscription);
}
function valid(endpoint) {
  let url = new URL(endpoint);
  if (
    url.protocol !== "https:" ||
    url.port ||
    url.username ||
    url.password ||
    !/^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|([a-z0-9-]+\.)*push\.apple\.com|([a-z0-9-]+\.)*notify\.windows\.com)$/.test(
      url.hostname,
    )
  )
    deny();
  return url.origin;
}
export async function subscribe(sql, id, d) {
  if (!d) return { key: (await pair(sql)).pub };
  valid(d.endpoint);
  await sql(
    "INSERT INTO aurelia.alerts VALUES($1,$2) ON CONFLICT(id) DO UPDATE SET subscription=excluded.subscription",
    id,
    d.endpoint,
  );
  return { ok: true };
}
export async function notify(sql, old, s, origin) {
  let roles = ["Waiter", "Chef", "Housekeeping", "Cashier"].filter(
    (role) =>
      s.jobs.some(
        (j) =>
          allowed(j, role) &&
          !old.jobs.some((x) => x.id === j.id && x.step === j.step),
      ) ||
      (role === "Housekeeping" &&
        s.rooms.some(
          (r) =>
            r.clean === "Cleaning" &&
            old.rooms.find((x) => x.name === r.name)?.clean !== "Cleaning",
        )),
  );
  if (!roles.length) return;
  let list = (
    await sql(
      "SELECT a.subscription,s.id,u.role FROM aurelia.alerts a JOIN aurelia.sessions s ON s.id=a.id JOIN aurelia.accounts u ON u.username=s.username WHERE s.expires_ms>$1 AND u.enabled=1",
      Date.now(),
    )
  ).rows.filter((x) => roles.includes(x.role));
  if (!list.length) return;
  let { priv, pub } = await pair(sql),
    key = await crypto.subtle.importKey(
      "jwk",
      priv,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["sign"],
    );
  const enc = (s) => new TextEncoder().encode(s),
    part = (o) => b64(enc(JSON.stringify(o)));
  await Promise.allSettled(
    list.map(async ({ subscription: endpoint, id }) => {
      let aud = valid(endpoint),
        jwt =
          part({ typ: "JWT", alg: "ES256" }) +
          "." +
          part({ aud, exp: Math.floor(Date.now() / 1000) + 1800, sub: origin });
      let sig = b64(
        await crypto.subtle.sign(
          { name: "ECDSA", hash: "SHA-256" },
          key,
          enc(jwt),
        ),
      );
      let res = await fetch(endpoint, {
        method: "POST",
        redirect: "error",
        headers: {
          TTL: "120",
          Urgency: "high",
          Authorization: "vapid t=" + jwt + "." + sig + ", k=" + pub,
        },
      });
      if ([404, 410].includes(res.status))
        await sql("DELETE FROM aurelia.alerts WHERE id=$1", id);
    }),
  );
}
