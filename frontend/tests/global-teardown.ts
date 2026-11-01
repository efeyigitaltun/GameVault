import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export default function teardown() {
  const schema = process.env.GAMEVAULT_E2E_SCHEMA;
  if (!schema || !/^test_gamevault_[a-f0-9]{32}$/.test(schema)) throw new Error('Invalid browser test schema.');
  const python = fileURLToPath(new URL(process.platform === 'win32' ? '../../backend/.venv/Scripts/python.exe' : '../../backend/.venv/bin/python', import.meta.url));
  execFileSync(python, ['-m', 'app.e2e_server', 'cleanup', schema], { cwd: fileURLToPath(new URL('../../backend', import.meta.url)), stdio: 'inherit' });
}
