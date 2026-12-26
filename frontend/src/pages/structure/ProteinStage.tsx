import { type KeyboardEvent, type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";

import type { Part, Structure } from "../../lib/structure/structure";
import { CONFIDENCE_COLOURS, FOLD_COLOURS, type LegendItem } from "./colours";
import { type Colouring, paint, type Shape } from "./paint";
import { useViewer } from "./useViewer";

const ZOOM_STEP = 1.2;
const TURN_STEP = 12;
const SPIN_SPEED = 0.5;
const ANIMATION_MS = 200;

const ARROW_TURNS: Record<string, [angle: number, axis: "x" | "y"]> = {
  ArrowLeft: [-TURN_STEP, "y"],
  ArrowRight: [TURN_STEP, "y"],
  ArrowUp: [-TURN_STEP, "x"],
  ArrowDown: [TURN_STEP, "x"],
};

const CONTROL_ICONS = {
  shape: "M7 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM17 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM10 21a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z",
  colour: "M12 3s6.5 6.8 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 9.8 12 3 12 3z",
  pause: "M9 5v14M15 5v14",
  play: "M7 5l12 7-12 7z",
  zoomIn: "M12 5v14M5 12h14",
  zoomOut: "M5 12h14",
  reset: "M4 4v6h6M20 12a8 8 0 1 1-2.6-5.9L20 8.5",
};

export type StageHandle = {
  /** The view as an address of a PNG picture, or null while it loads. */
  takePicture: () => string | null;
};

/** The turning 3D model and its buttons. */
export function ProteinStage({
  structure,
  picked,
  ref,
}: {
  structure: Structure;
  picked: Part | null;
  ref: Ref<StageHandle>;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const state = useViewer(stage, structure.file);
  const viewer = state.status === "ready" ? state.viewer : null;
  const [shape, setShape] = useState<Shape>("ribbon");
  const [colouring, setColouring] = useState<Colouring>("own");
  const [spinning, setSpinning] = useState(
    () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );

  useEffect(() => {
    viewer?.zoomTo({ not: { resn: "HOH" } });
  }, [viewer]);

  useEffect(() => {
    if (viewer) paint(viewer, structure, { shape, colouring, picked });
  }, [viewer, structure, shape, colouring, picked]);

  useEffect(() => {
    // It rests while it is out of sight.
    if (spinning) viewer?.spin("y", SPIN_SPEED, true);
    else viewer?.spin(false);
  }, [viewer, spinning]);

  useEffect(() => {
    // The mouse wheel belongs to the page. Zoom has its own buttons.
    const element = stage.current!;
    const keepFromViewer = (event: WheelEvent) => event.stopPropagation();
    element.addEventListener("wheel", keepFromViewer, { capture: true, passive: true });
    return () => element.removeEventListener("wheel", keepFromViewer, { capture: true });
  }, []);

  useImperativeHandle(ref, () => ({ takePicture: () => viewer?.pngURI() ?? null }), [viewer]);

  function turnWithArrows(event: KeyboardEvent) {
    const turn = ARROW_TURNS[event.key];
    if (!turn) return;
    event.preventDefault();
    viewer?.rotate(...turn);
  }

  const ownName = structure.isPredicted ? "how sure it is" : "chain";
  const legend = pickLegend(structure, colouring);
  const controls = [
    {
      name: shape === "ribbon" ? "Show as balls" : "Show as ribbon",
      icon: CONTROL_ICONS.shape,
      act: () => setShape(shape === "ribbon" ? "balls" : "ribbon"),
    },
    {
      name: `Colour by ${colouring === "own" ? "fold" : ownName}`,
      icon: CONTROL_ICONS.colour,
      act: () => setColouring(colouring === "own" ? "fold" : "own"),
    },
    {
      name: spinning ? "Stop turning" : "Keep turning",
      icon: spinning ? CONTROL_ICONS.pause : CONTROL_ICONS.play,
      act: () => setSpinning(!spinning),
    },
    { name: "Zoom in", icon: CONTROL_ICONS.zoomIn, act: () => viewer?.zoom(ZOOM_STEP, ANIMATION_MS) },
    { name: "Zoom out", icon: CONTROL_ICONS.zoomOut, act: () => viewer?.zoom(1 / ZOOM_STEP, ANIMATION_MS) },
    { name: "Reset view", icon: CONTROL_ICONS.reset, act: () => viewer?.zoomTo({ not: { resn: "HOH" } }, ANIMATION_MS) },
  ];

  return (
    <div className="relative min-h-90 min-w-0 flex-[1_1_420px] self-stretch max-[760px]:min-h-80 max-[760px]:flex-[1_1_100%]">
      <div
        ref={stage}
        role="img"
        tabIndex={0}
        aria-label={`3D model of ${structure.title}. Arrow keys turn it.`}
        onKeyDown={turnWithArrows}
        className="absolute inset-0 cursor-grab touch-pan-y active:cursor-grabbing"
      />
      {state.status !== "ready" && (
        <p
          role={state.status === "failed" ? "alert" : "status"}
          className="glass absolute inset-x-[10%] top-[40%] rounded-lg p-3 text-center"
        >
          {state.status === "failed" ? state.message : "Loading the 3D model…"}
        </p>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-1.5 flex flex-wrap items-end justify-end gap-x-4 gap-y-2">
        {legend.length > 0 && (
          <ul aria-label="Colours" className="mr-auto flex flex-wrap gap-x-3 gap-y-0.5 text-[13px]">
            {legend.map(({ colour, name }) => (
              <li key={name} className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: colour }} />
                {name}
              </li>
            ))}
          </ul>
        )}
        <div role="group" aria-label="3D controls" className="pointer-events-auto flex gap-1.5">
          {controls.map(({ name, icon, act }) => (
            <button
              key={icon}
              type="button"
              aria-label={name}
              title={name}
              disabled={!viewer}
              onClick={act}
              className="glass flex size-9 items-center justify-center rounded-full border border-fline disabled:opacity-60 max-[760px]:size-11"
            >
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={icon} />
              </svg>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** What the colours mean. The colours of chains are on the buttons of the parts. */
function pickLegend({ isPredicted }: Structure, colouring: Colouring): LegendItem[] {
  if (colouring === "fold") return Object.values(FOLD_COLOURS);
  return isPredicted ? CONFIDENCE_COLOURS : [];
}
