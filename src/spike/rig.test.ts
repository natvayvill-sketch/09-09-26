import { describe, expect, it } from "vitest";
import { surfaceHeight, faceOffset, hairWeight, stepSpring, chooseMouth, eyeClosedness, poseToView, type HeadShape } from "./rig";
import { createMappingState, mapFaceToPose } from "../tracker/mapping";

describe("chooseMouth", () => {
  it("rests on the closed mouth when nothing is moving", () => {
    expect(chooseMouth({})).toBe("closed");
  });
  it("opens through e, t and l as the jaw drops", () => {
    expect(chooseMouth({ aa: 0.15 })).toBe("e");
    expect(chooseMouth({ aa: 0.35 })).toBe("t");
    expect(chooseMouth({ aa: 0.7 })).toBe("l");
  });
  it("uses o for a rounded mouth", () => {
    expect(chooseMouth({ ou: 0.6, aa: 0.2 })).toBe("o");
  });
  it("uses m for pressed lips and f for a tucked lower lip", () => {
    expect(chooseMouth({ press: 0.6 })).toBe("m");
    expect(chooseMouth({ rollLower: 0.6, aa: 0.1 })).toBe("f");
  });
  it("prefers the open shapes when the jaw is clearly open", () => {
    expect(chooseMouth({ press: 0.6, aa: 0.6 })).toBe("l");
  });
});

describe("poseToView", () => {
  it("makes the puppet look down when the person looks down at the camera", () => {
    // MediaPipe reports a chin-down nod as a positive rotation about X.
    const c = Math.cos(0.3), s = Math.sin(0.3);
    const lookingDown = [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
    let state = createMappingState();
    let view = poseToView(mapFaceToPose({ blendshapes: {}, headMatrix: lookingDown, faceConfidence: 1 }, state).pose);
    for (let i = 0; i < 60; i++) {
      const r = mapFaceToPose({ blendshapes: {}, headMatrix: lookingDown, faceConfidence: 1 }, state);
      state = r.state;
      view = poseToView(r.pose);
    }
    // Positive pitch moves the face down in the drawing.
    expect(view.pitch).toBeGreaterThan(0.2);
  });

  it("makes a negative Nod slider look down, matching the tracker", () => {
    const view = poseToView({
      neckEuler: { x: 0, y: 0, z: 0 },
      headEuler: { x: -0.3, y: 0, z: 0 },
      expressionWeights: {},
    });
    expect(view.pitch).toBeCloseTo(0.3);
  });
});

describe("eyeClosedness", () => {
  it("is fully open for a small twitch and fully closed for a real blink", () => {
    expect(eyeClosedness(0.2)).toBe(0);
    expect(eyeClosedness(0.8)).toBe(1);
    const mid = eyeClosedness(0.5);
    expect(mid).toBeGreaterThan(0);
    expect(mid).toBeLessThan(1);
  });
});

const HEAD: HeadShape = { cx: 100, cy: 100, rx: 50, ry: 60 };
const K = { yaw: 100, pitch: 100 };

describe("surfaceHeight", () => {
  it("is 1 at the centre of the face and 0 on and beyond the outline", () => {
    expect(surfaceHeight(100, 100, HEAD)).toBe(1);
    expect(surfaceHeight(150, 100, HEAD)).toBe(0);
    expect(surfaceHeight(100, 40, HEAD)).toBe(0);
    expect(surfaceHeight(400, 400, HEAD)).toBe(0);
  });
});

describe("faceOffset", () => {
  it("moves the middle of the face most and leaves the outline in place when turning", () => {
    const centre = faceOffset(100, 100, 0.5, 0, HEAD, K, 0.4);
    const edge = faceOffset(150, 100, 0.5, 0, HEAD, K, 0.4);
    expect(centre.dx).toBeCloseTo(20);
    expect(edge.dx).toBeCloseTo(0);
  });

  it("gives two layers at the same spot the same movement, so a mask stays on the eyes beneath it", () => {
    const eye = faceOffset(115, 90, 0.4, -0.3, HEAD, K, 0.4);
    const mask = faceOffset(115, 90, 0.4, -0.3, HEAD, K, 0.4);
    expect(mask).toEqual(eye);
  });

  it("adds a layer's extra depth on top, e.g. a nose that sticks out", () => {
    const skin = faceOffset(100, 100, 0.5, 0, HEAD, K, 0.4);
    const nose = faceOffset(100, 100, 0.5, 0, HEAD, K, 0.4, 0.15);
    expect(nose.dx - skin.dx).toBeCloseTo(7.5);
  });

  it("moves up and down for a nod the same way it moves sideways for a turn", () => {
    const o = faceOffset(100, 100, 0, 0.5, HEAD, K, 0.4);
    expect(o.dx).toBeCloseTo(0);
    expect(o.dy).toBeCloseTo(20);
  });
});

describe("hairWeight", () => {
  it("is 0 at the roots, 1 at the tips, and grows in between", () => {
    expect(hairWeight(10, 10, 110)).toBe(0);
    expect(hairWeight(110, 10, 110)).toBe(1);
    expect(hairWeight(0, 10, 110)).toBe(0);
    expect(hairWeight(200, 10, 110)).toBe(1);
    const a = hairWeight(40, 10, 110);
    const b = hairWeight(80, 10, 110);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
  });
});

describe("stepSpring", () => {
  it("settles on its target after overshooting a little, like hair swinging back", () => {
    let s = { pos: 0, vel: 0 };
    let max = 0;
    for (let i = 0; i < 600; i++) {
      s = stepSpring(s, 10, 40, 6, 1 / 60);
      max = Math.max(max, s.pos);
    }
    expect(max).toBeGreaterThan(10);
    expect(s.pos).toBeCloseTo(10, 2);
  });
});
