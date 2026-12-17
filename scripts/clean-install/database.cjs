/** Run from the repository root, against a temporary Supabase project only. */
const { Client } = require("pg");
const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: wait } = require("node:timers/promises");

const [command, ...args] = process.argv.slice(2);
const folder = path.resolve("supabase/migrations");
const env = process.env;
let db;

function check(condition, message) {
  if (!condition) throw new Error(message);
}

async function main() {
  check(["status", "init", "auth", "roles", "migrate", "results"].includes(command),
    "Допустимы status, init, auth, roles, migrate, results.");
  const ref = env.DEMO_PROJECT_REF || "";
  const host = env.DEMO_POOLER_HOST || "";
  check(/^[a-z0-9]{20}$/.test(ref) && /^[a-z0-9-]+\.pooler\.supabase\.com$/.test(host),
    "Проверьте DEMO_PROJECT_REF и DEMO_POOLER_HOST для Session pooler.");
  check(env.DEMO_DB_PASSWORD && env.DEMO_CA_FILE, "Нужны DEMO_DB_PASSWORD и DEMO_CA_FILE.");
  if (["init", "roles", "migrate"].includes(command)) {
    check(env.CONFIRM_TEMP_PROJECT === ref, "Подтвердите ID временного проекта в CONFIRM_TEMP_PROJECT.");
  }
  const files = fs.readdirSync(folder).filter(f => f.endsWith(".sql")).sort();
  check(files.length === 22, "Ожидаются 22 миграции из версии 2b843d4.");
  db = new Client({
    host, port: 5432, database: "postgres", user: "postgres." + ref,
    password: env.DEMO_DB_PASSWORD, connectionTimeoutMillis: 15000,
    ssl: { rejectUnauthorized: true, ca: fs.readFileSync(env.DEMO_CA_FILE, "utf8") }
  });
  await db.connect();
  console.log("Supabase /", ref);
  const rows = async sql => (await db.query(sql)).rows;
  const tables = async () => (await rows("select tablename from pg_tables where schemaname='public' order by 1")).map(t => t.tablename);
  const users = async () => Number((await rows("select count(*) n from auth.users"))[0].n);
  const profiles = () => rows("select email, role from public.profiles order by email");
  async function migrate(start, end) {
    for (const file of files.slice(start, end)) {
      // Separate commits are required for new enum values.
      await db.query(fs.readFileSync(path.join(folder, file), "utf8"));
      console.log("✓", file);
    }
  }

  if (command === "status") {
    console.log("public:", (await tables()).join(", ") || "0 tables", "Auth:", await users());
  } else if (command === "init") {
    check(!(await tables()).length && await users() === 0, "Нужен пустой проект без таблиц public и пользователей.");
    await migrate(0, 2);
    console.log(await tables());
  } else if (command === "auth") {
    let count = -1;
    for (let i = 0; i < 180; i++) {
      const current = await users();
      if (current !== count) {
        count = current;
        console.log("Auth:", count);
        console.table(await profiles());
      }
      if (count === 3) return;
      await wait(1000);
    }
    throw new Error("Проверьте пользователей Auth и повторите команду auth.");
  } else if (command === "results") {
    console.log(await tables());
    console.table(await profiles());
    console.table(await rows("select apartment, rent_amount from public.deals order by apartment"));
  } else {
    const people = await profiles();
    const igor = "igor.petrof@example.com";
    check(await users() === 3 && people.length === 3 &&
      people.some(p => p.email === "anna.smirnova@example.com" && p.role === "tenant") &&
      people.some(p => p.email === igor) &&
      people.every(p => p.email === igor || p.role === "tenant"),
      "Проверьте три тестовых профиля из README.");
    if (command === "roles") {
      const result = await db.query("update public.profiles set role='landlord' where email=$1", [igor]);
      check(result.rowCount === 1, "Не найден профиль Игоря.");
      console.table(await profiles());
    } else {
      check(people.some(p => p.email === igor && p.role === "landlord"), "Сначала выполните roles.");
      check(["2 12", "12 22"].includes(args.join(" ")), "Используйте migrate 2 12 или migrate 12 22.");
      await migrate(...args.map(Number));
    }
  }
}

main().catch(error => {
  console.error(error.code ? "Ошибка подключения или SQL, код " + error.code : error.message);
  process.exitCode = 1;
}).finally(() => db?.end());
