import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { listPieces, pickPiece, KINDS, cssUrl, stalePieces } from './detailing.js';

let root;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'detailing-'));
  const put = (kind, name) => {
    mkdirSync(join(root, kind), { recursive: true });
    writeFileSync(join(root, kind, name), '');
  };
  put('dividers', 'divider_2.png');
  put('dividers', 'divider_1.png');
  put('scribbles', 'scribble_1.png');
  put('scribbles', 'scribble_1.webp');
  put('corners', 'corner_1.png');
  put('corners', '.DS_Store');
  put('corners', 'notes.txt');
});

afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('listPieces', () => {
  it("lists a kind's drawings as site paths, sorted by name", () => {
    expect(listPieces('dividers', root)).toEqual([
      '/images/detailing/dividers/divider_1.png',
      '/images/detailing/dividers/divider_2.png',
    ]);
  });

  it('prefers the .webp copy when both exist', () => {
    expect(listPieces('scribbles', root)).toEqual(['/images/detailing/scribbles/scribble_1.webp']);
  });

  it('ignores files that are not .png or .webp (e.g. .DS_Store)', () => {
    expect(listPieces('corners', root)).toEqual(['/images/detailing/corners/corner_1.png']);
  });

  it('returns [] for a kind whose folder does not exist yet', () => {
    expect(listPieces('tape', root)).toEqual([]);
  });
});

describe('pickPiece', () => {
  it('cycles through the variants and returns null when there are none', () => {
    expect(pickPiece(['a', 'b'], 3)).toBe('b');
    expect(pickPiece(['a', 'b'], 0)).toBe('a');
    expect(pickPiece([], 0)).toBeNull();
  });
});

describe('the real drawings', () => {
  it('knows every kind of piece', () => {
    expect(KINDS).toEqual(['dividers', 'scribbles', 'circles', 'tape', 'corners', 'ribbons', 'dropcap-frames', 'doodles']);
  });

  it('the real dividers, scribbles and circle are found', () => {
    expect(listPieces('dividers').length).toBe(3);
    expect(listPieces('scribbles').length).toBe(4);
    expect(listPieces('circles').length).toBe(1);
  });
});

describe('cssUrl', () => {
  it('quotes and encodes a path so odd file names still work in CSS', () => {
    expect(cssUrl('/images/detailing/scribbles/scribble_1 copy.png')).toBe('url("/images/detailing/scribbles/scribble_1%20copy.png")');
    expect(cssUrl('/a/b (5).png')).toBe('url("/a/b%20(5).png")');
    expect(cssUrl('/a/"x".png')).toBe('url("/a/%22x%22.png")');
  });
});

describe('stalePieces', () => {
  it('finds drawings whose .webp copy is missing or older than the .png', () => {
    const dir = mkdtempSync(join(tmpdir(), 'stale-'));
    const put = (kind, name, date) => {
      mkdirSync(join(dir, kind), { recursive: true });
      writeFileSync(join(dir, kind, name), '');
      utimesSync(join(dir, kind, name), new Date(date), new Date(date));
    };
    put('doodles', 'star.webp', '2026-01-01'); // redrawn after its copy was made
    put('doodles', 'star.png', '2026-02-01');
    put('scribbles', 'line.png', '2026-01-01'); // copy is up to date
    put('scribbles', 'line.webp', '2026-01-01');
    put('dividers', 'new.png', '2026-01-01'); // no copy yet
    writeFileSync(join(dir, 'stray.png'), ''); // not in a kind folder: ignored
    expect(stalePieces(dir)).toEqual([join(dir, 'dividers', 'new.png'), join(dir, 'doodles', 'star.png')]);
    rmSync(dir, { recursive: true, force: true });
  });

  it('returns [] when the detailing folder does not exist', () => {
    expect(stalePieces(join(tmpdir(), 'no-such-detailing-folder'))).toEqual([]);
  });
});
