// Install kimi-power-menu into Kimi Code desktop: boot.js block + app.asar main-process patch.
// Usage: node install.mjs [--dry-run]
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  applyBootPatch, stripBootPatch, hasBootPatch, buildBootBlock,
  desktopDistPath, asarPath, backupPaths, sha256hex,
  ensureBootBackup, ensureAsarBackup, asarState, applyAsarPatch,
} from './patch-lib.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const DRY = process.argv.includes('--dry-run')

const dist = desktopDistPath()
const bootFile = path.join(dist, 'boot.js')
const asarFile = asarPath()

if (!fs.existsSync(bootFile)) {
  console.error('找不到 boot.js：' + bootFile + '（可用 KIMI_DESKTOP_DIST 指定）')
  process.exit(1)
}
if (!fs.existsSync(asarFile)) {
  console.error('找不到 app.asar：' + asarFile + '（可用 KIMI_POWER_ASAR 指定）')
  process.exit(1)
}

const source = fs.readFileSync(path.join(HERE, 'src/power-menu.js'), 'utf8')
const bootBefore = fs.readFileSync(bootFile, 'utf8')
const bootAfter = applyBootPatch(bootBefore, source)

// Syntax check the combined boot.js before touching anything.
const tmpBoot = path.join(os.tmpdir(), `kimi-power-menu-check-${process.pid}.js`)
fs.writeFileSync(tmpBoot, bootAfter, 'utf8')
try {
  execFileSync(process.execPath, ['--check', tmpBoot], { stdio: 'pipe' })
} catch (e) {
  fs.rmSync(tmpBoot, { force: true })
  console.error('boot.js 语法校验失败，未做任何修改：')
  console.error(String(e.stderr || e.message))
  process.exit(1)
}
fs.rmSync(tmpBoot, { force: true })

const asarBefore = fs.readFileSync(asarFile)
const stBefore = asarState(asarBefore)
if (stBefore.state === 'unknown') {
  console.error('未找到可识别的 preload / 生命周期代码，当前 Kimi Code 版本可能不兼容（state=unknown），未做任何修改。')
  process.exit(1)
}
let asarAfter = asarBefore
let asarChanged = false
let asarFiles = []
if (stBefore.state === 'original') {
  const res = applyAsarPatch(asarBefore)
  asarAfter = res.buf
  asarChanged = res.changed
  asarFiles = res.files || []
}

const summary = {
  dist,
  bootPath: bootFile,
  bootChanged: bootBefore !== bootAfter,
  bootBytesBefore: Buffer.byteLength(bootBefore, 'utf8'),
  bootBytesAfter: Buffer.byteLength(bootAfter, 'utf8'),
  asarPath: asarFile,
  asarStateBefore: stBefore.state,
  asarChanged,
  asarFiles,
  asarStateAfter: asarState(asarAfter).state,
  backupDir: backupPaths().dir,
}

if (DRY) {
  console.log(JSON.stringify({ dryRun: true, ...summary }, null, 2))
  process.exit(0)
}

if (summary.bootChanged) {
  ensureBootBackup(bootFile)
  fs.writeFileSync(bootFile, bootAfter, 'utf8')
}

if (asarChanged) {
  ensureAsarBackup(asarFile, asarBefore)
  const tmpAsar = asarFile + '.kpm-tmp'
  fs.writeFileSync(tmpAsar, asarAfter)
  try {
    fs.renameSync(tmpAsar, asarFile)
  } catch (e) {
    fs.rmSync(tmpAsar, { force: true })
    try {
      fs.writeFileSync(asarFile, asarAfter)
    } catch (e2) {
      console.error('写入 app.asar 失败（请完全退出 Kimi Code 后重试）：' + e2.message)
      process.exit(1)
    }
  }
}

summary.bootSha256 = sha256hex(fs.readFileSync(bootFile))
summary.asarSha256 = sha256hex(fs.readFileSync(asarFile))
summary.ok = true
console.log(JSON.stringify(summary, null, 2))
