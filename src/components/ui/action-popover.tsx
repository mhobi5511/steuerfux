"use client";

import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { MoreHorizontal } from "lucide-react";

/** Portalled action panel: forms keep their native semantics and tab order. */
export function ActionPopover({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0, maxHeight: 0 });
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      if (!trigger.current || !panel.current) return;
      const anchor = trigger.current.getBoundingClientRect();
      const height = Math.min(panel.current.scrollHeight, window.innerHeight - 24);
      const width = panel.current.getBoundingClientRect().width;
      setPosition({
        top: Math.max(12, Math.min(anchor.bottom + 6 + height <= window.innerHeight - 12 ? anchor.bottom + 6 : anchor.top - height - 6, window.innerHeight - height - 12)),
        left: Math.max(12, Math.min(anchor.right - width, window.innerWidth - width - 12)),
        maxHeight: window.innerHeight - 24
      });
    };
    update();
    const outside = (event: PointerEvent) => {
      if (!panel.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setOpen(false);
    };
    const scroll = (event: Event) => {
      if (!panel.current?.contains(event.target as Node)) update();
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("resize", update);
    window.addEventListener("scroll", scroll, true);
    const observer = new ResizeObserver(update);
    if (panel.current) observer.observe(panel.current);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", scroll, true);
      observer.disconnect();
    };
  }, [open]);

  useLayoutEffect(() => {
    if (open && position.maxHeight) panel.current?.querySelector<HTMLElement>("button, input, summary, a[href]")?.focus();
  }, [open, position.maxHeight]);

  return <>
    <button ref={trigger} type="button" aria-label="Weitere Aktionen" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? id : undefined}
      className="inline-flex min-h-12 min-w-12 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-brand-500 md:min-h-10 md:min-w-10"
      onClick={() => setOpen(!open)} onKeyDown={(event) => { if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); } }}>
      <MoreHorizontal aria-hidden="true" className="h-5 w-5" />
    </button>
    {open ? createPortal(<div ref={panel} id={id} role="dialog" aria-label="Weitere Aktionen"
      className="fixed z-[100] grid w-72 max-w-[calc(100vw-1.5rem)] gap-1 overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-2 text-slate-900 shadow-xl [&_button]:w-full [&_button]:justify-start"
      style={{ top: position.top, left: position.left, maxHeight: position.maxHeight || undefined, visibility: position.maxHeight ? "visible" : "hidden" }}
      onBlur={(event) => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) setOpen(false); }}
      onKeyDown={(event) => {
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key) && !(event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) {
          const options = [...event.currentTarget.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], summary")];
          const index = options.indexOf(document.activeElement as HTMLElement);
          const next = event.key === "Home" ? 0 : event.key === "End" ? options.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
          event.preventDefault(); options[next]?.focus();
        }
      }}>{children}</div>, document.body) : null}
  </>;
}
