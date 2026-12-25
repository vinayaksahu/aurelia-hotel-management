import { neon } from "@neondatabase/serverless";
export function connect(url) {
  const driver = neon(url, { fullResults: true });
  return {
    query: (text, ...params) => driver.query(text, params),
    batch: (queries) => driver.transaction(queries),
  };
}
