import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { readJson } from './lib/args.mts';
import { CLIP, PIN, clipOf, clipTag, pinOf, sha256 } from './lib/clip.mts';
import { asset, repository } from './lib/github.mts';

try {
  const pin = pinOf(readJson(PIN));
  if (existsSync(CLIP) && sha256(readFileSync(CLIP)) === pin.sha256) {
    console.log(`fetch-clip: ${clipTag(pin)} present, nothing to do`);
  } else {
    const repo = repository();
    console.log(`fetch-clip: downloading ${clipTag(pin)} …`);
    const bytes = clipOf(pin, (tag, name) => asset(repo, tag, name));
    mkdirSync(dirname(CLIP), { recursive: true });
    writeFileSync(CLIP, bytes);
    console.log(`fetch-clip: ${CLIP}, ${(bytes.length / 1024 / 1024).toFixed(1)} MB, checksum ok`);
  }
} catch (err) {
  console.error(`fetch-clip: ${err.message}`);
  process.exit(1);
}
