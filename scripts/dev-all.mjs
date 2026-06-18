// 一键启动所有端：server / miniapp / admin
// 零依赖：仅用 Node 内置 child_process 并发拉起各子工程的 dev 脚本。
// 三端各自独立（非 monorepo），此脚本只负责并发 spawn + 统一前缀输出 + 统一退出。
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// 各端启动配置。miniapp 默认编译到微信小程序（dev:mp-weixin），
// 如需其它平台可改 MINIAPP_PLATFORM 环境变量，如 MINIAPP_PLATFORM=h5。
const platform = process.env.MINIAPP_PLATFORM || 'mp-weixin';
const targets = [
  { name: 'server', cwd: join(root, 'server'), script: 'start:dev', color: '\x1b[36m' },
  { name: 'miniapp', cwd: join(root, 'miniapp'), script: `dev:${platform}`, color: '\x1b[35m' },
  { name: 'admin', cwd: join(root, 'admin'), script: 'dev', color: '\x1b[32m' },
];

const RESET = '\x1b[0m';
const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const children = [];

function prefixWrite(name, color, stream, chunk) {
  const tag = `${color}[${name}]${RESET} `;
  chunk
    .toString()
    .split(/\r?\n/)
    .forEach((line, i, arr) => {
      // 不为末尾空串补前缀
      if (i === arr.length - 1 && line === '') return;
      stream.write(tag + line + '\n');
    });
}

for (const t of targets) {
  const child = spawn(npmCmd, ['run', t.script], { cwd: t.cwd, shell: process.platform === 'win32' });
  children.push(child);
  process.stdout.write(`${t.color}[${t.name}]${RESET} starting: npm run ${t.script} (cwd: ${t.cwd})\n`);
  child.stdout.on('data', (c) => prefixWrite(t.name, t.color, process.stdout, c));
  child.stderr.on('data', (c) => prefixWrite(t.name, t.color, process.stderr, c));
  child.on('exit', (code) => {
    process.stdout.write(`${t.color}[${t.name}]${RESET} exited with code ${code}\n`);
    shutdown();
  });
}

let shuttingDown = false;
function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const c of children) {
    if (!c.killed) c.kill('SIGTERM');
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
