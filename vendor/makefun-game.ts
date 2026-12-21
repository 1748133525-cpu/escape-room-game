import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';

/*
 * Dossier builder for this entry.
 *
 * Produces the judged artifact in the makefun/dossier/v1 shape: a schema
 * tag, the cover image index, the text the judge reads, and the entry's
 * screenshots as canonical base64 with media types and sha256 digests.
 * Screenshot caps (count and per-image bytes) are enforced here as well
 * as in main.ts, so an over-cap entry fails loudly instead of producing
 * a dossier the gate would refuse.
 */

export interface BuildDossierOptions {
  title?: string;
  text?: string;
  description?: string;
  cover?: string;
  screenshots?: string[];
  images?: string[];
  screenshotDir?: string;
  caps?: { screenshots?: { max?: number; max_bytes?: number } };
  maxScreenshots?: number;
  maxScreenshotBytes?: number;
  [key: string]: unknown;
}

export interface DossierImage {
  name: string;
  media_type: 'image/png' | 'image/jpeg';
  sha256: string;
  base64: string;
}

export interface Dossier {
  schema: 'makefun/dossier/v1';
  cover: number;
  text: string;
  images: DossierImage[];
}

const NAME_PATTERN = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

function mediaType(name: string, bytes: Buffer): 'image/png' | 'image/jpeg' {
  const png = bytes.length >= 8 &&
    bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const jpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (png && name.toLowerCase().endsWith('.png')) return 'image/png';
  if (jpeg && /\.jpe?g$/i.test(name)) return 'image/jpeg';
  throw new Error(`buildDossier: ${name} is not a PNG or JPEG matching its extension`);
}

function screenshotPaths(options: BuildDossierOptions): string[] {
  const listed = options.screenshots ?? options.images;
  if (listed && listed.length > 0) return [...listed];
  if (options.screenshotDir) {
    return readdirSync(options.screenshotDir)
      .filter((name) => !name.startsWith('.') && statSync(join(options.screenshotDir!, name)).isFile())
      .sort()
      .map((name) => join(options.screenshotDir!, name));
  }
  throw new Error('buildDossier: no screenshots given (pass screenshots, images, or screenshotDir)');
}

/**
 * Build the dossier JSON for an entry. Returns the exact bytes to write
 * to dossier.json as a string; the caller owns writing the file.
 */
export function buildDossier(options: BuildDossierOptions): string {
  const maxImages = options.caps?.screenshots?.max ?? options.maxScreenshots ?? 4;
  const maxBytes = options.caps?.screenshots?.max_bytes ?? options.maxScreenshotBytes ?? 256 * 1024;
  const paths = screenshotPaths(options)
    .sort((a, b) => (basename(a) < basename(b) ? -1 : basename(a) > basename(b) ? 1 : 0));
  if (paths.length === 0) throw new Error('buildDossier: a dossier holds at least one image: its cover');
  if (paths.length > maxImages) {
    throw new Error(`buildDossier: ${paths.length} screenshots, over the cap of ${maxImages}`);
  }
  const seen = new Set<string>();
  const images: DossierImage[] = paths.map((path) => {
    const name = basename(path);
    if (!NAME_PATTERN.test(name)) throw new Error(`buildDossier: ${name} is not a usable image file name`);
    if (seen.has(name)) throw new Error(`buildDossier: ${name} is the name of an earlier image`);
    seen.add(name);
    const bytes = readFileSync(path);
    if (bytes.length > maxBytes) {
      throw new Error(`buildDossier: ${name} is ${bytes.length} bytes, over the ${maxBytes}-byte cap`);
    }
    return {
      name,
      media_type: mediaType(name, bytes),
      sha256: createHash('sha256').update(bytes).digest('hex'),
      base64: bytes.toString('base64')
    };
  });
  const coverName = options.cover ? basename(options.cover) : images[0].name;
  const cover = images.findIndex((image) => image.name === coverName);
  if (cover < 0) throw new Error(`buildDossier: cover ${coverName} is not among the screenshots`);
  const text = options.text ??
    [options.title, options.description].filter((part) => typeof part === 'string' && part.length > 0).join('\n\n');
  if (!text) throw new Error('buildDossier: no dossier text given (pass text, or title and description)');
  const dossier: Dossier = { schema: 'makefun/dossier/v1', cover, text, images };
  return JSON.stringify(dossier);
}

export default buildDossier;
