// Print current install status of kimi-power-menu (boot.js block + app.asar patch).
import fs from 'node:fs'
import path from 'node:path'
import {
  hasBootPatch, desktopDistPath, asarPath, backupPaths, sha256hex, asarState,
} from './patch-lib.mjs'

const dist = desktopDistPath()
const bootFile = path.join(dist, 'boot.js')
const asarFile = asarPath()
const backups = backupPaths()

const out = {
  dist,
  bootPath: bootFile,
  bootExists: fs.existsSync(bootFile),
  bootPatched: false,
  asarPath: asarFile,
  asarExists: fs.existsSync(asarFile),
  asarState: 'missing',
  asarTargets: null,
  backups: {
    dir: backups.dir,
    boot: fs.existsSync(backups.boot),
    asar: fs.existsSync(backups.asar),
  },
}

if (out.bootExists) {
  const text = fs.readFileSync(bootFile, 'utf8')
  out.bootPatched = hasBootPatch(text)
  out.bootSha256 = sha256hex(text)
}
if (out.asarExists) {
  const buf = fs.readFileSync(asarFile)
  const st = asarState(buf)
  out.asarState = st.state
  out.asarTargets = st.targets
    ? {
        preload: st.targets.preload && st.targets.preload.path,
        lifecycle: st.targets.lifecycle && st.targets.lifecycle.path,
      }
    : null
  out.asarSha256 = sha256hex(buf)
}
console.log(JSON.stringify(out, null, 2))
