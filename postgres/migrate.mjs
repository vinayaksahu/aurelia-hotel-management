import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
export const statements = readFileSync(
  new URL("./schema.sql", import.meta.url),
  "utf8",
)
  .split(";")
  .map((x) => x.trim())
  .filter(Boolean);
export async function migrate(url) {
  if (!url || new URL(url).hostname.includes("-pooler."))
    throw Error("Provide a direct Neon URL for migrations");
  const db = neon(url);
  await db.transaction(statements.map((q) => db.query(q)));
  const [row] = await db.query(
    "SELECT current_database() AS db, (SELECT count(*) FROM aurelia.accounts) AS accounts, (SELECT count(*) FROM aurelia.hotel) AS hotels",
  );
  return row;
}
if (process.argv.includes("--apply")) {
  try {
    console.log(await migrate(process.env.DIRECT_DATABASE_URL));
  } catch (e) {
    console.error("Migration failed", e.code || "check connection settings");
    process.exitCode = 1;
  }
}
