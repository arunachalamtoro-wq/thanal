import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { CustomBounce } from "gsap/CustomBounce";
import { CustomEase } from "gsap/CustomEase";
import { CustomWiggle } from "gsap/CustomWiggle";
import { Draggable } from "gsap/Draggable";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { EaselPlugin } from "gsap/EaselPlugin";
import { ExpoScaleEase, RoughEase, SlowMo } from "gsap/EasePack";
import { Flip } from "gsap/Flip";
import { GSDevTools } from "gsap/GSDevTools";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { MorphSVGPlugin } from "gsap/MorphSVGPlugin";
import { MotionPathHelper } from "gsap/MotionPathHelper";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { Observer } from "gsap/Observer";
import { Physics2DPlugin } from "gsap/Physics2DPlugin";
import { PhysicsPropsPlugin } from "gsap/PhysicsPropsPlugin";
import { PixiPlugin } from "gsap/PixiPlugin";
import { ScrambleTextPlugin } from "gsap/ScrambleTextPlugin";
import { ScrollSmoother } from "gsap/ScrollSmoother";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { TextPlugin } from "gsap/TextPlugin";

gsap.registerPlugin(
  useGSAP,
  Draggable,
  DrawSVGPlugin,
  EaselPlugin,
  Flip,
  GSDevTools,
  InertiaPlugin,
  MotionPathHelper,
  MotionPathPlugin,
  MorphSVGPlugin,
  Observer,
  Physics2DPlugin,
  PhysicsPropsPlugin,
  PixiPlugin,
  ScrambleTextPlugin,
  ScrollTrigger,
  ScrollSmoother,
  ScrollToPlugin,
  SplitText,
  TextPlugin,
  RoughEase,
  ExpoScaleEase,
  SlowMo,
  CustomEase,
  CustomBounce,
  CustomWiggle
);

// Calm, organic ease for sensory-safe assistive UI
CustomEase.create("thanalCalm", "0.22, 1, 0.36, 1");

export const REDUCED_MOTION_STORAGE_KEY = "thanal_reduced_motion";
export const REDUCED_MOTION_EVENT = "thanal:reduced-motion";

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  const userSetting =
    localStorage.getItem(REDUCED_MOTION_STORAGE_KEY) === "true";
  const osSetting =
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
  return userSetting || osSetting;
}

export function syncReducedMotionClass(explicitValue?: boolean): boolean {
  if (typeof window === "undefined") return true;
  const active =
    typeof explicitValue === "boolean"
      ? explicitValue ||
        (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false)
      : prefersReducedMotion();
  document.documentElement.classList.toggle("thanal-reduced-motion", active);
  window.dispatchEvent(
    new CustomEvent(REDUCED_MOTION_EVENT, { detail: { active } })
  );
  return active;
}

export { gsap, ScrollTrigger, useGSAP };
