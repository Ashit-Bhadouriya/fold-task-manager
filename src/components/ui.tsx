import { useEffect, useRef, type ReactNode } from "react";
import {
  X,
  Layers,
  Rocket,
  Coffee,
  Book,
  Briefcase,
  Heart,
  Folder,
  Code,
  PenTool,
} from "lucide-react";
export const icons = {
  Layers,
  Rocket,
  Coffee,
  Book,
  Briefcase,
  Heart,
  Folder,
  Code,
  PenTool,
};
export function Mark({ name }: { name?: string }) {
  const I = icons[name as keyof typeof icons] || Folder;
  return <I />;
}
export function Logo() {
  return (
    <strong className="logo">
      <svg width="31" height="31" viewBox="0 0 32 32" fill="currentColor">
        <path d="M1 23 12 3h7L8 23zm9 5L23 4l4 7-9 17zm11 0 7-13 4 7-3 6z" />
      </svg>
      Fold
    </strong>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
    ref.current?.querySelector<HTMLInputElement>("input")?.focus();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section className="grid gap-4">
        <div className="row">
          <h2 className="grow">{title}</h2>
          <button title="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  );
}
export function Pick({
  label,
  value,
  options,
  change,
}: {
  label: string;
  value: string;
  options: string[];
  change: (v: string) => void;
}) {
  return (
    <select
      title={label}
      aria-label={label}
      value={value}
      onChange={(e) => change(e.target.value)}
    >
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );
}
