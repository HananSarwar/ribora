import back from "../../assets/ribosome-back.webp";
import front from "../../assets/ribosome-front.webp";

const COLOURS = ["#17E6B4", "#22B8FF", "#8B5CFF", "#FF4FA8", "#FF8A3D", "#FFD84D"];
const BEAD_IMAGE_SIZE = 64;
const FIRST_BEADS = 4;
const MORE_BEADS = 26;

export type Scene = {
  /** How long the protein is, from 0 to 1. */
  progress: number;
  /** Seconds of movement so far. */
  time: number;
  /** Whether the ribosome floats and shakes. */
  moving: boolean;
};

export type Artwork = { back: HTMLImageElement; front: HTMLImageElement; beads: HTMLCanvasElement[] };

export function loadArtwork(): Artwork {
  return { back: loadImage(back), front: loadImage(front), beads: COLOURS.map(paintBead) };
}

function loadImage(source: string): HTMLImageElement {
  const image = new Image();
  image.src = source;
  return image;
}

/** A shiny ball, painted once and then copied for every amino acid. */
function paintBead(colour: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = BEAD_IMAGE_SIZE;
  const context = canvas.getContext("2d")!;
  const shine = context.createRadialGradient(23, 20, 2, 32, 32, 31);
  shine.addColorStop(0, "#fff");
  shine.addColorStop(0.22, colour);
  shine.addColorStop(0.72, colour);
  shine.addColorStop(1, "#14204a");
  context.fillStyle = shine;
  context.beginPath();
  context.arc(32, 32, 31, 0, 2 * Math.PI);
  context.fill();
  return canvas;
}

/** A ribosome reading RNA, with the protein growing out at the top. */
export function drawRibosome(canvas: HTMLCanvasElement, artwork: Artwork, scene: Scene) {
  const context = fitToScreen(canvas);
  const { clientWidth: width, clientHeight: height } = canvas;
  const size = 0.84 * Math.min(width, height);
  const left = 0.46 * width - size / 2;
  const top = height - 0.955 * size + (scene.moving ? 4 * Math.sin(0.9 * scene.time) : 0);

  drawProtein(context, artwork.beads, left + 0.47 * size, top + 0.2 * size, 0.025 * size, scene);
  drawImage(context, artwork.back, left, top, size);
  drawRna(context, width, top + 0.655 * size, size, scene.time);
  const shake = scene.moving ? 2 * Math.abs(Math.sin(2.2 * scene.time)) : 0;
  drawImage(context, artwork.front, left, top - shake, size);
}

/** Match the canvas to its size on the page, sharp on high-resolution screens. */
function fitToScreen(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const density = Math.min(2, window.devicePixelRatio);
  const width = Math.round(canvas.clientWidth * density);
  const height = Math.round(canvas.clientHeight * density);
  // Setting the size is slow, so only when it changed.
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const context = canvas.getContext("2d")!;
  context.setTransform(density, 0, 0, density, 0, 0);
  context.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
  return context;
}

function drawImage(
  context: CanvasRenderingContext2D,
  image: HTMLImageElement,
  x: number,
  y: number,
  size: number,
) {
  // Zero while loading, and when loading failed.
  if (image.naturalWidth > 0) context.drawImage(image, x, y, size, size);
}

function drawProtein(
  context: CanvasRenderingContext2D,
  beads: HTMLCanvasElement[],
  exitX: number,
  exitY: number,
  radius: number,
  { progress, time }: Scene,
) {
  const length = FIRST_BEADS + progress * MORE_BEADS;
  const last = Math.floor(length);
  // The newest bead slides out bit by bit.
  const newestPart = length - last;
  const points: { x: number; y: number }[] = [];
  let x = exitX;
  let y = exitY + 2 * radius;
  for (let i = 0; i <= last; i++) {
    const place = i + newestPart;
    const bend =
      1.5 * Math.sin(0.42 * place + 0.22 * time) + 0.95 + 0.55 * Math.sin(0.17 * place);
    const angle = -Math.PI / 2 + Math.min(1, place / 7) * bend;
    const distance = 1.75 * radius * (i === 0 ? newestPart : 1);
    x += distance * Math.cos(angle);
    y += 0.8 * distance * Math.sin(angle);
    points.push({ x, y });
  }

  context.lineCap = context.lineJoin = "round";
  context.strokeStyle = "rgba(225, 238, 255, 0.55)";
  context.lineWidth = radius / 2;
  context.beginPath();
  context.moveTo(exitX, exitY + 2 * radius);
  for (const point of points) context.lineTo(point.x, point.y);
  context.stroke();
  points.forEach((point, i) => {
    // Counted from the oldest, so that a bead keeps its colour while the chain grows.
    const bead = beads[(last - i) % beads.length]!;
    context.drawImage(bead, point.x - radius, point.y - radius, 2 * radius, 2 * radius);
  });
}

function drawRna(
  context: CanvasRenderingContext2D,
  width: number,
  y: number,
  size: number,
  time: number,
) {
  const wave = (x: number) => y + 0.012 * size * Math.sin((7 * x) / size + 1);
  context.strokeStyle = "#F3F7FF";
  context.lineWidth = 0.012 * size;
  context.beginPath();
  for (let x = -10; x <= width + 10; x += 8) context.lineTo(x, wave(x));
  context.stroke();

  const gap = 0.034 * size;
  // The colours repeat after 12 letters, so the strand can jump back without a trace.
  const shift = (0.06 * size * time) % (12 * gap);
  context.lineWidth = 0.013 * size;
  for (let i = 0; i * gap - shift < width + gap; i++) {
    const x = i * gap - shift;
    context.strokeStyle = COLOURS[(5 * i + Math.floor(i / 2)) % COLOURS.length]!;
    context.beginPath();
    context.moveTo(x, wave(x));
    context.lineTo(x, wave(x) + 0.04 * size);
    context.stroke();
  }
}
