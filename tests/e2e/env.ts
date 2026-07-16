import path from "node:path";

export const E2E_PORT = 3105;
export const E2E_TOKEN = "e2etoken-0123456789abcdef0123456789";
export const E2E_DB_DIR = path.resolve("data/e2e");
export const E2E_DB_URL = `file:${path.resolve("data/e2e/familyhub.db").replace(/\\/g, "/")}`;

export const E2E_ENV = {
  PORT: String(E2E_PORT),
  DATABASE_URL: E2E_DB_URL,
  DATA_DIR: "./data/e2e",
  MOCK_CALENDAR: "1",
  QUOTES_OFFLINE: "1",
  AUTH_SECRET: "e2e-only-secret-not-for-production",
  NEXTAUTH_SECRET: "e2e-only-secret-not-for-production",
  AUTH_TRUST_HOST: "true",
  AUTH_URL: `http://localhost:${E2E_PORT}`,
  ADMIN_EMAIL_1: "e2e@example.com",
};
