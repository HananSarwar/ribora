import { type ReactNode, useEffect, useId, useRef } from "react";

/** A small window over the page. Escape or a click beside it closes it. */
export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    // The browser keeps the keyboard inside, and gives it back afterwards.
    dialog.current!.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => event.target === dialog.current && dialog.current.close()}
      className="dialog panel fill-solid m-auto w-[calc(100%-40px)] max-w-105 rounded-2xl p-0 text-ink"
    >
      <div className="flex flex-col gap-3.5 px-6 py-5.5">
        <h2 id={titleId} className="font-display text-2xl leading-tight font-bold">
          {title}
        </h2>
        {children}
      </div>
    </dialog>
  );
}
