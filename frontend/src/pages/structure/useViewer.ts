import type { GLViewer } from "3dmol";
import { type RefObject, useEffect, useState } from "react";

import type { AtomFile } from "../../lib/structure/structure";

export type ViewerState =
  | { status: "loading" }
  | { status: "ready"; viewer: GLViewer }
  | { status: "failed"; message: string };

const NO_3D =
  "This browser cannot show 3D. Turn on hardware acceleration, or try another browser.";
const NO_FILE = "The 3D file did not load. Check your internet and open this page again.";

/** Load the file with the atoms and show it inside `stage`. */
export function useViewer(stage: RefObject<HTMLDivElement | null>, file: AtomFile): ViewerState {
  const [state, setState] = useState<ViewerState>({ status: "loading" });

  useEffect(() => {
    const element = stage.current!;
    const stop = new AbortController();
    let viewer: GLViewer | undefined;

    async function open() {
      if (!document.createElement("canvas").getContext("webgl2")) {
        setState({ status: "failed", message: NO_3D });
        return;
      }
      try {
        // The library is large, so it only loads on this screen.
        const [{ createViewer }, atoms] = await Promise.all([
          import("3dmol"),
          download(file, stop.signal),
        ]);
        if (stop.signal.aborted) return;
        viewer = createViewer(element, { backgroundAlpha: 0, antialias: true, disableFog: true });
        viewer.addModel(atoms, file.format);
        setState({ status: "ready", viewer });
      } catch (problem) {
        if (stop.signal.aborted) return;
        console.error(problem);
        setState({ status: "failed", message: NO_FILE });
      }
    }

    void open();
    return () => {
      stop.abort();
      viewer?.spin(false);
      viewer?.clear();
      // Browsers allow only a few 3D canvases at once, so give this one back.
      for (const canvas of element.querySelectorAll("canvas")) {
        canvas.getContext("webgl2")?.getExtension("WEBGL_lose_context")?.loseContext();
      }
      element.replaceChildren();
      setState({ status: "loading" });
    };
  }, [stage, file]);

  return state;
}

async function download(
  { url, format }: AtomFile,
  signal: AbortSignal,
): Promise<string | Uint8Array> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`${url} answered with ${response.status}`);
  return format === "cif" ? response.text() : new Uint8Array(await response.arrayBuffer());
}
