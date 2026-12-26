import {
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

import { CELL_PARTS, type PartId } from "./cell";
import { fromTheMiddle, limitTurn, picturesAt, spotAt } from "./turning";

// The cell seen from the left to the right, in file order.
const PICTURE_URLS = Object.values(
  import.meta.glob<string>("../../assets/cell-turn/*.webp", {
    eager: true,
    import: "default",
    query: "?url",
  }),
);

const FRAME_MS = 30;
const SWAY_DEGREES = 26;
const SWAY_SPEED = 0.45;
const FOLLOW_SPEED = 7;
const DEGREES_PER_PIXEL = 0.22;
const DEGREES_PER_KEY = 8;
// A shaky click is not a drag.
const DRAG_PIXELS = 4;
const FILLED_SHARE = 1.02;

export type Spot = {
  id: PartId;
  label: string;
  /** Shown above the dot. */
  tip: string | null;
  colour: string;
  isOn: boolean;
  onPick: () => void;
};

export type CellHandle = { turnTo: (angle: number) => void };

/** A cell that sways, follows the finger, and has a dot on each part. */
export function CellStage({ spots, ref }: { spots: Spot[]; ref: Ref<CellHandle> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dots = useRef(new Map<PartId, HTMLButtonElement>());
  // These change many times a second, so React does not follow them.
  const turn = useRef({ goal: 0, isSwaying: true });
  const drag = useRef<{ startX: number; startAngle: number; hasMoved: boolean }>(undefined);

  function turnTo(angle: number) {
    turn.current = { goal: limitTurn(angle), isSwaying: false };
  }

  useImperativeHandle(ref, () => ({ turnTo }), []);

  useEffect(() => {
    const element = canvas.current!;
    const pen = element.getContext("2d")!;
    const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (isCalm) turn.current.isSwaying = false;
    let isVisible = true;
    let needsDrawing = true;
    let angle = 0;
    let swayTime = 0;
    let lastFrame = 0;
    let frame = 0;

    const pictures: (HTMLImageElement | undefined)[] = [];
    for (const i of fromTheMiddle(PICTURE_URLS.length)) {
      const picture = new Image();
      picture.onload = () => {
        pictures[i] = picture;
        needsDrawing = true;
      };
      picture.src = PICTURE_URLS[i]!;
    }

    function draw() {
      const { clientWidth: width, clientHeight: height } = element;
      const sharpness = Math.min(2, window.devicePixelRatio);
      element.width = Math.round(width * sharpness);
      element.height = Math.round(height * sharpness);
      pen.scale(sharpness, sharpness);
      const size = Math.min(width, height) * FILLED_SHARE;
      const left = (width - size) / 2;
      const top = (height - size) / 2;

      const { first, second, mix } = picturesAt(angle, PICTURE_URLS.length);
      // Until all have loaded, the front view stands in.
      const base = pictures[first] ?? pictures[(PICTURE_URLS.length - 1) / 2];
      if (base) pen.drawImage(base, left, top, size, size);
      if (pictures[first] && pictures[second]) {
        pen.globalAlpha = mix;
        pen.drawImage(pictures[second], left, top, size, size);
      }

      for (const { id, place } of CELL_PARTS) {
        const dot = dots.current.get(id);
        const spot = spotAt(place, angle);
        if (dot) dot.style.translate = `${left + spot.left * size}px ${top + spot.top * size}px`;
      }
    }

    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      if (now - lastFrame < FRAME_MS) return;
      const seconds = Math.min(0.1, (now - lastFrame) / 1000);
      lastFrame = now;
      if (!isVisible) return;
      if (turn.current.isSwaying) {
        swayTime += seconds;
        turn.current.goal = Math.sin(swayTime * SWAY_SPEED) * SWAY_DEGREES;
      }
      const rest = turn.current.goal - angle;
      if (Math.abs(rest) > 0.05) {
        angle += isCalm ? rest : rest * Math.min(1, seconds * FOLLOW_SPEED);
        needsDrawing = true;
      }
      if (needsDrawing) {
        needsDrawing = false;
        draw();
      }
    }

    const sizes = new ResizeObserver(() => {
      needsDrawing = true;
    });
    sizes.observe(element);
    const sight = new IntersectionObserver(([entry]) => {
      isVisible = entry!.isIntersecting;
    });
    sight.observe(element);
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
    };
  }, []);

  function startDrag(event: PointerEvent) {
    drag.current = { startX: event.clientX, startAngle: turn.current.goal, hasMoved: false };
  }

  function moveDrag(event: PointerEvent<HTMLElement>) {
    if (!drag.current) return;
    const moved = event.clientX - drag.current.startX;
    if (!drag.current.hasMoved) {
      if (Math.abs(moved) < DRAG_PIXELS) return;
      drag.current.hasMoved = true;
      // Follow the finger outside the stage too. Not before, or a dot would miss its click.
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    turnTo(drag.current.startAngle + moved * DEGREES_PER_PIXEL);
  }

  function endDrag() {
    drag.current = undefined;
  }

  function turnWithArrows(event: KeyboardEvent) {
    const step = { ArrowLeft: -DEGREES_PER_KEY, ArrowRight: DEGREES_PER_KEY }[event.key];
    if (!step) return;
    event.preventDefault();
    turnTo(turn.current.goal + step);
  }

  function stopSwaying() {
    turn.current.isSwaying = false;
  }

  return (
    <div
      role="group"
      tabIndex={0}
      aria-label="Cell. Left and right arrow keys turn it."
      onKeyDown={turnWithArrows}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      className="relative min-h-85 min-w-0 flex-[1_1_420px] cursor-grab touch-pan-y self-stretch select-none active:cursor-grabbing max-[760px]:flex-[1_1_100%]"
    >
      <canvas
        ref={canvas}
        role="img"
        aria-label="A 3D animal cell with its parts"
        className="absolute inset-0 size-full"
      />
      {spots.map(({ id, label, tip, colour, isOn, onPick }) => (
        <button
          key={id}
          ref={(dot) => {
            if (dot) dots.current.set(id, dot);
            else dots.current.delete(id);
          }}
          type="button"
          aria-label={label}
          aria-pressed={isOn}
          onClick={onPick}
          // A dot that moves away is hard to click.
          onPointerEnter={stopSwaying}
          onFocus={stopSwaying}
          className="group absolute top-0 left-0 -mt-5 -ml-5 flex size-10 items-center justify-center"
        >
          <span
            aria-hidden="true"
            className={`rounded-full border-3 border-white shadow-[0_0_0_2px_#14204a,0_2px_8px_rgba(0,0,0,.5)] ${isOn ? "size-6" : "size-4.5"}`}
            style={{ background: colour }}
          />
          {tip && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-9.5 left-1/2 -translate-x-1/2 rounded-md bg-[#14204a] px-2.5 py-1 text-[15px] font-semibold whitespace-nowrap text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
            >
              {tip}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
