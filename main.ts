// Duskmark Harbor — entry point for the make.fun hand-in.
//
//   node main.ts             copy game/ + screenshots/ into $MAKEFUN_OUTPUT_DIR
//                            (fallback /output) and write dossier.json there
//   node main.ts --serve     serve game/ over local HTTP for a quick playtest
//   node main.ts --selftest  check the entry against every cap, exit 0 if clean
//
// Node 22+, standard library only, erasable TypeScript: runs as-is with no
// build step and no install. The hand-in is deterministic — files are copied
// in sorted path order with fixed timestamps, so two runs over the same
// entry produce byte-identical output trees.

import {
  copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync,
  statSync, utimesSync, writeFileSync,
} from "node:fs";
import { createServer } from "node:http";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, readGameTree } from "./vendor/makefun-game.ts";

/** The bounty's caps, exactly as its gate states them. */
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} as const;

const ROOT = dirname(fileURLToPath(import.meta.url));
const GAME_DIR = join(ROOT, "game");
const SHOTS_DIR = join(ROOT, "screenshots");
/** Fixed mtime for every copied file: output bytes never depend on the clock. */
const FIXED_TIME = new Date("2026-01-01T00:00:00Z");

/** Every file under `dir`, as sorted POSIX-style relative paths. */
function listFiles(dir: string): string[] {
  const out: string[] = [];
  const walk = (rel: string): void => {
    const entries = readdirSync(rel === "" ? dir : join(dir, rel), { withFileTypes: true })
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const e of entries) {
      const path = rel === "" ? e.name : `${rel}/${e.name}`;
      if (e.isDirectory()) walk(path);
      else if (e.isFile()) out.push(path);
    }
  };
  walk("");
  return out.sort();
}

/** Copy one tree file-by-file in sorted order, stamping a fixed mtime. */
function copyTree(from: string, to: string): number {
  let bytes = 0;
  for (const rel of listFiles(from)) {
    const src = join(from, ...rel.split("/"));
    const dst = join(to, ...rel.split("/"));
    mkdirSync(dirname(dst), { recursive: true });
    copyFileSync(src, dst);
    utimesSync(dst, FIXED_TIME, FIXED_TIME);
    bytes += statSync(dst).size;
  }
  return bytes;
}

/**
 * Validate the entry against the caps without writing anything.
 * Returns a list of problems; empty means the entry is clean.
 */
function checkEntry(): string[] {
  const problems: string[] = [];

  if (!existsSync(join(GAME_DIR, "index.html"))) {
    problems.push("game/index.html is missing");
  }
  try {
    const tree = readGameTree(GAME_DIR, {
      game_max_files: CAPS.game_max_files,
      game_max_bytes: CAPS.game_max_bytes,
      game_path_max_bytes: CAPS.game_path_max_bytes,
    });
    console.log(
      `game/: ${tree.count} entries, ${tree.totalBytes} bytes ` +
      `(caps ${CAPS.game_max_files} entries / ${CAPS.game_max_bytes} bytes)`,
    );
  } catch (err) {
    problems.push(`game/: ${(err as Error).message}`);
  }

  if (!existsSync(SHOTS_DIR)) {
    problems.push("screenshots/ is missing");
  } else {
    const shots = listFiles(SHOTS_DIR).filter((p) => !p.split("/").pop()!.startsWith("."));
    if (shots.length === 0) problems.push("screenshots/: no images");
    if (shots.length > CAPS.screenshots.max) {
      problems.push(`screenshots/: ${shots.length} images, cap is ${CAPS.screenshots.max}`);
    }
    for (const rel of shots) {
      const size = statSync(join(SHOTS_DIR, ...rel.split("/"))).size;
      console.log(`screenshots/${rel}: ${size} bytes (cap ${CAPS.screenshots.max_bytes})`);
      if (size > CAPS.screenshots.max_bytes) {
        problems.push(`screenshots/${rel}: ${size} bytes, over the ${CAPS.screenshots.max_bytes} cap`);
      }
      if (!/\.(png|jpe?g)$/i.test(rel)) {
        problems.push(`screenshots/${rel}: not a PNG or JPEG`);
      }
    }
  }

  // The real proof: buildDossier itself must accept the entry as-is.
  try {
    const dossier = buildDossier(ROOT, CAPS);
    const parsed = JSON.parse(new TextDecoder().decode(dossier)) as {
      text?: string; images?: unknown[];
    };
    const textBytes = Buffer.byteLength(parsed.text ?? "", "utf8");
    console.log(
      `dossier: ${dossier.length} bytes, text ${textBytes} bytes ` +
      `(cap ${CAPS.text_max_bytes}), ${parsed.images?.length ?? 0} images`,
    );
    if (textBytes > CAPS.text_max_bytes) {
      problems.push(`dossier text: ${textBytes} bytes, over the ${CAPS.text_max_bytes} cap`);
    }
  } catch (err) {
    problems.push(`dossier: ${(err as Error).message}`);
  }

  return problems;
}

/** Hand in: copy game/ + screenshots/ to the output dir, write dossier.json. */
function handIn(): void {
  const out = resolve(process.env.MAKEFUN_OUTPUT_DIR || "/output");
  const problems = checkEntry();
  if (problems.length > 0) {
    for (const p of problems) console.error(`error: ${p}`);
    process.exit(1);
  }
  mkdirSync(out, { recursive: true });
  const gameBytes = copyTree(GAME_DIR, join(out, "game"));
  const shotBytes = copyTree(SHOTS_DIR, join(out, "screenshots"));
  const dossier = buildDossier(out, CAPS);
  const dossierPath = join(out, "dossier.json");
  writeFileSync(dossierPath, dossier);
  utimesSync(dossierPath, FIXED_TIME, FIXED_TIME);
  console.log(
    `handed in to ${out}: game ${gameBytes} bytes, screenshots ${shotBytes} bytes, ` +
    `dossier.json ${dossier.length} bytes`,
  );
}

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

/** Serve game/ on localhost so the game can be playtested in a browser. */
function serve(): void {
  const port = Number(process.env.PORT || 8907);
  const server = createServer((req, res) => {
    const url = new URL(req.url || "/", "http://localhost");
    let rel = decodeURIComponent(url.pathname).replace(/^\/+/, "");
    if (rel === "") rel = "index.html";
    const file = resolve(GAME_DIR, rel);
    if (!file.startsWith(resolve(GAME_DIR) + sep) && file !== resolve(GAME_DIR, "index.html")) {
      res.writeHead(403).end("forbidden");
      return;
    }
    if (!existsSync(file) || !statSync(file).isFile()) {
      res.writeHead(404).end("not found");
      return;
    }
    res.writeHead(200, {
      "content-type": MIME[extname(file).toLowerCase()] || "application/octet-stream",
      "cache-control": "no-store",
    });
    res.end(readFileSync(file));
  });
  server.listen(port, () => {
    console.log(`Duskmark Harbor at http://localhost:${port}/  (Ctrl+C to stop)`);
  });
}

const args = process.argv.slice(2);
if (args.includes("--selftest")) {
  const problems = checkEntry();
  if (problems.length > 0) {
    for (const p of problems) console.error(`FAIL: ${p}`);
    process.exit(1);
  }
  console.log("selftest: all caps satisfied");
} else if (args.includes("--serve")) {
  serve();
} else if (args.length === 0) {
  handIn();
} else {
  console.error(`unknown argument(s): ${args.join(" ")}`);
  console.error("usage: node main.ts [--serve | --selftest]");
  process.exit(2);
}
