// Runs the real app against a throwaway SQLite file and a temporary uploads folder.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export async function startApi() {
  const originalCwd = process.cwd();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tradelog-test-'));

  process.env.DATABASE_URL = `file:${path.join(tmpDir, 'test.db').replace(/\\/g, '/')}`;
  process.env.JWT_SECRET = 'test-only-secret';
  process.env.PUBLIC_BASE_URL = '';

  execFileSync(
    process.execPath,
    [path.join(serverDir, 'node_modules', 'prisma', 'build', 'index.js'), 'migrate', 'deploy'],
    { cwd: serverDir, env: process.env, stdio: 'pipe' },
  );

  // uploads/ is resolved from the working directory
  process.chdir(tmpDir);

  const { default: app } = await import('../src/app.js');
  const { prisma } = await import('../src/prismaClient.js');
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  return {
    tmpDir,
    prisma,
    baseUrl: `http://127.0.0.1:${server.address().port}`,
    async stop() {
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
      await prisma.$disconnect();
      process.chdir(originalCwd);
      fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}
