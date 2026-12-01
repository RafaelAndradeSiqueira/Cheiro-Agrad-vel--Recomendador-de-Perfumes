import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

export default function globalSetup(): void {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('TEST_DATABASE_URL não definida.');
  execFileSync(
    join(process.cwd(), 'node_modules', '.bin', 'prisma'),
    ['migrate', 'reset', '--force'],
    {
      stdio: 'pipe',
      env: { ...process.env, DATABASE_URL: url, PRISMA_HIDE_UPDATE_MESSAGE: 'true' },
    },
  );
}
