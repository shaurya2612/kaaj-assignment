/** The integration-test database: same server as DATABASE_URL, database name `lender_match_test`. */
export function testDatabaseUrl(): string {
  const base = process.env.DATABASE_URL;
  if (!base) throw new Error('DATABASE_URL is not set; copy .env.example to .env and run `pnpm infra:up`');
  const url = new URL(base);
  url.pathname = '/lender_match_test';
  return url.toString();
}
