import { cn } from "../../lib/utils";

export function Sheet({ open, onOpenChange, children }) {
  return (
    <>
      {open ? (
        <div
          className="fixed inset-0 z-40 bg-ink/35 backdrop-blur-[2px]"
          onClick={() => onOpenChange(false)}
        />
      ) : null}
      {children}
    </>
  );
}

export function SheetContent({ open, className, children }) {
  return (
    <aside
      className={cn(
        "fixed right-0 top-0 z-50 flex h-full w-full max-w-md transform flex-col border-l border-line bg-panel shadow-[0_24px_80px_rgba(16,42,67,0.28)] transition-transform duration-300 ease-out",
        open ? "translate-x-0" : "translate-x-full",
        className
      )}
    >
      {children}
    </aside>
  );
}

export function SheetHeader({ className, children }) {
  return (
    <div className={cn("border-b border-line px-5 py-4", className)}>{children}</div>
  );
}

export function SheetTitle({ className, children }) {
  return <h2 className={cn("text-2xl font-semibold text-ink", className)}>{children}</h2>;
}

export function SheetDescription({ className, children }) {
  return <p className={cn("mt-2 text-sm leading-6 text-ink/65", className)}>{children}</p>;
}
