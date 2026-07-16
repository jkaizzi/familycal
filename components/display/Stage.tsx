"use client";

import { useEffect, useState } from "react";

export const STAGE_H = 1080;
// The stage stretches horizontally to match the screen's aspect ratio, so
// wide screens get full-bleed instead of letterbox bands. Clamped so the
// flex layout never gets crushed or absurdly stretched.
export const STAGE_MIN_W = 1600;
export const STAGE_MAX_W = 2560;

/** Live viewport size (defaults to the design size before hydration). */
export function useViewport() {
  const [v, setV] = useState({ w: 1920, h: STAGE_H });
  useEffect(() => {
    const update = () => setV({ w: window.innerWidth, h: window.innerHeight });
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return v;
}

/**
 * Scale-to-fit stage: the dashboard is composed at 1080p height and scaled
 * uniformly to the viewport. Width adapts to the screen's aspect ratio
 * (within limits), so 16:9, 16:10, and ultrawide screens all fill fully;
 * only extreme aspects get paper-colored letterboxing.
 */
export function Stage({
  className = "",
  outerClassName = "",
  children,
}: {
  className?: string;
  outerClassName?: string;
  children: React.ReactNode;
}) {
  const { w, h } = useViewport();
  let scale = h / STAGE_H;
  let stageW = w / scale;
  if (stageW < STAGE_MIN_W) {
    stageW = STAGE_MIN_W;
    scale = w / STAGE_MIN_W;
  } else if (stageW > STAGE_MAX_W) {
    stageW = STAGE_MAX_W;
  }
  // Explicit top-left placement: centering an overflowing transformed child
  // with grid/flex is unreliable across engines.
  const left = (w - stageW * scale) / 2;
  const top = (h - STAGE_H * scale) / 2;

  return (
    <div className={`fixed inset-0 paper-bg overflow-hidden ${outerClassName}`}>
      <div
        style={{
          position: "absolute",
          left,
          top,
          width: stageW,
          height: STAGE_H,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
        className={className}
      >
        {children}
      </div>
    </div>
  );
}
