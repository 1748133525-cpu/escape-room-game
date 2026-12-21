import { createHash } from 'node:crypto';
import {
  cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

/*
 * The Clockmaker's Vault entry point (Node 22, standard library only).
 *
 * Validates the offline game and its screenshots, stages game/ and
 * screenshots/ into the output directory, and writes dossier.json there
 * through buildDossier from vendor/makefun-game.ts.
 */

const root = dirname(fileURLToPath(import.meta.url));
const argOut = process.argv.find((a) => a.startsWith('--out='))?.slice('--out='.length);
const output = resolve(argOut ?? process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
const MAX_SCREENSHOTS = 4;
const MAX_SCREENSHOT_BYTES = 256 * 1024;
const TITLE = "The Clockmaker's Vault — a one-room escape";

function fail(message: string): never {
  console.error(`clockmakers-vault: ${message}`);
  process.exit(1);
}
function sha256(bytes: Buffer): string {
  return createHash('sha256').update(bytes).digest('hex');
}
function pngSize(name: string, bytes: Buffer): { width: number; height: number } {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (bytes.length < 24 || !bytes.subarray(0, 8).equals(signature) ||
      bytes.subarray(12, 16).toString('ascii') !== 'IHDR') {
    return fail(`screenshots/${name} is not a PNG matching its extension`);
  }
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

const gamePath = join(root, 'game', 'index.html');
if (!existsSync(gamePath)) fail('game/index.html is missing');
const gameHtml = readFileSync(gamePath, 'utf8');
const externalPatterns: Array<[RegExp, string]> = [
  [/<script[^>]+src\s*=/i, 'an external script'],
  [/<link[^>]+href\s*=/i, 'an external stylesheet or link'],
  [/<img[^>]+src\s*=/i, 'an external image'],
  [/url\(\s*['"]?(?:https?:)?\/\//i, 'an external CSS url'],
  [/\bfetch\s*\(/, 'a fetch call'],
  [/\bWebSocket\s*\(/, 'a WebSocket'],
  [/\bimport\s*\(/, 'a dynamic import'],
  [/https?:\/\//i, 'an external URL']
];
for (const [pattern, label] of externalPatterns) {
  if (pattern.test(gameHtml)) fail(`game/index.html must play offline, but it contains ${label}`);
}
for (const required of [
  "The Clockmaker's", 'Pendulum clock', 'Desk drawer', 'The vault',
  'Locked door', 'Pockets', 'Hint', 'Play again', 'addEventListener'
]) {
  if (!gameHtml.includes(required)) fail(`game/index.html is missing expected content: ${required}`);
}

const shotsDir = join(root, 'screenshots');
if (!existsSync(shotsDir)) fail('screenshots/ is missing');
const shotNames = readdirSync(shotsDir)
  .filter((name) => !name.startsWith('.') && statSync(join(shotsDir, name)).isFile())
  .sort();
if (shotNames.length < 3 || shotNames.length > MAX_SCREENSHOTS) {
  fail(`screenshots/ must hold 3 or 4 images, found ${shotNames.length}`);
}
const screenshots = shotNames.map((name) => {
  if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) fail(`screenshots/${name} has an unusable file name`);
  if (!name.toLowerCase().endsWith('.png')) fail(`screenshots/${name} must be a PNG`);
  const bytes = readFileSync(join(shotsDir, name));
  if (bytes.length > MAX_SCREENSHOT_BYTES) {
    fail(`screenshots/${name} is ${bytes.length} bytes, over the ${MAX_SCREENSHOT_BYTES}-byte cap`);
  }
  const { width, height } = pngSize(name, bytes);
  const longSide = Math.max(width, height);
  const shortSide = Math.min(width, height);
  if (longSide > 1280) fail(`screenshots/${name} is ${width}x${height}, long side over 1280`);
  if (shortSide < 480) fail(`screenshots/${name} is ${width}x${height}, short side under 480`);
  return { name, bytes, width, height, media_type: 'image/png' as const, sha256: sha256(bytes) };
});

mkdirSync(output, { recursive: true });
for (const dir of ['game', 'screenshots']) {
  rmSync(join(output, dir), { recursive: true, force: true });
  cpSync(join(root, dir), join(output, dir), { recursive: true });
}
for (const file of ['README.md', 'LICENSE']) {
  if (existsSync(join(root, file))) cpSync(join(root, file), join(output, file));
}

const gameBytes = Buffer.byteLength(gameHtml);
const gameLines = gameHtml.split('\n').length;
const dossierText = [
  `# ${TITLE}`,
  '',
  'An original, complete, offline escape-room game in one static HTML file.',
  'You wake in a lamplit clockmaker\'s workshop: one room, one screen, a',
  'sleeping cat, and three locks between you and the dawn.',
  '',
  '## The three locks',
  '1. The desk drawer (three-digit code). A note on the desk says to count',
  '   "the sky, then the sea, then the sail"; the painting "Harbour at',
  '   First Light" shows three gulls, seven rows of waves and two boats,',
  '   so the code is 372. Inside: a screwdriver and the maker\'s note.',
  '2. The pendulum clock panel (two screws). Unscrew it with the',
  '   screwdriver to find an engraving among the gears: sun, moon, star.',
  '3. The vault behind the painting (three symbol dials). Swing the',
  '   painting aside, set the dials to sun, moon, star, and pull the',
  '   handle to claim the heavy brass key that unlocks the door.',
  '',
  '## What is in the game',
  '- A hand-drawn SVG room on a single screen: moonlit window, bookshelf,',
  '  painting, pendulum clock with a swinging pendulum, desk with a',
  '  working lamp, fern, rug, sleeping cat with a twitching tail, and the',
  '  locked door — every object examinable via glowing brass hotspots.',
  '- A real inventory ("Pockets"): select the screwdriver or brass key',
  '  and use it on the room, or take the friendly panel prompts.',
  '- Close-up panels for the painting, the code keypad (mouse or',
  '  keyboard), the clock engraving and the symbol-dial vault.',
  '- An objective tracker with four steps, a narration log, a timer, a',
  '  move counter, and a three-tier hint system that always knows which',
  '  lock you are on (hints cost grade points, never progress).',
  '- Three hidden brass gears (bookshelf, plant pot, under the rug) for',
  '  completionists, generated WebAudio sound (clicks, locks, chimes, a',
  '  purring cat), a dawn-lit win state with confetti, and an S/A/B/C',
  '  grade from time, moves, hints and gears. Restart resets cleanly.',
  '- Keyboard support (Escape closes panels, digits enter the code),',
  '  visible focus, aria labels and live narration, reduced-motion',
  '  support, and a responsive layout for narrow screens.',
  '',
  '## How to play',
  'Open game/index.html in any modern browser — no server or network.',
  'Click Begin, then click the brass dots to examine the room. Read the',
  'note, study the painting, and work the three locks in order.',
  '',
  '## Screenshots',
  ...screenshots.map((s, i) => `${i + 1}. screenshots/${s.name} (${s.width}x${s.height}, ${s.bytes.length} bytes, ${s.media_type})`),
  'The first screenshot is the cover. They show, in order, the whole room',
  'at midnight, the drawer code close-up, the vault symbol dials, and',
  'the open door at dawn with the final grade.',
  '',
  '## Source outline',
  `- game/index.html: ${gameLines} lines, ${gameBytes} bytes; the SVG room,`,
  '  puzzles, inventory, hints, sound and grading are all in this file.',
  '- main.ts: validates offline play and screenshot caps and dimensions,',
  '  stages game/ and screenshots/ into the output directory, and writes',
  '  dossier.json.',
  '- vendor/makefun-game.ts: buildDossier, imported by main.ts; enforces',
  '  the screenshot caps and writes the makefun/dossier/v1 artifact.',
  '- README.md and LICENSE (MIT) complete the entry.',
  '',
  'Run locally with Node 22: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts',
  'Then open game/index.html in a browser. No network is required.'
].join('\n');

function writeDossier(): void {
  const dossier = buildDossier({
    root,
    repoRoot: root,
    inputDir: root,
    outputDir: output,
    outDir: output,
    title: TITLE,
    text: dossierText,
    description: 'Escape a clockmaker\'s lamplit workshop: count the painting, open the clock, crack the vault, and leave at dawn.',
    cover: screenshots[0].name,
    screenshots: screenshots.map((s) => join(output, 'screenshots', s.name)),
    images: screenshots.map((s) => join(output, 'screenshots', s.name)),
    screenshotDir: join(output, 'screenshots'),
    gameDir: join(output, 'game'),
    caps: { screenshots: { max: MAX_SCREENSHOTS, max_bytes: MAX_SCREENSHOT_BYTES } },
    maxScreenshots: MAX_SCREENSHOTS,
    maxScreenshotBytes: MAX_SCREENSHOT_BYTES
  });
  writeFileSync(join(output, 'dossier.json'), dossier);
}

writeDossier();
const dossierBytes = statSync(join(output, 'dossier.json')).size;
console.log(TITLE);
console.log(`game/index.html: ${gameLines} lines, ${gameBytes} bytes, no external requests`);
console.log(`screenshots: ${screenshots.map((s) => `${s.name} ${s.width}x${s.height} (${s.bytes.length} B)`).join(', ')}`);
console.log(`staged game/ and screenshots/ in ${output}`);
console.log(`dossier.json: ${dossierBytes} bytes via vendor/makefun-game.ts buildDossier`);
