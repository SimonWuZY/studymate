import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const serverDir = path.join(rootDir, 'server');
const node = process.execPath;

const backend = spawn(node, [path.join(serverDir, 'node_modules/tsx/dist/cli.mjs'), 'watch', 'src/local.ts'], {
  cwd: serverDir,
  env: process.env,
  stdio: 'inherit',
});
const frontend = spawn(node, [path.join(rootDir, 'node_modules/expo/bin/cli'), 'start', ...process.argv.slice(2)], {
  cwd: rootDir,
  env: process.env,
  stdio: 'inherit',
});

const children = [backend, frontend];
let stopping = false;
let exitCode = 0;

function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  exitCode = code;
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
  }
  const forceExit = setTimeout(() => process.exit(exitCode), 3000);
  forceExit.unref();
}

for (const child of children) {
  child.on('error', (error) => {
    console.error('本地服务启动失败：', error);
    stop(1);
  });
  child.on('exit', (code, signal) => {
    if (!stopping) stop(code ?? (signal ? 0 : 1));
    if (stopping && children.every((item) => item.exitCode !== null || item.signalCode !== null)) {
      process.exit(exitCode);
    }
  });
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
