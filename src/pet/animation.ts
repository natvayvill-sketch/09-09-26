import type { AnimName, BehaviorSettings, PetMode } from "./types";

/** How high the pet hops when swapping in or out, px. */
export const HOP_PX = 24;

/** What to show when a pet doesn't have a strip, tried in order. */
const FALLBACKS: Record<AnimName, readonly AnimName[]> = {
  idle: [],
  walk: ["idle"],
  sit: ["idle"],
  sleep: ["sit", "idle"],
  notice: ["idle"],
  react: ["idle"],
  blink: ["idle"],
};

export function resolveAnim(available: readonly AnimName[], wanted: AnimName): AnimName {
  for (const name of [wanted, ...FALLBACKS[wanted]]) {
    if (available.includes(name)) return name;
  }
  return "idle";
}

export function animFor(mode: PetMode, blinking = false): AnimName {
  if (mode === "enter" || mode === "exit") return "react";
  if (mode === "wake") return "sit";
  return mode === "idle" && blinking ? "blink" : mode;
}

export function loops(mode: PetMode): boolean {
  return mode !== "react" && mode !== "enter" && mode !== "exit";
}

export function frameAt(modeMs: number, fps: number, frameCount: number, loop: boolean): number {
  if (frameCount <= 1) return 0;
  const frame = Math.floor((Math.max(0, modeMs) / 1000) * fps);
  return loop ? frame % frameCount : Math.min(frame, frameCount - 1);
}

/** Vertical offset (px, negative = up) and opacity for the enter/exit hop. */
export function hop(
  mode: PetMode,
  timerMs: number,
  cfg: Pick<BehaviorSettings, "enterMs" | "exitMs">,
): { y: number; opacity: number } {
  if (mode !== "enter" && mode !== "exit") return { y: 0, opacity: 1 };
  const total = mode === "enter" ? cfg.enterMs : cfg.exitMs;
  const t = Math.min(1, Math.max(0, 1 - timerMs / total));
  return {
    y: -Math.sin(Math.PI * t) * HOP_PX,
    opacity: mode === "enter" ? t : 1 - t,
  };
}

/** The parts of a pet's definition that decide which PNG strip to show. */
export interface StripDef {
  anims: readonly AnimName[];
  /** Separate strips for walking left and right (the art isn't symmetrical). */
  walkStrips?: { left: string; right: string };
  /** Several idle strips; one is picked each time the pet stops. */
  idleVariants?: readonly { strip: string; blinks: boolean }[];
}

/** The PNG (without .png) to show for an animation, facing and idle variant. */
export function stripFor(def: StripDef, anim: AnimName, facing: 1 | -1, idleVariant: number): string {
  if (anim === "walk" && def.walkStrips) return facing < 0 ? def.walkStrips.left : def.walkStrips.right;
  if (anim === "idle" && def.idleVariants?.length) {
    return def.idleVariants[idleVariant % def.idleVariants.length]!.strip;
  }
  return anim;
}

/** Every PNG a pet needs, for loading and for checking the files exist. */
export function allStrips(def: StripDef): string[] {
  return def.anims.flatMap((anim) => {
    if (anim === "walk" && def.walkStrips) return [def.walkStrips.left, def.walkStrips.right];
    if (anim === "idle" && def.idleVariants?.length) return def.idleVariants.map((v) => v.strip);
    return [anim];
  });
}

/** Pets with their own left/right walks are never flipped, so their art stays as drawn. */
export function mirrors(def: StripDef): boolean {
  return !def.walkStrips;
}

/**
 * Frame of a sleep strip that holds the whole nap: `settle` frames of lying
 * down (played once), then the sleeping frames (looped), then `rise` frames
 * of getting up, played once while waking.
 */
export function sleepFrame(
  mode: "sleep" | "wake",
  modeMs: number,
  fps: number,
  frameCount: number,
  phases: { settle: number; rise: number },
): number {
  const f = Math.floor((Math.max(0, modeMs) / 1000) * fps);
  if (mode === "wake") return frameCount - phases.rise + Math.min(f, phases.rise - 1);
  if (f < phases.settle) return f;
  const asleep = Math.max(1, frameCount - phases.settle - phases.rise);
  return phases.settle + ((f - phases.settle) % asleep);
}
