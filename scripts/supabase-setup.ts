import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";

function loadEnvFileIfPresent(filename: string) {
  const filePath = path.join(process.cwd(), filename);
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, "utf-8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  loadEnvFileIfPresent(".env.local");
  loadEnvFileIfPresent(".env");

  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl || (!dbUrl.startsWith("postgres://") && !dbUrl.startsWith("postgresql://"))) {
    console.error(
      "Thiếu DATABASE_URL PostgreSQL hợp lệ trong .env.local hoặc .env.\n" +
        "Ví dụ: DATABASE_URL=postgresql://postgres.<ref>:<password>@aws-0-ap-southeast-1.pooler.supabase.com:5432/postgres"
    );
    process.exitCode = 1;
    return;
  }

  const isLocal = dbUrl.includes("localhost") || dbUrl.includes("127.0.0.1");
  const pool = new Pool({
    connectionString: dbUrl,
    ...(isLocal ? {} : { ssl: { rejectUnauthorized: false } }),
  });

  try {
    console.log("Đang kết nối tới Supabase PostgreSQL...");
    await pool.query("SELECT 1");

    const migrations = [
      "supabase/migrations/0001_initial_schema.sql",
      "supabase/migrations/0002_rls_policies.sql",
      "supabase/migrations/0003_storage_buckets.sql",
      "supabase/seed.sql",
    ];

    for (const rel of migrations) {
      const fullPath = path.join(process.cwd(), rel);
      const sql = fs.readFileSync(fullPath, "utf-8");
      try {
        await pool.query(sql);
        console.log(`  OK: Đã chạy ${rel}`);
      } catch (err) {
        if (rel.includes("0003_storage_buckets")) {
          console.warn(
            `  Bỏ qua cảnh báo ở ${rel} (có thể bucket/policy đã tồn tại hoặc thiếu quyền storage schema):`,
            err instanceof Error ? err.message : err
          );
        } else {
          throw err;
        }
      }
    }

    const { runSeed } = await import("../src/lib/db/seed");
    const countRes = await pool.query(`SELECT COUNT(*) AS c FROM public.profiles`);
    const count = Number(countRes.rows[0]?.c ?? 0);
    if (count === 0) {
      console.log("Đang khởi tạo dữ liệu mẫu ban đầu lên Supabase...");
      await runSeed();
    } else {
      console.log(`Đã có ${count} tài khoản trên Supabase (bỏ qua seed đè dữ liệu).`);
    }

    console.log("Hoàn tất liên kết & khởi tạo cơ sở dữ liệu Supabase!");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error("Lỗi thiết lập Supabase:", err);
  process.exitCode = 1;
});
