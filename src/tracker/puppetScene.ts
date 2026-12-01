// The Living Portrait's character: Lee's hand-drawn 2D puppet, behind the same
// interface the 3D avatar (vrmScene.ts) used, so the tracking, UI and mood
// effects don't need to know which one is on stage.
import type { VrmScene } from "./vrmScene";
import { createPuppet, PORTRAIT_VIEW } from "../spike/puppet2d";

export function createPuppetScene(): VrmScene {
  const puppet = createPuppet(PORTRAIT_VIEW);
  let cssW = 480;
  let cssH = 480;

  return {
    mount(canvas, width, height) {
      puppet.mount(canvas);
      cssW = width;
      cssH = height;
      puppet.resize(width, height);
    },
    /** `url` is the folder holding parts.json and the exported part images. */
    loadAvatar(url) {
      return puppet.load(url);
    },
    applyPose(pose) {
      puppet.applyPose(pose);
    },
    render(deltaSeconds) {
      puppet.render(deltaSeconds);
    },
    setQuality(tier) {
      puppet.setPixelRatioCap(tier === "strong" ? 2 : 1);
      puppet.resize(cssW, cssH);
    },
    resize(width, height) {
      cssW = width;
      cssH = height;
      puppet.resize(width, height);
    },
    headAnchor() {
      return puppet.headAnchor();
    },
    dispose() {
      puppet.dispose();
    },
  };
}
