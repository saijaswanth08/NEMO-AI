import { DatabaseSync } from "node:sqlite";
import { Pool } from "pg";
type Param = string | number | Buffer;
type Result = { rows: Record<string, unknown>[]; rowCount: number | null };
type Query = (sql: string, params: Param[]) => Promise<Result>;
export async function openDatabase() {
  const url = process.env.DATABASE_URL;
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
    const pool = new Pool({
      connectionString: url,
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
    const db = new DatabaseSync(
      process.env.NODE_ENV === "test"
        ? ":memory:"
        : process.env.DB_PATH || "nemo.sqlite",
    );
    db.exec("PRAGMA foreign_keys=ON");
    query = async (sql, params) => {
      const statement = db.prepare(sql.replace(/\$\d+/g, "?"));
      if (sql.startsWith("SELECT"))
        return { rows: statement.all(...params), rowCount: 0 };
      return { rows: [], rowCount: Number(statement.run(...params).changes) };
    };
    close = async () => db.close();
  }
  await query(
    "CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY,salt TEXT NOT NULL,hash BYTEA NOT NULL,state TEXT NOT NULL,rev INTEGER NOT NULL DEFAULT 0)",
    [],
  );
  await query(
    "CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,email TEXT NOT NULL REFERENCES users(email) ON DELETE CASCADE,expires BIGINT NOT NULL)",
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
