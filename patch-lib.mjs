import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const BOOT_START = '/*==kimi-power-menu:start==*/';
export const BOOT_END = '/*==kimi-power-menu:end==*/';

export const DEFAULT_DESKTOP_DIST = 'D:/Agents/Kimi Code/resources/desktop-dist';
export const DEFAULT_ASAR = 'D:/Agents/Kimi Code/resources/app.asar';

const PRELOAD_RE = /([A-Za-z_$][\w$]*)=\{sessionLinksSupported:process\.argv\.includes\(`--kimi-session-links`\),/;
const PRELOAD_INSERT_RE = /powerMenu:t=>\{(?:[A-Za-z_$][\w$]*\.)?ipcRenderer\.send\(`kimi:power-menu`,[^)]*\)\},/;

function electronVarFor(text) {
  const m = text.match(/([A-Za-z_$][\w$]*)\.ipcRenderer\.(?:invoke|send)\(/);
  return m ? m[1] : null;
}
const LIFECYCLE_RE = /([A-Za-z_$][\w$]*)\.ipcMain\.on\([\w$.]*\.hideWindow,t=>\{[\s\S]*?hide-window`[\s\S]*?\}\),/;
const LIFECYCLE_INSERT_RE = /[A-Za-z_$][\w$]*\.ipcMain\.on\(`kimi:power-menu`,\([^)]*\)=>\{[\s\S]*?\}\),/;
const POWER_CHANNEL = 'kimi:power-menu';

function restartChainFor(text) {
  const m = text.match(/case\s*`restart-app`\s*:\s*([\s\S]*?);\s*return/);
  return m ? m[1].trim() : null;
}

function lifecycleInsertFor(text) {
  const m = text.match(LIFECYCLE_RE);
  if (!m) return null;
  const mod = m[1];
  const chain = restartChainFor(text);
  if (!chain) return null;
  return `${mod}.ipcMain.on(\`kimi:power-menu\`,(ev,act)=>{if(!${mod}.BrowserWindow.fromWebContents(ev.sender))return;act===\`restart\`?(${chain}):act===\`quit\`&&${mod}.app.quit()}),`;
}

export function sha256hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

/* ---------- paths ---------- */

export function candidateDesktopDists(env = process.env) {
  const list = [];
  if (env.KIMI_DESKTOP_DIST) list.push(env.KIMI_DESKTOP_DIST);
  list.push(DEFAULT_DESKTOP_DIST);
  for (const base of ['C:', 'D:', 'E:', 'F:']) {
    list.push(path.join(base + '\\', 'Agents', 'Kimi Code', 'resources', 'desktop-dist'));
    list.push(path.join(base + '\\', 'Kimi Code', 'resources', 'desktop-dist'));
    list.push(path.join(base + '\\', 'Program Files', 'Kimi Code', 'resources', 'desktop-dist'));
  }
  if (env.LOCALAPPDATA) list.push(path.join(env.LOCALAPPDATA, 'Programs', 'Kimi Code', 'resources', 'desktop-dist'));
  list.push(path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'Kimi Code', 'resources', 'desktop-dist'));
  return [...new Set(list)];
}

export function desktopDistPath(env = process.env) {
  if (env.KIMI_DESKTOP_DIST) return env.KIMI_DESKTOP_DIST;
  for (const p of candidateDesktopDists(env)) {
    try { if (fs.existsSync(path.join(p, 'boot.js'))) return p; } catch (e) {}
  }
  return DEFAULT_DESKTOP_DIST;
}

export function candidateAsarPaths(env = process.env) {
  const list = [];
  if (env.KIMI_POWER_ASAR) list.push(env.KIMI_POWER_ASAR);
  list.push(DEFAULT_ASAR);
  for (const base of ['C:', 'D:', 'E:', 'F:']) {
    list.push(path.join(base + '\\', 'Agents', 'Kimi Code', 'resources', 'app.asar'));
    list.push(path.join(base + '\\', 'Kimi Code', 'resources', 'app.asar'));
    list.push(path.join(base + '\\', 'Program Files', 'Kimi Code', 'resources', 'app.asar'));
  }
  if (env.LOCALAPPDATA) list.push(path.join(env.LOCALAPPDATA, 'Programs', 'Kimi Code', 'resources', 'app.asar'));
  list.push(path.join(os.homedir(), 'AppData', 'Local', 'Programs', 'Kimi Code', 'resources', 'app.asar'));
  return [...new Set(list)];
}

export function asarPath(env = process.env) {
  if (env.KIMI_POWER_ASAR) return env.KIMI_POWER_ASAR;
  for (const p of candidateAsarPaths(env)) {
    try { if (fs.existsSync(p)) return p; } catch (e) {}
  }
  return DEFAULT_ASAR;
}

export function backupPaths(env = process.env) {
  const dir = env.KIMI_POWER_BACKUP || path.join(os.homedir(), '.kimi-code', 'kimi-power-menu-backup');
  return {
    dir,
    boot: path.join(dir, 'boot.js'),
    bootMeta: path.join(dir, 'boot.json'),
    asar: path.join(dir, 'app.asar'),
    asarMeta: path.join(dir, 'app.asar.json'),
  };
}

/* ---------- boot.js patch ---------- */

export function stripBootPatch(content) {
  const re = /\r?\n?\/\*==kimi-power-menu:start==\*\/[\s\S]*?\/\*==kimi-power-menu:end==\*\/\r?\n?/g;
  return content.replace(re, '');
}

export function hasBootPatch(content) {
  return content.includes(BOOT_START) && content.includes(BOOT_END);
}

export function buildBootBlock(sourceJs) {
  new Function(sourceJs);
  return `${BOOT_START}\n${sourceJs.trimEnd()}\n${BOOT_END}\n`;
}

export function applyBootPatch(content, sourceJs) {
  const stripped = stripBootPatch(content).replace(/\s*$/, '');
  return stripped + '\n' + buildBootBlock(sourceJs);
}

/* ---------- asar parsing / rebuilding ---------- */

export function parseAsar(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 16) throw new Error('不是有效的 app.asar 文件');
  const headerSize = buf.readUInt32LE(12);
  if (headerSize <= 0 || 16 + headerSize > buf.length) throw new Error('app.asar header 长度异常');
  const header = JSON.parse(buf.subarray(16, 16 + headerSize).toString('utf8'));
  const pad = (4 - (headerSize % 4)) % 4;
  return { header, headerSize, base: 16 + headerSize + pad };
}

export function serializeAsarHeader(header) {
  const str = Buffer.from(JSON.stringify(header), 'utf8');
  const paddedLen = (4 + str.length + 3) & ~3;
  const headerBuf = Buffer.alloc(4 + paddedLen);
  headerBuf.writeUInt32LE(paddedLen, 0);
  headerBuf.writeUInt32LE(str.length, 4);
  str.copy(headerBuf, 8);
  const sizeBuf = Buffer.alloc(8);
  sizeBuf.writeUInt32LE(4, 0);
  sizeBuf.writeUInt32LE(headerBuf.length, 4);
  return Buffer.concat([sizeBuf, headerBuf]);
}

export function getEntry(header, p) {
  let node = header;
  for (const part of p.split('/')) {
    if (!node || !node.files || !node.files[part]) return null;
    node = node.files[part];
  }
  return node;
}

export function readAsarText(buf, p) {
  const info = parseAsar(buf);
  const e = getEntry(info.header, p);
  if (!e || e.files || e.unpacked || e.offset === undefined) return null;
  const start = info.base + Number(e.offset);
  return buf.subarray(start, start + Number(e.size)).toString('utf8');
}

export function computeIntegrity(content, blockSize) {
  const bs = blockSize || 4194304;
  const hash = sha256hex(content);
  const blocks = [];
  for (let off = 0; off < content.length; off += bs) {
    blocks.push(sha256hex(content.subarray(off, Math.min(off + bs, content.length))));
  }
  return { algorithm: 'SHA256', hash, blockSize: bs, blocks };
}

// Rewrite changed files by appending them at the end of the data region. All
// untouched files keep their original offsets and bytes, so a running Kimi Code
// (which caches the old asar header in memory) keeps reading valid data until
// it restarts and picks up the new header.
export function rebuildAsarWithEdits(buf, edits) {
  const info = parseAsar(buf);
  const header = info.header;
  const dataRegion = buf.subarray(info.base);
  const chunks = [];
  let pos = dataRegion.length;
  for (const [p, text] of edits) {
    const e = getEntry(header, p);
    if (!e || e.files || e.unpacked || e.offset === undefined) throw new Error('app.asar 内找不到 ' + p);
    const content = Buffer.from(text, 'utf8');
    e.offset = String(pos);
    e.size = content.length;
    if (e.integrity) e.integrity = computeIntegrity(content, e.integrity.blockSize);
    chunks.push(content);
    pos += content.length;
  }
  return Buffer.concat([serializeAsarHeader(header), dataRegion, ...chunks]);
}

function scanTargets(buf) {
  const info = parseAsar(buf);
  const outNode = getEntry(info.header, 'out');
  const names = outNode && outNode.files ? Object.keys(outNode.files) : [];
  const res = { preload: null, lifecycle: null };
  for (const name of names) {
    const e = outNode.files[name];
    if (!e || e.files || e.unpacked || e.offset === undefined || !/\.cjs$/.test(name)) continue;
    const start = info.base + Number(e.offset);
    const text = buf.subarray(start, start + Number(e.size)).toString('utf8');
    if (PRELOAD_RE.test(text) || PRELOAD_INSERT_RE.test(text)) {
      res.preload = { path: 'out/' + name, text, patched: text.includes(POWER_CHANNEL) };
    }
    if (LIFECYCLE_RE.test(text) || LIFECYCLE_INSERT_RE.test(text)) {
      res.lifecycle = { path: 'out/' + name, text, patched: text.includes(POWER_CHANNEL) };
    }
  }
  return res;
}

export function asarState(buf) {
  let t;
  try {
    t = scanTargets(buf);
  } catch (e) {
    return { state: 'unknown', error: String((e && e.message) || e) };
  }
  if (!t.preload || !t.lifecycle) return { state: 'unknown', targets: t };
  if (t.preload.patched && t.lifecycle.patched) return { state: 'patched', targets: t };
  if (!t.preload.patched && !t.lifecycle.patched) return { state: 'original', targets: t };
  return { state: 'partial', targets: t };
}

function syntaxCheck(label, text) {
  const tmp = path.join(os.tmpdir(), `kpm-check-${process.pid}-${label}.cjs`);
  fs.writeFileSync(tmp, text, 'utf8');
  try {
    execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' });
  } catch (e) {
    throw new Error(`${label} 语法校验失败，未做任何修改: ${String(e.stderr || e.message).slice(0, 300)}`);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

export function applyAsarPatch(buf) {
  const st = asarState(buf);
  if (st.state === 'patched') return { buf, changed: false };
  if (st.state !== 'original') {
    throw new Error('未找到可识别的 preload / 生命周期代码，当前 Kimi Code 版本可能不兼容（state=' + st.state + '），未做任何修改');
  }
  const elVar = electronVarFor(st.targets.preload.text);
  if (!elVar) {
    throw new Error('未找到 preload 里的 electron 模块别名（*.ipcRenderer），当前 Kimi Code 版本可能不兼容，未做任何修改');
  }
  const preInsert = `powerMenu:t=>{${elVar}.ipcRenderer.send(\`kimi:power-menu\`,t)},`;
  const lifeInsert = lifecycleInsertFor(st.targets.lifecycle.text);
  if (!lifeInsert) {
    throw new Error('未找到可识别的生命周期锚点（hideWindow / hide-window），当前 Kimi Code 版本可能不兼容，未做任何修改');
  }
  const edits = new Map();
  edits.set(st.targets.preload.path, st.targets.preload.text.replace(PRELOAD_RE, (m) => m.replace('={', '={' + preInsert)));
  edits.set(st.targets.lifecycle.path, st.targets.lifecycle.text.replace(LIFECYCLE_RE, (m) => m + lifeInsert));
  for (const [p, text] of edits) syntaxCheck(path.basename(p), text);
  return { buf: rebuildAsarWithEdits(buf, edits), changed: true, files: [...edits.keys()] };
}

export function restoreAsarPatch(buf) {
  const st = asarState(buf);
  if (st.state === 'original') return { buf, changed: false };
  if (st.state !== 'patched' && st.state !== 'partial') {
    throw new Error('当前 app.asar 状态无法识别，无法反向还原（state=' + st.state + '）');
  }
  const edits = new Map();
  if (st.targets.preload && st.targets.preload.patched) {
    edits.set(st.targets.preload.path, st.targets.preload.text.replace(PRELOAD_INSERT_RE, ''));
  }
  if (st.targets.lifecycle && st.targets.lifecycle.patched) {
    edits.set(st.targets.lifecycle.path, st.targets.lifecycle.text.replace(LIFECYCLE_INSERT_RE, ''));
  }
  for (const [p, text] of edits) syntaxCheck(path.basename(p), text);
  return { buf: rebuildAsarWithEdits(buf, edits), changed: true, files: [...edits.keys()] };
}

/* ---------- backup ---------- */

export function ensureBootBackup(bootFile, env = process.env) {
  const { dir, boot, bootMeta } = backupPaths(env);
  const current = fs.readFileSync(bootFile);
  if (fs.existsSync(boot)) return { created: false, file: boot };
  if (hasBootPatch(current.toString('utf8'))) return { created: false, file: null, skipped: 'already patched without backup' };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(boot, current);
  fs.writeFileSync(bootMeta, JSON.stringify({ source: bootFile, sha256: sha256hex(current), at: new Date().toISOString() }, null, 2), 'utf8');
  return { created: true, file: boot };
}

export function ensureAsarBackup(asarFile, buf, env = process.env) {
  const { dir, asar, asarMeta } = backupPaths(env);
  const currentHash = sha256hex(buf);
  const st = asarState(buf);
  fs.mkdirSync(dir, { recursive: true });
  if (fs.existsSync(asar)) {
    const backupHash = sha256hex(fs.readFileSync(asar));
    if (st.state === 'original' && backupHash !== currentHash) {
      const archived = path.join(dir, `app.asar.bak-${backupHash.slice(0, 8)}`);
      if (!fs.existsSync(archived)) fs.copyFileSync(asar, archived);
      fs.writeFileSync(asar, buf);
      fs.writeFileSync(asarMeta, JSON.stringify({ source: asarFile, sha256: currentHash, at: new Date().toISOString(), archivedBackup: archived }, null, 2), 'utf8');
      return { created: true, file: asar, refreshed: true };
    }
    return { created: false, file: asar };
  }
  // No backup yet: if the current asar is already patched, recover the
  // original bytes by reversing our own edit before storing the backup.
  let originalBuf = buf;
  if (st.state === 'patched' || st.state === 'partial') {
    originalBuf = restoreAsarPatch(buf).buf;
  }
  fs.writeFileSync(asar, originalBuf);
  fs.writeFileSync(asarMeta, JSON.stringify({ source: asarFile, sha256: sha256hex(originalBuf), at: new Date().toISOString(), recoveredFromPatched: originalBuf !== buf }, null, 2), 'utf8');
  return { created: true, file: asar };
}
