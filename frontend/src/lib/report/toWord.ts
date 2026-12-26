import { AlignmentType, BorderStyle, Document, HeadingLevel, ImageRun, Packer, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType } from "docx";

import type { AlignedRow, Part, ReportDocument } from "./document";

export type Picture = { data: ArrayBuffer; width: number; height: number };

const TEXT_FONT = "Calibri";
const LETTER_FONT = "Courier New";
// Word counts letters in half points and distances in twentieths of a point.
const TEXT_SIZE = 22;
const LETTER_SIZE = 17;
const SMALL_SIZE = 18;
const SPACE_BELOW = 160;
const PAGE_WIDTH_PIXELS = 560;
const CHANGED_COLOUR = "FFD766";
const NAME_LETTERS = 14;

/** The report as a Word file. `tree` is a picture of the tree, if the report has one. */
export function toWord(report: ReportDocument, tree: Picture | null): Promise<Blob> {
  const document = new Document({
    title: report.title,
    creator: "",
    styles: { default: { document: { run: { font: TEXT_FONT, size: TEXT_SIZE } } } },
    sections: [
      {
        children: [
          new Paragraph({ text: report.title, heading: HeadingLevel.TITLE }),
          new Paragraph({ text: report.byline, spacing: { after: 2 * SPACE_BELOW } }),
          ...report.parts.flatMap((part) => writePart(part, tree)),
        ],
      },
    ],
  });
  return Packer.toBlob(document);
}

function writePart(part: Part, tree: Picture | null): (Paragraph | Table)[] {
  const heading = new Paragraph({
    text: part.heading,
    heading: HeadingLevel.HEADING_2,
    keepNext: true,
    spacing: { before: SPACE_BELOW, after: SPACE_BELOW / 2 },
  });
  switch (part.id) {
    case "method":
    case "results":
      return [heading, ...part.text.split("\n").map(writeParagraph)];
    case "alignment":
      return [heading, ...part.blocks.flatMap(writeBlock)];
    case "tree":
      return tree ? [heading, writePicture(tree)] : [];
    case "matches":
      return [heading, writeTable(part.head, part.rows)];
    case "references":
      return [
        heading,
        ...part.items.map((item, i) => writeParagraph(`${i + 1}. ${item}`)),
      ];
  }
}

function writeParagraph(text: string): Paragraph {
  return new Paragraph({ text, spacing: { after: SPACE_BELOW } });
}

function writeBlock(rows: AlignedRow[]): Paragraph[] {
  return rows.map(
    ({ name, letters, other }, i) =>
      new Paragraph({
        keepLines: true,
        keepNext: i < rows.length - 1,
        spacing: { after: i < rows.length - 1 ? 0 : SPACE_BELOW },
        children: [
          letterRun(name.slice(0, NAME_LETTERS - 1).padEnd(NAME_LETTERS), false),
          ...[...letters].map((letter, place) => letterRun(letter, letter !== other[place])),
        ],
      }),
  );
}

function letterRun(text: string, changed: boolean): TextRun {
  return new TextRun({
    text,
    font: LETTER_FONT,
    size: LETTER_SIZE,
    bold: changed,
    shading: changed ? { type: ShadingType.CLEAR, fill: CHANGED_COLOUR } : undefined,
  });
}

function writePicture({ data, width, height }: Picture): Paragraph {
  const scale = PAGE_WIDTH_PIXELS / width;
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: SPACE_BELOW },
    children: [
      new ImageRun({
        type: "png",
        data,
        transformation: { width: PAGE_WIDTH_PIXELS, height: Math.round(height * scale) },
      }),
    ],
  });
}

function writeTable(head: string[], rows: string[][]): Table {
  const border = { style: BorderStyle.SINGLE, size: 4, color: "999999" };
  const borders = { top: border, bottom: border, left: border, right: border };
  const writeRow = (cells: string[], bold: boolean) =>
    new TableRow({
      tableHeader: bold,
      cantSplit: true,
      children: cells.map(
        (text) =>
          new TableCell({
            borders,
            margins: { top: 40, bottom: 40, left: 80, right: 80 },
            children: [new Paragraph({ children: [new TextRun({ text, bold, size: SMALL_SIZE })] })],
          }),
      ),
    });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [writeRow(head, true), ...rows.map((cells) => writeRow(cells, false))],
  });
}
