// Remove the kimi-power-menu boot.js block and revert the app.asar main-process patch.
// Usage: node restore.mjs [--from-backup]
import fs from 'node:fs'
import path from 'node:path'
import {
  stripBootPatch, desktopDistPath, asarPath, backupPaths, sha256hex,
  asarState, restoreAsarPatch,
} from './patch-lib.mjs'

const FROM_BACKUP = process.argv.includes('--from-backup')
const dist = desktopDistPath()
const bootFile = path.join(dist, 'boot.js')
const asarFile = asarPath()
const backups = backupPaths()

const out = { bootPath: bootFile, bootChanged: false, asarPath: asarFile, asarChanged: false, fromBackup: FROM_BACKUP }

if (fs.existsSync(bootFile)) {
  const cur = fs.readFileSync(bootFile, 'utf8')
  let next = cur
  if (FROM_BACKUP && fs.existsSync(backups.boot)) {
    next = fs.readFileSync(backups.boot, 'utf8')
  } else {
    next = stripBootPatch(cur)
  }
  if (next !== cur) {
    fs.writeFileSync(bootFile, next, 'utf8')
    out.bootChanged = true
    out.bootSha256 = sha256hex(fs.readFileSync(bootFile))
  }
} else {
  out.bootSkipped = 'missing'
}

if (fs.existsSync(asarFile)) {
  const cur = fs.readFileSync(asarFile)
  let next = cur
  if (FROM_BACKUP && fs.existsSync(backups.asar)) {
    next = fs.readFileSync(backups.asar)
  } else {
    const st = asarState(cur)
    if (st.state === 'patched' || st.state === 'partial') next = restoreAsarPatch(cur).buf
  }
  if (!next.equals(cur)) {
    fs.writeFileSync(asarFile, next)
    out.asarChanged = true
    out.asarStateAfter = asarState(fs.readFileSync(asarFile)).state
    out.asarSha256 = sha256hex(fs.readFileSync(asarFile))
  }
} else {
  out.asarSkipped = 'missing'
}

out.ok = true
console.log(JSON.stringify(out, null, 2))
