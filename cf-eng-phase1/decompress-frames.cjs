// Decompress a DSH session archive: concatenated independent zstd frames.
// Usage: node decompress-frames.cjs <in.zstd> <out.jsonl>
const fs = require('fs');
const zlib = require('zlib');

const [src, out] = process.argv.slice(2);
const buf = fs.readFileSync(src);
const MAGIC = Buffer.from([0x28, 0xb5, 0x2f, 0xfd]);

// collect candidate frame-start offsets
const starts = [];
let idx = 0;
while (true) {
  const p = buf.indexOf(MAGIC, idx);
  if (p < 0) break;
  starts.push(p);
  idx = p + 4;
}

let done = 0;
const parts = [];
for (let i = 0; i < starts.length; i++) {
  const start = starts[i];
  if (start < done) continue; // inside an already-consumed frame
  let ok = false;
  for (let j = i + 1; j <= starts.length; j++) {
    const end = j < starts.length ? starts[j] : buf.length;
    if (end <= start) continue;
    try {
      const data = zlib.zstdDecompressSync(buf.subarray(start, end));
      parts.push(data);
      done = end;
      ok = true;
      break;
    } catch (e) {
      // likely a false-positive magic inside compressed data; try a later end
    }
  }
  if (!ok) {
    // skip a false positive
    continue;
  }
}

const all = Buffer.concat(parts);
fs.writeFileSync(out, all);
console.log(JSON.stringify({ src, frames: parts.length, bytes: all.length, tail: all.length > 0 ? all.subarray(all.length - 40).toString() : '' }));
