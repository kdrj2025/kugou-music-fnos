'use strict';
const fs = require('node:fs');
const os = require('node:os');
// Read the NAS release, never the Debian base version or the application's version.
function systemInfo({ readFile = file => fs.readFileSync(file, 'utf8'), machine = os.machine() } = {}) {
  let version = 'unknown-version';
  for (const file of ['/usr/trim/etc/version', '/etc/trim_version']) {
    try {
      const raw = readFile(file).trim();
      if (/^v?\d+\.\d+\.\d+(?:[.-][a-zA-Z0-9]+)*$/.test(raw)) { version = raw.replace(/^v/, ''); break; }
    } catch { /* A local preview or older NAS may not expose a release file. */ }
  }
  const architecture = ({ x64: 'x86_64', amd64: 'x86_64', x86_64: 'x86_64', aarch64: 'ARM64', arm64: 'ARM64' })[machine]
    || (/^[a-zA-Z0-9_-]{1,30}$/.test(machine) ? machine : 'unknown-arch');
  return { version, architecture };
}
function logFilename(date, system = systemInfo()) { return `fnOS-${system.version}-${system.architecture}-${date}.log`; }
module.exports = { systemInfo, logFilename };
