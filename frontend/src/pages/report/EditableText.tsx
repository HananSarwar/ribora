import { useLayoutEffect, useRef } from "react";

/** Text that turns into an input when you click it, and stays plain text on paper. */
export function EditableText({
  label,
  value,
  onChange,
  className,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  className: string;
}) {
  const field = useRef<HTMLTextAreaElement>(null);

  // As tall as its text, also when the window becomes narrower.
  useLayoutEffect(() => {
    const element = field.current!;
    function fit() {
      element.style.height = "auto";
      element.style.height = `${element.scrollHeight}px`;
    }
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [value]);

  return (
    <>
      <textarea
        ref={field}
        aria-label={label}
        rows={1}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`-mx-2 block w-[calc(100%+16px)] resize-none overflow-hidden rounded-md bg-transparent px-2 hover:bg-soft print:hidden ${className}`}
      />
      <p className={`hidden whitespace-pre-wrap print:block ${className}`}>{value}</p>
    </>
  );
}
