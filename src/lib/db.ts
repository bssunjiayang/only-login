import mysql from "mysql2/promise";

const globalForMysql = globalThis as unknown as {
  mysqlPool?: mysql.Pool;
};

export function getPool() {
  if (!globalForMysql.mysqlPool) {
    globalForMysql.mysqlPool = mysql.createPool({
      host: process.env.MYSQL_HOST ?? "localhost",
      port: Number(process.env.MYSQL_PORT ?? 3306),
      database: process.env.MYSQL_DATABASE ?? "app_db",
      user: process.env.MYSQL_USER ?? "app_user",
      password: process.env.MYSQL_PASSWORD ?? "app_password",
      waitForConnections: true,
      connectionLimit: 10,
      namedPlaceholders: true
    });
  }

  return globalForMysql.mysqlPool;
}
