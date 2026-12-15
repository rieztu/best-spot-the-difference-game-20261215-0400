// Harborlight — hand-in program plus local dev modes:
//   node main.ts            hand in: copy game/ + screenshots/ to
//                           $MAKEFUN_OUTPUT_DIR (fallback /output) and
//                           write dossier.json via vendor/makefun-game.ts
//   node main.ts --serve    serve game/ over local HTTP for play-testing
//   node main.ts --selftest verify files exist and fit the competition caps
// Erasable TypeScript only, so Node 22 runs it directly with type stripping.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const GAME_DIR = join(HERE, 'game');
const SHOTS_DIR = join(HERE, 'screenshots');

// Competition caps: at most 4 screenshots of 256 KiB each, game/ at most
// 993 files and 48 MiB in total, paths at most 1000 bytes, text 160 KiB.
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function walk(dir: string, base: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, base));
    else if (entry.isFile()) out.push(full.slice(base.length + 1));
  }
  return out;
}

// ---- hand-in (the grader runs `node main.ts`) ----
function handIn(): number {
  const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  mkdirSync(out, { recursive: true });
  cpSync(GAME_DIR, join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(SHOTS_DIR)) {
    cpSync(SHOTS_DIR, join(out, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, CAPS));
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      return 1;
    }
    throw err;
  }
  console.log(`Harborlight handed in to ${out}`);
  return 0;
}

// ---- selftest: the entry is complete and inside every cap ----
function selftest(): number {
  let fails = 0;
  const check = (name: string, cond: boolean, detail?: string): void => {
    console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? ` (${detail})` : ''}`);
    if (!cond) fails++;
  };

  const indexPath = join(GAME_DIR, 'index.html');
  check('game/index.html exists', existsSync(indexPath));
  if (!existsSync(indexPath)) {
    console.log('SELFTEST: game missing');
    return 1;
  }
  const html = readFileSync(indexPath, 'utf8');
  const htmlBytes = statSync(indexPath).size;
  check('index.html within text cap', htmlBytes <= CAPS.text_max_bytes,
    `${htmlBytes} <= ${CAPS.text_max_bytes} bytes`);
  check('game is Harborlight spot-the-difference',
    html.includes('Harborlight') && html.includes('Differences left'));
  check('five levels defined',
    ['Harbor Dusk', 'Lantern Night Market', 'Rainy Blue Dawn', 'Golden Morning', 'Midnight Festival']
      .every((name) => html.includes(name)));
  check('no network references in game',
    !/https?:\/\//.test(html) && !html.includes('fetch('));
  check('demo parameters supported',
    html.includes('URLSearchParams') && html.includes('"found"') && html.includes('"win"'));

  const gameFiles = walk(GAME_DIR, GAME_DIR);
  const gameBytes = gameFiles.reduce((sum, f) => sum + statSync(join(GAME_DIR, f)).size, 0);
  check('game file count within cap', gameFiles.length <= CAPS.game_max_files,
    `${gameFiles.length} <= ${CAPS.game_max_files}`);
  check('game size within cap', gameBytes <= CAPS.game_max_bytes,
    `${gameBytes} <= ${CAPS.game_max_bytes} bytes`);
  check('game paths within cap',
    gameFiles.every((f) => Buffer.byteLength(f) <= CAPS.game_path_max_bytes));

  const shots = existsSync(SHOTS_DIR)
    ? readdirSync(SHOTS_DIR).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort()
    : [];
  check('screenshots present', shots.length >= 1, `${shots.length} found`);
  check('screenshot count within cap', shots.length <= CAPS.screenshots.max,
    `${shots.length} <= ${CAPS.screenshots.max}`);
  for (const shot of shots) {
    const size = statSync(join(SHOTS_DIR, shot)).size;
    check(`screenshot ${shot} within cap`, size <= CAPS.screenshots.max_bytes,
      `${size} <= ${CAPS.screenshots.max_bytes} bytes`);
  }

  console.log(fails === 0 ? 'SELFTEST OK' : `SELFTEST: ${fails} failure(s)`);
  return fails === 0 ? 0 : 1;
}

// ---- serve: local play-test over HTTP ----
const MIME: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
};
async function serve(port: number): Promise<void> {
  const server = createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://localhost');
      let path = normalize(join(GAME_DIR, decodeURIComponent(url.pathname)));
      if (!path.startsWith(GAME_DIR)) { res.writeHead(403); res.end('forbidden'); return; }
      if (path.endsWith('/')) path = join(path, 'index.html');
      const body = await readFile(path);
      res.writeHead(200, { 'content-type': MIME[extname(path)] ?? 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404); res.end('not found');
    }
  });
  server.listen(port, () => {
    console.log(`Harborlight — open http://localhost:${port}/ to play`);
    console.log('Click either picture to mark a difference. Keys: H hint, R restart, 1-5 level, arrows switch, M mute.');
  });
}

const args = process.argv.slice(2);
if (args.includes('--selftest')) {
  process.exitCode = selftest();
} else if (args.includes('--serve')) {
  const portArg = args.find((a) => a.startsWith('--port='));
  await serve(portArg ? Number(portArg.slice(7)) : 8917);
} else {
  process.exitCode = handIn();
}
