// A 2D layered puppet for the Living Portrait, drawn on a plain 2D canvas from
// the parts exported out of vtuber.psd (scripts/export-vtuber-parts.py).
// Blinks crossfade to Lee's closed-eye drawings; the mouth switches between
// Lee's drawn mouth shapes. Used by the Living Portrait page through
// src/tracker/puppetScene.ts, and by the /spike-portrait/ test page.
import type { PoseUpdate } from "../tracker/types";
import {
  chooseMouth,
  eyeClosedness,
  faceOffset,
  hairWeight,
  poseToView,
  stepSpring,
  type HeadShape,
  type MouthShape,
  type Spring,
} from "./rig";

interface PartInfo {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  unfinished: boolean;
}
interface Manifest {
  width: number;
  height: number;
  parts: PartInfo[];
}
interface Part extends PartInfo {
  img: HTMLImageElement;
  /** For tiled (warped) parts: which CELL-sized tiles have any paint in them. */
  cells?: boolean[];
  cols?: number;
}

/** The face oval in artwork pixels (1500x2000), measured from the head layer. */
const HEAD: HeadShape = { cx: 749, cy: 993, rx: 205, ry: 250 };
/** How far the middle of the face slides on a turn/nod, relative to K. */
const FACE_DEPTH = 0.4;
/** Pixels (artwork space) a depth-1 point slides per radian of turn / nod. */
const K = { yaw: 120, pitch: 85 };

/** Extra depth on top of the face dome: things that stick out (nose) or lie over the skin. */
const EXTRA: Record<string, number> = {
  nose: 0.15,
  crown: 0.04,
  "brow-l": 0.02, "brow-r": 0.02,
  "lash-upper-l": 0.01, "lash-upper-r": 0.01,
  "lash-lower-l": 0.01, "lash-lower-r": 0.01,
  "lash-closed-l": 0.01, "lash-closed-r": 0.01,
  "lash-lower-closed-l": 0.01, "lash-lower-closed-r": 0.01,
  "mouth-closed": 0.03, "mouth-e": 0.03, "mouth-t": 0.03, "mouth-l": 0.03,
  "mouth-o": 0.03, "mouth-f": 0.03, "mouth-m": 0.03,
  "hair-front": 0.06,
  "hair-curl": 0.06,
  "hair-sidecurls": 0.06,
};
/** Parts behind the head: a fixed depth, sliding against the turn. */
const BEHIND: Record<string, number> = { halo: -0.55, "hair-back": -0.3 };
/** Wide parts drawn as a grid of tiles so they can bend (face surface, hair). */
const TILED = new Set(["head", "crown", "hair-front", "hair-back", "hair-curl", "hair-sidecurls"]);
const CELL = 20;

interface HairRig {
  rootY: number;
  tipY: number;
  stiffness: number;
  damping: number;
  /** How much the tips hang straight down when the head tilts (0 = stiff, 1 = fully). */
  gravity: number;
  sway: number;
  phase: number;
}
const HAIR: Record<string, HairRig> = {
  "hair-back": { rootY: 770, tipY: 1432, stiffness: 22, damping: 4.5, gravity: 0.28, sway: 2.2, phase: 0 },
  "hair-front": { rootY: 700, tipY: 1098, stiffness: 45, damping: 7, gravity: 0.12, sway: 1.4, phase: 1.3 },
  "hair-curl": { rootY: 1180, tipY: 1475, stiffness: 30, damping: 5, gravity: 0.4, sway: 2, phase: 2.1 },
  "hair-sidecurls": { rootY: 1000, tipY: 1117, stiffness: 50, damping: 6, gravity: 0.3, sway: 1, phase: 0.7 },
};

const BODY = new Set(["sleeve-l", "sleeve-r", "torso"]);
/** Drawn as part of the eye composite, not on their own. */
const COMPOSITED = new Set(["iris-l", "iris-r", "highlight-l", "highlight-r"]);
/** Open-eye drawings fade out and closed-eye drawings fade in as an eye blinks. */
const OPEN_EYE = new Set(["eyelid-l", "eyelid-r", "lash-lower-l", "lash-lower-r"]);
const CLOSED_EYE = new Set([
  "eyelid-closed-l", "eyelid-closed-r", "lash-closed-l", "lash-closed-r",
  "lash-lower-closed-l", "lash-lower-closed-r",
]);
/** A new mouth shape must hold this long before it shows (stops flicker)… */
const MOUTH_HOLD = 0.06;
/** …and then crossfades in over this long. */
const MOUTH_FADE = 0.08;

/** A region of the 1500x2000 artwork to show in the canvas. */
export interface View {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** The whole figure, halo to waist. */
export const FULL_VIEW: View = { x: 0, y: 230, w: 1500, h: 1770 };
/** Square, head and shoulders with the halo: for the square Living Portrait frame. */
export const PORTRAIT_VIEW: View = { x: 125, y: 300, w: 1250, h: 1250 };
const NECK = { x: 750, y: 1225 };
const IRIS_EXTRA = 0.08;

const clamp01 = (n: number) => (n < 0 ? 0 : n > 1 ? 1 : n);

export interface Puppet {
  mount(canvas: HTMLCanvasElement): void;
  load(base: string): Promise<void>;
  applyPose(pose: PoseUpdate): void;
  render(dtSeconds: number): void;
  resize(cssWidth: number, cssHeight: number): void;
  setShowUnfinished(show: boolean): void;
  setAutoBlink(on: boolean): void;
  /** Highest device-pixel ratio to draw at (lower = cheaper on slow devices). */
  setPixelRatioCap(cap: number): void;
  /** Where the head is in the canvas, as fractions of its size, for the mood effects. */
  headAnchor(): { x: number; y: number; size: number; roll: number } | null;
  dispose(): void;
}

/** Marks which tiles of an image contain any paint, so empty ones are skipped each frame. */
function paintedCells(img: HTMLImageElement): { cells: boolean[]; cols: number } {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const x = c.getContext("2d")!;
  x.drawImage(img, 0, 0);
  const data = x.getImageData(0, 0, c.width, c.height).data;
  const cols = Math.ceil(c.width / CELL);
  const rows = Math.ceil(c.height / CELL);
  const cells = new Array<boolean>(cols * rows).fill(false);
  for (let py = 0; py < c.height; py += 2) {
    for (let px = 0; px < c.width; px += 2) {
      if (data[(py * c.width + px) * 4 + 3]! > 4) cells[Math.floor(py / CELL) * cols + Math.floor(px / CELL)] = true;
    }
  }
  return { cells, cols };
}

export function createPuppet(VIEW: View = FULL_VIEW): Puppet {
  let pixelRatioCap = 2;
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let parts: Part[] = [];
  const byName = new Map<string, Part>();
  let showUnfinished = false;
  let autoBlink = false;

  // Pose
  let yaw = 0, pitch = 0, roll = 0;
  let w: Record<string, number> = {};

  // Life
  let t = 0;
  let nextBlinkAt = 2, blinkT = -1;
  const hairX = new Map<string, Spring>();
  const hairY = new Map<string, Spring>();
  let mouth: MouthShape = "closed";
  let prevMouth: MouthShape = "closed";
  let mouthFade = 1;
  let pendingMouth: MouthShape = "closed";
  let pendingFor = 0;

  const scratch = document.createElement("canvas");
  const sctx = scratch.getContext("2d")!;

  function off(width: number, height: number): CanvasRenderingContext2D {
    scratch.width = Math.ceil(width);
    scratch.height = Math.ceil(height);
    sctx.clearRect(0, 0, scratch.width, scratch.height);
    return sctx;
  }

  /** Offset of a point on the head for the current turn/nod. */
  function offsetAt(name: string, x: number, y: number): { dx: number; dy: number } {
    const behind = BEHIND[name];
    if (behind !== undefined) return { dx: yaw * K.yaw * behind, dy: pitch * K.pitch * behind };
    return faceOffset(x, y, yaw, pitch, HEAD, K, FACE_DEPTH, EXTRA[name] ?? 0);
  }
  /** Small parts move as one piece, by the offset at their centre. */
  function partOffset(p: PartInfo): { dx: number; dy: number } {
    return offsetAt(p.name, p.x + p.w / 2, p.y + p.h / 2);
  }

  /**
   * Draws a part as tiles that bend with `move`. Each tile's left/right edges are
   * placed by the sideways movement measured on those edges, and its top/bottom
   * edges by the vertical movement on those edges, so neighbouring tiles share
   * edges and stretch to meet instead of pulling apart.
   */
  function drawTiled(c: CanvasRenderingContext2D, part: Part, move: (x: number, y: number) => { dx: number; dy: number }): void {
    const { cells, cols } = part;
    if (!cells || !cols) return;
    for (let i = 0; i < cells.length; i++) {
      if (!cells[i]) continue;
      const sx = (i % cols) * CELL;
      const sy = Math.floor(i / cols) * CELL;
      const sw = Math.min(CELL, part.w - sx);
      const sh = Math.min(CELL, part.h - sy);
      const x0 = part.x + sx, x1 = x0 + sw;
      const y0 = part.y + sy, y1 = y0 + sh;
      const midX = (x0 + x1) / 2, midY = (y0 + y1) / 2;
      const left = x0 + move(x0, midY).dx;
      const right = x1 + move(x1, midY).dx;
      const top = y0 + move(midX, y0).dy;
      const bottom = y1 + move(midX, y1).dy;
      // Overlap neighbours by about one screen pixel, taking the extra from the
      // artwork itself (not stretching), so no hairline of background shows between tiles.
      const ox0 = Math.min(overlap, sx), oy0 = Math.min(overlap, sy);
      const ox1 = Math.min(overlap, part.w - sx - sw), oy1 = Math.min(overlap, part.h - sy - sh);
      const kx = (right - left) / sw, ky = (bottom - top) / sh;
      c.drawImage(
        part.img,
        sx - ox0, sy - oy0, sw + ox0 + ox1, sh + oy0 + oy1,
        left - ox0 * kx, top - oy0 * ky, (sw + ox0 + ox1) * kx, (sh + oy0 + oy1) * ky,
      );
    }
  }
  /** About one screen pixel, in artwork pixels; set each frame from the canvas scale. */
  let overlap = 1;

  function hairMove(part: Part): (x: number, y: number) => { dx: number; dy: number } {
    const rig = HAIR[part.name]!;
    const sx = hairX.get(part.name)!;
    const sy = hairY.get(part.name)!;
    const drive = hairDrive(part.name, rig);
    const lagX = sx.pos - drive.x;
    const lagY = sy.pos - drive.y;
    const sinRoll = Math.sin(roll);
    return (x, y) => {
      const base = offsetAt(part.name, x, y);
      const wgt = hairWeight(y, rig.rootY, rig.tipY);
      const below = Math.max(0, y - rig.rootY);
      // Tips trail behind the head, hang toward the floor on a tilt, and ripple gently.
      const ripple = Math.sin(t * 1.4 + rig.phase - below * 0.012) * rig.sway * wgt;
      return {
        dx: base.dx + lagX * wgt + rig.gravity * below * sinRoll + ripple,
        dy: base.dy + lagY * wgt,
      };
    };
  }

  /** Where the middle of a hair part would be if it were rigid, in screen terms. */
  function hairDrive(name: string, rig: HairRig): { x: number; y: number } {
    const midY = (rig.rootY + rig.tipY) / 2;
    const o = offsetAt(name, HEAD.cx, midY);
    return { x: o.dx + (NECK.y - midY) * roll, y: o.dy };
  }

  function drawEye(c: CanvasRenderingContext2D, side: "l" | "r", blink: number): void {
    const white = byName.get(`eye-white-${side}`);
    const iris = byName.get(`iris-${side}`);
    const shine = byName.get(`highlight-${side}`);
    if (!white) return;
    // Iris and highlight, clipped to the eye white; the iris leads the turn a little (gaze).
    const o = off(white.w, white.h);
    o.drawImage(white.img, 0, 0);
    o.globalCompositeOperation = "source-atop";
    const gx = yaw * IRIS_EXTRA * K.yaw;
    const gy = pitch * IRIS_EXTRA * K.pitch;
    if (iris) o.drawImage(iris.img, iris.x - white.x + gx, iris.y - white.y + gy);
    if (shine && blink < 0.6) o.drawImage(shine.img, shine.x - white.x + gx, shine.y - white.y);
    o.globalCompositeOperation = "source-over";

    // Start of a blink: the eye narrows a little before the closed drawing takes over.
    const { dx, dy } = partOffset(white);
    const pivotY = white.y + white.h * 0.72;
    c.save();
    c.translate(white.x + dx, pivotY + dy);
    c.scale(1, Math.max(0.001, 1 - 0.45 * blink));
    c.drawImage(scratch, 0, -(pivotY - white.y));
    c.restore();
  }

  function drawUpperLash(c: CanvasRenderingContext2D, part: Part, blink: number): void {
    const white = byName.get(part.name.replace("lash-upper", "eye-white"));
    const { dx, dy } = partOffset(part);
    const cy = part.y + part.h * 0.5;
    const target = white ? white.y + white.h * 0.72 : cy;
    // Comes partway down with the lid, then fades out as the closed lashes fade in.
    c.drawImage(part.img, part.x + dx, part.y + dy + blink * 0.45 * (target - cy));
  }

  /** Draws one of Lee's mouth drawings; a smile widens and lifts it slightly. */
  function drawMouth(c: CanvasRenderingContext2D, part: Part): void {
    const happy = w.happy ?? 0;
    const { dx, dy } = partOffset(part);
    c.save();
    c.translate(part.x + part.w / 2 + dx, part.y + dy - happy * 3);
    c.scale(1 + 0.07 * happy, 1);
    c.drawImage(part.img, -part.w / 2, 0);
    c.restore();
  }

  /** Switch mouths only once a new shape has held briefly, then crossfade to it. */
  function updateMouth(dt: number): void {
    const want = chooseMouth(w);
    if (want === mouth) {
      pendingFor = 0;
    } else if (want !== pendingMouth) {
      pendingMouth = want;
      pendingFor = 0;
    } else if ((pendingFor += dt) >= MOUTH_HOLD) {
      prevMouth = mouth;
      mouth = want;
      mouthFade = 0;
      pendingFor = 0;
    }
    mouthFade = Math.min(1, mouthFade + dt / MOUTH_FADE);
  }

  /** How visible a mouth drawing is right now (0 when it isn't the current or fading shape). */
  function mouthAlpha(name: string): number {
    const shape = name.slice("mouth-".length);
    if (shape === mouth) return mouthFade;
    if (shape === prevMouth) return 1 - mouthFade;
    return 0;
  }

  return {
    mount(el) {
      canvas = el;
      ctx = el.getContext("2d");
    },

    async load(base) {
      const manifest: Manifest = await (await fetch(`${base}/parts.json`)).json();
      parts = await Promise.all(
        manifest.parts.map(
          (info) =>
            new Promise<Part>((resolve, reject) => {
              const img = new Image();
              img.onload = () => resolve({ ...info, img, ...(TILED.has(info.name) ? paintedCells(img) : {}) });
              img.onerror = () => reject(new Error(`could not load ${info.name}`));
              img.src = `${base}/${info.name}.webp`;
            }),
        ),
      );
      byName.clear();
      for (const p of parts) byName.set(p.name, p);
      for (const name of Object.keys(HAIR)) {
        const d = hairDrive(name, HAIR[name]!);
        hairX.set(name, { pos: d.x, vel: 0 });
        hairY.set(name, { pos: d.y, vel: 0 });
      }
    },

    applyPose(pose) {
      ({ yaw, pitch, roll } = poseToView(pose));
      w = pose.expressionWeights;
    },

    render(dt) {
      if (!canvas || !ctx || parts.length === 0) return;
      t += dt;

      // Hair springs chase where the hair would be if it were stiff; the gap is the lag.
      for (const [name, rig] of Object.entries(HAIR)) {
        const d = hairDrive(name, rig);
        hairX.set(name, stepSpring(hairX.get(name)!, d.x, rig.stiffness, rig.damping, dt));
        hairY.set(name, stepSpring(hairY.get(name)!, d.y, rig.stiffness, rig.damping, dt));
      }

      // Idle blink when nothing else is blinking.
      let idleBlink = 0;
      if (autoBlink) {
        if (blinkT < 0 && t >= nextBlinkAt) blinkT = 0;
        if (blinkT >= 0) {
          blinkT += dt;
          const d = 0.16;
          idleBlink = blinkT < d ? blinkT / d : blinkT < 2 * d ? 2 - blinkT / d : 0;
          if (blinkT >= 2 * d) {
            blinkT = -1;
            nextBlinkAt = t + 2.5 + Math.random() * 3;
          }
        }
      }
      const blinkL = clamp01(Math.max(w.blinkLeft ?? 0, w.blink ?? 0, idleBlink));
      const blinkR = clamp01(Math.max(w.blinkRight ?? 0, w.blink ?? 0, idleBlink));
      const closedL = eyeClosedness(blinkL);
      const closedR = eyeClosedness(blinkR);
      const closedFor = (name: string) => (name.endsWith("-l") ? closedL : closedR);
      updateMouth(dt);
      const breathe = Math.sin((t * Math.PI * 2) / 4.2);

      const c = ctx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      const s = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
      overlap = Math.max(1, 1 / s);
      c.setTransform(s, 0, 0, s, (canvas.width - VIEW.w * s) / 2 - VIEW.x * s, (canvas.height - VIEW.h * s) / 2 - VIEW.y * s);
      c.imageSmoothingQuality = "high";

      for (const part of parts) {
        if (part.unfinished && !showUnfinished) continue;
        if (COMPOSITED.has(part.name)) continue;
        let alpha = 1;
        if (part.name.startsWith("mouth-")) alpha = mouthAlpha(part.name);
        else if (CLOSED_EYE.has(part.name)) alpha = closedFor(part.name);
        else if (OPEN_EYE.has(part.name) || part.name.startsWith("eye-white") || part.name.startsWith("lash-upper")) {
          alpha = 1 - closedFor(part.name);
        }
        if (alpha <= 0.001) continue;
        c.save();
        c.globalAlpha = alpha;
        if (BODY.has(part.name)) {
          // Breathing: a slight rise of the shoulders, plus a little follow-through from the head.
          c.translate(NECK.x, 2000);
          c.scale(1, 1 + breathe * 0.004);
          c.translate(-NECK.x, -2000);
          c.translate(yaw * 0.06 * K.yaw, 0);
        } else {
          c.translate(0, -breathe * 3);
          c.translate(NECK.x, NECK.y);
          c.rotate(roll);
          c.translate(-NECK.x, -NECK.y);
        }

        if (part.name in HAIR) drawTiled(c, part, hairMove(part));
        else if (TILED.has(part.name)) drawTiled(c, part, (x, y) => offsetAt(part.name, x, y));
        else if (part.name === "eye-white-l") drawEye(c, "l", blinkL);
        else if (part.name === "eye-white-r") drawEye(c, "r", blinkR);
        else if (part.name === "lash-upper-l") drawUpperLash(c, part, blinkL);
        else if (part.name === "lash-upper-r") drawUpperLash(c, part, blinkR);
        else if (part.name.startsWith("mouth-")) drawMouth(c, part);
        else {
          const { dx, dy } = partOffset(part);
          const brow = part.name.startsWith("brow") ? -(w.surprised ?? 0) * 16 + Math.max(blinkL, blinkR) * 2 : 0;
          c.drawImage(part.img, part.x + dx, part.y + dy + brow);
        }
        c.restore();
      }
    },

    resize(cssW, cssH) {
      if (!canvas) return;
      const dpr = Math.min(window.devicePixelRatio || 1, pixelRatioCap);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    },

    setShowUnfinished(show) {
      showUnfinished = show;
    },
    setAutoBlink(on) {
      autoBlink = on;
    },
    setPixelRatioCap(cap) {
      pixelRatioCap = cap;
    },
    headAnchor() {
      if (!canvas || parts.length === 0) return null;
      const s = Math.min(canvas.width / VIEW.w, canvas.height / VIEW.h);
      const ox = (canvas.width - VIEW.w * s) / 2 - VIEW.x * s;
      const oy = (canvas.height - VIEW.h * s) / 2 - VIEW.y * s;
      // Head centre, turned with the head around the neck (same as the drawing).
      const rx = HEAD.cx - NECK.x, ry = HEAD.cy - NECK.y;
      const hx = NECK.x + rx * Math.cos(roll) - ry * Math.sin(roll);
      const hy = NECK.y + rx * Math.sin(roll) + ry * Math.cos(roll);
      return {
        x: (hx * s + ox) / canvas.width,
        y: (hy * s + oy) / canvas.height,
        size: (2 * HEAD.ry * s) / canvas.height,
        // Canvas rotation is clockwise-positive: the top of the head leans right.
        roll,
      };
    },
    dispose() {
      parts = [];
      byName.clear();
      canvas = null;
      ctx = null;
    },
  };
}
