import { describe, it, expect } from "vitest";
import { HOP_PX, animFor, frameAt, hop, loops, mirrors, resolveAnim, sleepFrame, stripFor } from "./animation";

const cfg = { enterMs: 500, exitMs: 400 };

describe("resolveAnim", () => {
  it("uses the wanted animation when it exists", () => {
    expect(resolveAnim(["idle", "walk", "sleep"], "sleep")).toBe("sleep");
  });

  it("sleep falls back to sit, then idle", () => {
    expect(resolveAnim(["idle", "walk", "sit"], "sleep")).toBe("sit");
    expect(resolveAnim(["idle", "walk"], "sleep")).toBe("idle");
  });

  it("blink falls back to idle", () => {
    expect(resolveAnim(["idle", "walk"], "blink")).toBe("idle");
  });

  it("notice and react fall back to idle", () => {
    expect(resolveAnim(["idle", "walk"], "notice")).toBe("idle");
    expect(resolveAnim(["idle", "walk"], "react")).toBe("idle");
  });
});

describe("animFor / loops", () => {
  it("enter and exit use the react hop animation", () => {
    expect(animFor("enter")).toBe("react");
    expect(animFor("exit")).toBe("react");
    expect(animFor("walk")).toBe("walk");
  });

  it("waking up uses the sit animation", () => {
    expect(animFor("wake")).toBe("sit");
    expect(loops("wake")).toBe(true);
  });

  it("shows the blink strip only while blinking during idle", () => {
    expect(animFor("idle", true)).toBe("blink");
    expect(animFor("idle", false)).toBe("idle");
    expect(animFor("walk", true)).toBe("walk");
  });

  it("react, enter and exit play once; everything else loops", () => {
    expect(loops("react")).toBe(false);
    expect(loops("enter")).toBe(false);
    expect(loops("exit")).toBe(false);
    expect(loops("idle")).toBe(true);
    expect(loops("sleep")).toBe(true);
  });
});

describe("frameAt", () => {
  it("advances at fps and wraps when looping", () => {
    expect(frameAt(0, 8, 4, true)).toBe(0);
    expect(frameAt(250, 8, 4, true)).toBe(2);
    expect(frameAt(600, 8, 4, true)).toBe(0);
  });

  it("holds the last frame when not looping", () => {
    expect(frameAt(600, 8, 4, false)).toBe(3);
  });

  it("single-frame strips and negative time give frame 0", () => {
    expect(frameAt(5000, 8, 1, true)).toBe(0);
    expect(frameAt(-50, 8, 4, true)).toBe(0);
  });
});

describe("hop", () => {
  it("is flat and opaque outside a swap", () => {
    expect(hop("idle", 0, cfg)).toEqual({ y: 0, opacity: 1 });
  });

  it("enter fades in along an arc", () => {
    const start = hop("enter", 500, cfg);
    expect(start.y).toBeCloseTo(0);
    expect(start.opacity).toBeCloseTo(0);
    const mid = hop("enter", 250, cfg);
    expect(mid.y).toBeCloseTo(-HOP_PX);
    expect(mid.opacity).toBeCloseTo(0.5);
  });

  it("exit fades out and stays finished after its timer runs out", () => {
    const end = hop("exit", -30, cfg);
    expect(end.y).toBeCloseTo(0);
    expect(end.opacity).toBeCloseTo(0);
  });
});

describe("stripFor (which PNG to show)", () => {
  const plain = { id: "cat", frameSize: 32, anims: ["idle", "walk"] as const };
  const sola = {
    id: "sola",
    frameSize: 39,
    anims: ["idle", "walk"] as const,
    walkStrips: { left: "walk_left", right: "walk_right" },
    idleVariants: [{ strip: "idle", blinks: false }, { strip: "idle2", blinks: true }],
  };

  it("uses the animation's own name for ordinary pets", () => {
    expect(stripFor(plain, "walk", -1, 0)).toBe("walk");
    expect(stripFor(plain, "idle", 1, 1)).toBe("idle");
  });

  it("picks the left or right walk for pets drawn both ways", () => {
    expect(stripFor(sola, "walk", 1, 0)).toBe("walk_right");
    expect(stripFor(sola, "walk", -1, 0)).toBe("walk_left");
  });

  it("uses the chosen idle variant", () => {
    expect(stripFor(sola, "idle", 1, 0)).toBe("idle");
    expect(stripFor(sola, "idle", 1, 1)).toBe("idle2");
  });

  it("only mirrors pets that don't have their own left/right walks", () => {
    expect(mirrors(plain)).toBe(true);
    expect(mirrors(sola)).toBe(false);
  });
});

describe("sleepFrame (settle down, sleep, get up)", () => {
  const phases = { settle: 4, rise: 3 };
  // 12 frames: 0-3 settle, 4-8 asleep (looping), 9-11 get up. 1 frame per second.
  it("plays the settling frames once, then loops the sleeping frames", () => {
    expect([0, 1, 2, 3].map((s) => sleepFrame("sleep", s * 1000, 1, 12, phases))).toEqual([0, 1, 2, 3]);
    expect([4, 5, 8, 9, 10].map((s) => sleepFrame("sleep", s * 1000, 1, 12, phases))).toEqual([4, 5, 8, 4, 5]);
  });

  it("plays the getting-up frames once when waking, then holds the last", () => {
    expect([0, 1, 2, 5].map((s) => sleepFrame("wake", s * 1000, 1, 12, phases))).toEqual([9, 10, 11, 11]);
  });
});
