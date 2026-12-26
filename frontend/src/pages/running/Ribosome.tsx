import { useEffect, useRef } from "react";

import { drawRibosome, loadArtwork } from "./drawRibosome";

const FRAME_MS = 33;
// The protein grows smoothly towards the real progress, this share of the way per second.
const CATCH_UP_PER_SECOND = 1.5;

/** The animation of the Running screen. `progress` goes from 0 to 1. */
export function Ribosome({ progress, running }: { progress: number; running: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  // The animation reads the newest values without starting again.
  const newest = useRef({ progress, running });
  useEffect(() => {
    newest.current = { progress, running };
  }, [progress, running]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const artwork = loadArtwork();
    const lessMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let shown = newest.current.progress;
    let time = 0;
    let last = performance.now();
    let frame = requestAnimationFrame(animate);

    function animate(now: number) {
      frame = requestAnimationFrame(animate);
      if (now - last < FRAME_MS) return;
      // After a pause, such as a hidden tab, go on where we were.
      const seconds = Math.min(0.12, (now - last) / 1000);
      last = now;
      const goal = newest.current;
      if (lessMotion.matches) {
        shown = goal.progress;
      } else {
        shown += (goal.progress - shown) * seconds * CATCH_UP_PER_SECOND;
        time += goal.running ? seconds : seconds / 4;
      }
      const moving = goal.running && !lessMotion.matches;
      drawRibosome(canvas, artwork, { progress: shown, time, moving });
    }
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      role="img"
      aria-label="A ribosome reading a strand of RNA and building a protein chain"
      className="fade-sides absolute inset-0 size-full"
    />
  );
}
