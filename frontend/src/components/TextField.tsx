import { type ComponentProps, useId } from "react";

type Props = Omit<ComponentProps<"input">, "id" | "onChange"> & {
  label: string;
  hint?: string;
  onChange: (value: string) => void;
};

export function TextField({ label, hint, onChange, ...input }: Props) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      <input
        {...input}
        id={id}
        aria-describedby={hint && hintId}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-12 w-full rounded-[10px] border-[1.5px] border-fline bg-field px-4 text-[17px]"
      />
      {hint && (
        <p id={hintId} className="text-[15px] text-mut">
          {hint}
        </p>
      )}
    </div>
  );
}
