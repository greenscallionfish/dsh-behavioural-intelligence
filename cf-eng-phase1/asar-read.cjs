// Minimal asar file reader. Usage: node asar-read.cjs <app.asar> <inner/path> [outfile]
const fs = require('fs');
const [appPath, inner, outFile] = process.argv.slice(2);
const fd = fs.openSync(appPath, 'r');
const head = Buffer.alloc(16);
fs.readSync(fd, head, 0, 16, 0);
const headerSize = head.readUInt32LE(4);
const jsonLen = headerSize; // header JSON starts at offset 8
const headerBuf = Buffer.alloc(jsonLen);
fs.readSync(fd, headerBuf, 0, jsonLen, 8);
const header = JSON.parse(headerBuf.toString('utf8'));
const dataStart = 8 + headerSize;
let node = header.files;
const parts = inner.split('/');
for (const p of parts) {
  if (!node[p]) { console.error('NOT FOUND at ' + p + ' in ' + parts.join('/')); process.exit(2); }
  node = node[p];
  if (node.files && p !== parts[parts.length - 1]) node = node.files;
  if (p === parts[parts.length - 1] && node.files) { console.error('path is a directory'); process.exit(2); }
}
// navigate nested: entry may be file entry
let entry = header.files;
for (const p of parts) { entry = entry[p]; if (entry.files) entry = entry.files; }
const size = entry.size;
const offset = Number(entry.offset);
const buf = Buffer.alloc(size);
fs.readSync(fd, buf, 0, size, dataStart + offset);
fs.closeSync(fd);
if (outFile) { fs.writeFileSync(outFile, buf); console.log('wrote', outFile, size, 'bytes'); }
else process.stdout.write(buf);
