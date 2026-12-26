import type { ReportDocument } from "./document";
import type { Picture } from "./toWord";

// Sharp enough to print.
const PICTURE_SCALE = 3;

/** Save the report as a Word file. `tree` is the drawing on the page. */
export async function downloadWord(report: ReportDocument, tree: SVGSVGElement | null) {
  // The library for Word files is large, so it only loads when someone needs it.
  const { toWord } = await import("./toWord");
  const file = await toWord(report, tree && (await takePicture(tree)));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `${toFileName(report.title)}.docx`;
  link.click();
  URL.revokeObjectURL(link.href);
}

/** Open the browser's print window, which can save a PDF too. */
export function printReport(title: string) {
  // The browser suggests the title of the page as the file name.
  const pageTitle = document.title;
  document.title = toFileName(title);
  window.print();
  document.title = pageTitle;
}

export function toFileName(title: string): string {
  return title.replace(/[^\p{L}\p{N} ,()-]/gu, "").trim().slice(0, 80) || "Report";
}

/** The drawing in black on white, whatever theme the page has. */
async function takePicture(drawing: SVGSVGElement): Promise<Picture> {
  const { width, height } = drawing.viewBox.baseVal;
  const copy = drawing.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  copy.setAttribute("width", String(width));
  copy.setAttribute("height", String(height));
  copy.setAttribute("style", "color: #000; font-family: Arial, sans-serif");
  const source = new XMLSerializer().serializeToString(copy);

  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(source)}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = PICTURE_SCALE * width;
  canvas.height = PICTURE_SCALE * height;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("The picture of the tree could not be made.");
  return { data: await blob.arrayBuffer(), width, height };
}
