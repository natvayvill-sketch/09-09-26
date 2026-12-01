// Pure maths for the 2D puppet rig: how far each spot on the face slides when
// the head turns or nods, and how hair lags and swings. No canvas code here.
import type { PoseUpdate } from "../tracker/types";

/** The face as an ellipse in artwork pixels: centre and half-width / half-height. */
export interface HeadShape {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

/**
 * How far the head's rounded surface bulges toward the viewer at (x, y):
 * 1 at the middle of the face, falling to 0 at the outline and beyond.
 * Treating the face as a dome is what keeps layers on the face when turning:
 * the middle slides, the edges stay put (they're wrapping round the side).
 */
export function surfaceHeight(x: number, y: number, head: HeadShape): number {
  const u = (x - head.cx) / head.rx;
  const v = (y - head.cy) / head.ry;
  // A gentle dome rather than a true sphere: a sphere's surface drops off so
  // steeply at the outline that the skin there would pinch and tear.
  return Math.max(0, 1 - u * u - v * v);
}

/**
 * Screen offset for a point on the face. Every face layer uses this same field,
 * so layers at the same spot (eye and mask) always move together; `extra` adds
 * a layer's own depth on top (a nose that sticks out, hair lying over the skin).
 */
export function faceOffset(
  x: number,
  y: number,
  yaw: number,
  pitch: number,
  head: HeadShape,
  k: { yaw: number; pitch: number },
  depth: number,
  extra = 0,
): { dx: number; dy: number } {
  const d = depth * surfaceHeight(x, y, head) + extra;
  return { dx: yaw * k.yaw * d, dy: pitch * k.pitch * d };
}

/** How much of the hair's swing applies at height y: 0 at the roots, 1 at the tips, easing in. */
export function hairWeight(y: number, rootY: number, tipY: number, power = 1.4): number {
  const t = (y - rootY) / (tipY - rootY);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  return t ** power;
}

/** Turn, nod and tilt in the drawing's terms, from the tracker's pose. */
export function poseToView(pose: PoseUpdate): { yaw: number; pitch: number; roll: number } {
  return {
    yaw: pose.neckEuler.y + pose.headEuler.y,
    // The tracker's pose follows the 3D avatar's bones, where looking down is
    // negative. In the drawing, positive pitch moves the face down, so flip it.
    pitch: -(pose.neckEuler.x + pose.headEuler.x),
    // Canvas rotation runs clockwise; the pose's roll runs counter-clockwise.
    roll: -(pose.neckEuler.z + pose.headEuler.z),
  };
}

export type MouthShape = "closed" | "e" | "t" | "l" | "o" | "f" | "m";

/** Picks which drawn mouth to show from the tracker's mouth weights. */
export function chooseMouth(w: Record<string, number>): MouthShape {
  const open = w.aa ?? 0;
  const round = w.ou ?? 0;
  if ((w.rollLower ?? 0) > 0.45 && open < 0.35) return "f";
  if ((w.press ?? 0) > 0.45 && open < 0.15) return "m";
  if (round > 0.35 && round >= open) return "o";
  if (open > 0.5) return "l";
  if (open > 0.25) return "t";
  if (open > 0.1 || (w.ih ?? 0) > 0.35) return "e";
  return "closed";
}

/** How far to fade from the open-eye drawings to the closed-eye ones for a blink amount. */
export function eyeClosedness(blink: number): number {
  const t = (blink - 0.35) / (0.7 - 0.35);
  const c = t <= 0 ? 0 : t >= 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

export interface Spring {
  pos: number;
  vel: number;
}

/** One step of a damped spring pulling `pos` toward `target`. Low damping overshoots (a swing). */
export function stepSpring(s: Spring, target: number, stiffness: number, damping: number, dt: number): Spring {
  const acc = (target - s.pos) * stiffness - s.vel * damping;
  const vel = s.vel + acc * dt;
  return { pos: s.pos + vel * dt, vel };
}
