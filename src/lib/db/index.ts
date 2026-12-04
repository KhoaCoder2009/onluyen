import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { Pool, PoolClient } from "pg";
import { invalidateCacheForSql } from "@/lib/cache";

type SqliteModule = {
  DatabaseSync: new (path: string) => {
    exec: (sql: string) => void;
    prepare: (sql: string) => {
      all: (...params: unknown[]) => Record<string, unknown>[];
      get: (...params: unknown[]) => Record<string, unknown> | undefined;
      run: (...params: unknown[]) => { changes: number; lastInsertRowid: number | bigint };
    };
    close: () => void;
  };
};

type SqliteDb = InstanceType<SqliteModule["DatabaseSync"]>;

export interface DbClient {
  query: <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T[]>;
  queryOne: <T = Record<string, unknown>>(sql: string, params?: unknown[]) => Promise<T | null>;
  execute: (sql: string, params?: unknown[]) => Promise<{ rowCount: number }>;
}

const globalForDb = globalThis as unknown as {
  __examhubPgPool?: Pool;
  __examhubSqlite?: SqliteDb;
  __examhubDbInitPromise?: Promise<void>;
  __examhubSqliteMutex?: Promise<void>;
};

export function isPostgresMode(): boolean {
  const url = process.env.DATABASE_URL?.trim();
  return Boolean(url && (url.startsWith("postgres://") || url.startsWith("postgresql://")));
}

function getSqliteInstance(): SqliteDb {
  if (!globalForDb.__examhubSqlite) {
    const dataDir = path.join(process.cwd(), "data");
    fs.mkdirSync(dataDir, { recursive: true });
    const dbPath = path.join(dataDir, "examhub.db");
    const mod = (
      process as unknown as { getBuiltinModule: (name: string) => SqliteModule }
    ).getBuiltinModule("node:sqlite");
    if (!mod) {
      throw new Error("Node built-in node:sqlite module is unavailable on this runtime.");
    }
    const db = new mod.DatabaseSync(dbPath);
    db.exec("PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
    globalForDb.__examhubSqlite = db;
  }
  return globalForDb.__examhubSqlite;
}

async function getPgPool(): Promise<Pool> {
  if (!globalForDb.__examhubPgPool) {
    const { Pool, types } = await import("pg");
    // Return PostgreSQL NUMERIC (OID 1700) and INT8/COUNT (OID 20) as JS numbers like SQLite
    types.setTypeParser(1700, (val: string) => Number.parseFloat(val));
    types.setTypeParser(20, (val: string) => Number.parseInt(val, 10));
    let connStr = process.env.DATABASE_URL || "";
    // Supabase Session Pooler (port 5432) caps total clients at 15 and fails under serverless/multi-tab load.
    // Automatically upgrade pooler.supabase.com:5432 to Transaction Pooler (:6543).
    if (/\.pooler\.supabase\.com:5432\b/i.test(connStr)) {
      connStr = connStr.replace(/(\.pooler\.supabase\.com):5432\b/i, "$1:6543");
    }
    const isLocalPg =
      connStr.includes("localhost") ||
      connStr.includes("127.0.0.1") ||
      process.env.DATABASE_SSL === "false";
    const pool = new Pool({
      connectionString: connStr,
      // Keep pool lean so local + Vercel never exhaust Supabase pooler
      max: process.env.VERCEL ? 2 : 5,
      min: 0,
      idleTimeoutMillis: process.env.VERCEL ? 5_000 : 30_000,
      connectionTimeoutMillis: 20_000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 15_000,
      ...(isLocalPg ? {} : { ssl: { rejectUnauthorized: false } }),
    });
    pool.on("error", (err) => {
      console.warn("[ExamHub pg pool error]", err.message);
    });
    globalForDb.__examhubPgPool = pool;
  }
  return globalForDb.__examhubPgPool;
}

export function getDbStatus(): {
  engine: "postgresql" | "sqlite";
  supabaseStorageConfigured: boolean;
} {
  return {
    engine: isPostgresMode() ? "postgresql" : "sqlite",
    supabaseStorageConfigured: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
        process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    ),
  };
}

function normalizeSqliteValue(value: unknown): unknown {
  if (value === undefined) return null;
  if (typeof value === "boolean") return value ? 1 : 0;
  if (value instanceof Date) return value.toISOString();
  return value;
}

/**
 * Converts PostgreSQL-style positional placeholders ($1, $2, ...) including repeated
 * or out-of-order references into SQLite `?` placeholders with remapped parameter array.
 */
function adaptSqlForSqlite(sql: string, params: unknown[] = []): { sql: string; params: unknown[] } {
  const remapped: unknown[] = [];
  let inSingle = false;
  let inDouble = false;
  let out = "";

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      out += ch;
      continue;
    }
    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      out += ch;
      continue;
    }
    if (!inSingle && !inDouble && ch === "$") {
      let j = i + 1;
      while (j < sql.length && sql[j] >= "0" && sql[j] <= "9") {
        j++;
      }
      if (j > i + 1) {
        const idx = Number.parseInt(sql.slice(i + 1, j), 10) - 1;
        remapped.push(normalizeSqliteValue(params[idx]));
        out += "?";
        i = j - 1;
        continue;
      }
    }
    out += ch;
  }

  return { sql: out, params: remapped };
}

function cloneSqliteRow<T>(row: Record<string, unknown> | undefined): T | null {
  if (!row) return null;
  return { ...row } as T;
}

function makeSqliteClient(db: SqliteDb): DbClient {
  return {
    async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const adapted = adaptSqlForSqlite(sql, params);
      const rows = db.prepare(adapted.sql).all(...(adapted.params as never[]));
      return rows.map((r) => ({ ...r }) as T);
    },
    async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
      const adapted = adaptSqlForSqlite(sql, params);
      const row = db.prepare(adapted.sql).get(...(adapted.params as never[]));
      return cloneSqliteRow<T>(row);
    },
    async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
      const adapted = adaptSqlForSqlite(sql, params);
      const res = db.prepare(adapted.sql).run(...(adapted.params as never[]));
      return { rowCount: res.changes };
    },
  };
}

function normalizePgRow<T>(row: Record<string, unknown>): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    out[k] = v instanceof Date ? v.toISOString() : v;
  }
  return out as T;
}

function makePgClient(client: Pool | PoolClient): DbClient {
  return {
    async query<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const res = await client.query(sql, params);
      return res.rows.map((r) => normalizePgRow<T>(r as Record<string, unknown>));
    },
    async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
      const res = await client.query(sql, params);
      return res.rows[0] ? normalizePgRow<T>(res.rows[0] as Record<string, unknown>) : null;
    },
    async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
      const res = await client.query(sql, params);
      return { rowCount: res.rowCount ?? 0 };
    },
  };
}

export async function ensureDbInitialized(): Promise<void> {
  if (!globalForDb.__examhubDbInitPromise) {
    globalForDb.__examhubDbInitPromise = (async () => {
      if (isPostgresMode()) {
        const pool = await getPgPool();
        await pool.query("SELECT 1");
      } else {
        if (process.env.VERCEL) {
          throw new Error(
            "Chưa cấu hình biến môi trường DATABASE_URL trên Vercel (cần chuỗi PostgreSQL / Supabase)."
          );
        }
        const db = getSqliteInstance();
        const schemaPath = path.join(process.cwd(), "src", "lib", "db", "sqlite-schema.sql");
        const schemaSql = fs.readFileSync(schemaPath, "utf-8");
        db.exec(schemaSql);
      }
    })().catch((err) => {
      globalForDb.__examhubDbInitPromise = undefined;
      throw err;
    });
  }
  return globalForDb.__examhubDbInitPromise;
}

function isMutatingSql(sql: string): boolean {
  const trimmed = sql.trimStart();
  if (/^select\b/i.test(trimmed)) return false;
  return /\b(insert|update|delete|truncate|alter|create|drop)\b/i.test(trimmed);
}

function makeTxClient(inner: DbClient, pendingSql: string[]): DbClient {
  return {
    async query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]> {
      const rows = await inner.query<T>(sql, params);
      if (isMutatingSql(sql)) pendingSql.push(sql);
      return rows;
    },
    async queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null> {
      const row = await inner.queryOne<T>(sql, params);
      if (isMutatingSql(sql)) pendingSql.push(sql);
      return row;
    },
    async execute(sql: string, params?: unknown[]): Promise<{ rowCount: number }> {
      const res = await inner.execute(sql, params);
      pendingSql.push(sql);
      return res;
    },
  };
}

function isTransientPgError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /Connection terminated|ECONNRESET|ETIMEDOUT|timeout|Client has encountered a connection error|EMAXCONNSESSION|max clients reached/i.test(msg);
}

async function runPgWithRetry<R>(fn: (client: DbClient) => Promise<R>): Promise<R> {
  try {
    return await fn(makePgClient(await getPgPool()));
  } catch (err) {
    if (!isTransientPgError(err)) throw err;
    globalForDb.__examhubDbInitPromise = undefined;
    return await fn(makePgClient(await getPgPool()));
  }
}

export async function query<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  await ensureDbInitialized();
  const res = isPostgresMode()
    ? await runPgWithRetry((c) => c.query<T>(sql, params))
    : await makeSqliteClient(getSqliteInstance()).query<T>(sql, params);
  if (isMutatingSql(sql)) invalidateCacheForSql(sql);
  return res;
}

export async function queryOne<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T | null> {
  await ensureDbInitialized();
  const res = isPostgresMode()
    ? await runPgWithRetry((c) => c.queryOne<T>(sql, params))
    : await makeSqliteClient(getSqliteInstance()).queryOne<T>(sql, params);
  if (isMutatingSql(sql)) invalidateCacheForSql(sql);
  return res;
}

export async function execute(
  sql: string,
  params: unknown[] = []
): Promise<{ rowCount: number }> {
  await ensureDbInitialized();
  const res = isPostgresMode()
    ? await runPgWithRetry((c) => c.execute(sql, params))
    : await makeSqliteClient(getSqliteInstance()).execute(sql, params);
  invalidateCacheForSql(sql);
  return res;
}

export async function withTransaction<T>(fn: (tx: DbClient) => Promise<T>): Promise<T> {
  await ensureDbInitialized();
  const pendingInvalidations: string[] = [];
  if (isPostgresMode()) {
    const pool = await getPgPool();
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(makeTxClient(makePgClient(client), pendingInvalidations));
      await client.query("COMMIT");
      for (const sql of pendingInvalidations) invalidateCacheForSql(sql);
      return result;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }

  // Serialize SQLite transactions via promise mutex queue so async awaits inside fn never interleave
  const prev = globalForDb.__examhubSqliteMutex ?? Promise.resolve();
  let release!: () => void;
  globalForDb.__examhubSqliteMutex = new Promise<void>((resolve) => {
    release = resolve;
  });
  await prev;

  const db = getSqliteInstance();
  try {
    db.exec("BEGIN IMMEDIATE");
    const result = await fn(makeTxClient(makeSqliteClient(db), pendingInvalidations));
    db.exec("COMMIT");
    for (const sql of pendingInvalidations) invalidateCacheForSql(sql);
    return result;
  } catch (err) {
    try {
      db.exec("ROLLBACK");
    } catch {
      // ignore rollback error
    }
    throw err;
  } finally {
    release();
  }
}

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function toBool(value: unknown): boolean {
  return value === true || value === 1 || value === "1" || value === "true";
}

export function parseJson<T>(value: unknown, fallback: T): T {
  if (value === null || value === undefined) return fallback;
  if (isPostgresMode()) {
    return value as T;
  }
  if (value === "") return fallback;
  if (typeof value === "string") {
    try {
      return JSON.parse(value) as T;
    } catch {
      if (fallback === null || typeof fallback === "string") {
        return value as T;
      }
      return fallback;
    }
  }
  return value as T;
}

export function toJsonParam(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return JSON.stringify(value);
}
