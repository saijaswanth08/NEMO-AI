import { DatabaseSync } from "node:sqlite";
import { Pool } from "pg";
import { fileURLToPath } from "node:url";
type Param = string | number | Buffer;
type Result = { rows: Record<string, unknown>[]; rowCount: number | null };
type Query = (sql: string, params: Param[]) => Promise<Result>;
export async function openDatabase() {
  const url = process.env.DATABASE_URL;
  let sqlite = false;
  let query: Query;
  let close: () => Promise<void>;
  if (
    process.env.NODE_ENV === "test" &&
    process.env.TEST_ENGINE === "postgres"
  ) {
    const { PGlite } = await import("@electric-sql/pglite");
    const memory = new PGlite();
    query = async (sql, params) => {
      const r = await memory.query<Record<string, unknown>>(sql, params);
      return { rows: r.rows, rowCount: r.affectedRows ?? 0 };
    };
    close = () => memory.close();
  } else if (url && process.env.NODE_ENV !== "test") {
    const endpoint = new URL(url);
    if (endpoint.hostname.endsWith(".pooler.supabase.com")) {
      endpoint.searchParams.set("sslmode", "verify-full");
      endpoint.searchParams.set(
        "sslrootcert",
        fileURLToPath(new URL("./supabase-ca.crt", import.meta.url)),
      );
    }
    const pool = new Pool({
      connectionString: endpoint.toString(),
      max: 4,
      connectionTimeoutMillis: 10000,
      statement_timeout: 15000,
    });
    pool.on("error", () => console.error("Database connection interrupted"));
    query = (sql, params) => pool.query(sql, params);
    close = () => pool.end();
  } else {
    if (process.env.RENDER === "true" && process.env.NODE_ENV !== "test")
      throw Error("Render requires DATABASE_URL");
    sqlite = true;
    const db = new DatabaseSync(
      process.env.NODE_ENV === "test"
        ? ":memory:"
        : process.env.DB_PATH || "nemo.sqlite",
    );
    db.exec("PRAGMA foreign_keys=ON");
    query = async (sql, params) => {
      const statement = db.prepare(
        sql.replaceAll("nemo_private.", "").replace(/\$\d+/g, "?"),
      );
      if (sql.startsWith("SELECT"))
        return { rows: statement.all(...params), rowCount: 0 };
      return { rows: [], rowCount: Number(statement.run(...params).changes) };
    };
    close = async () => db.close();
  }
  if (!sqlite) {
    await query("CREATE SCHEMA IF NOT EXISTS nemo_private", []);
    await query("REVOKE ALL ON SCHEMA nemo_private FROM PUBLIC", []);
  }
  await query(
    "CREATE TABLE IF NOT EXISTS nemo_private.users(email TEXT PRIMARY KEY,salt TEXT NOT NULL,hash BYTEA NOT NULL,state TEXT NOT NULL,rev INTEGER NOT NULL DEFAULT 0)",
    [],
  );
  if (!sqlite) {
    await query(
      "ALTER TABLE nemo_private.users ADD COLUMN IF NOT EXISTS google_sub TEXT",
      [],
    );
  } else if (
    !(
      await query(
        "SELECT name FROM pragma_table_info('users') WHERE name='google_sub'",
        [],
      )
    ).rows.length
  ) {
    await query("ALTER TABLE users ADD COLUMN google_sub TEXT", []);
  }
  await query(
    "CREATE UNIQUE INDEX IF NOT EXISTS users_google_sub ON nemo_private.users(google_sub)",
    [],
  );
  await query(
    "CREATE TABLE IF NOT EXISTS nemo_private.sessions(id TEXT PRIMARY KEY,email TEXT NOT NULL REFERENCES nemo_private.users(email) ON DELETE CASCADE,expires BIGINT NOT NULL)",
    [],
  );
  return {
    close,
    async get(sql: string, ...params: Param[]) {
      return (await query(sql, params)).rows[0];
    },
    async run(sql: string, ...params: Param[]) {
      return (await query(sql, params)).rowCount;
    },
  };
}
