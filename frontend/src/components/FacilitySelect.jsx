// FacilitySelect.jsx - a dropdown for choosing a facility type, with the map icons and group headings.
// A plain <select> can't show icons or spacing, so this is a small custom one:
//   * click or Enter/Space/arrow keys to open, arrows + Enter to choose, Esc to close
//   * the list is `position: fixed`, so the scrolling sidebar never clips it; it opens upward
//     when there is more room above the button
// USED BY components/RoutePanel.jsx. Styles: styles/place-panel.css (classes starting with "fs-").
import { useEffect, useId, useRef, useState } from "react";
import { FacilityBadge } from "./FacilityIcon";

export default function FacilitySelect({ value, onChange, options, label }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const [active, setActive] = useState(0);
  const btn = useRef(null);
  const list = useRef(null);
  const uid = useId();

  const groups = [...new Set(options.map((o) => o.group))];
  const ordered = groups.flatMap((g) => options.filter((o) => o.group === g)); // same order as on screen
  const current = options.find((o) => o.id === value) ?? options[0];

  function show() {
    const r = btn.current.getBoundingClientRect();
    const below = window.innerHeight - r.bottom - 12;
    const above = r.top - 12;
    const up = below < 240 && above > below;
    const width = Math.max(r.width, 240);
    setPos({
      left: Math.max(8, Math.min(r.left, window.innerWidth - width - 8)),
      width,
      maxHeight: Math.min(400, up ? above : below),
      ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }),
    });
    setActive(Math.max(0, ordered.findIndex((o) => o.id === value)));
    setOpen(true);
  }

  function choose(o) {
    onChange(o.id);
    setOpen(false);
    btn.current?.focus();
  }

  // Close on outside click, window resize, or scrolling anything except the list itself.
  useEffect(() => {
    if (!open) return;
    const outside = (e) => !btn.current?.contains(e.target) && !list.current?.contains(e.target) && setOpen(false);
    const away = (e) => !list.current?.contains(e.target) && setOpen(false);
    document.addEventListener("mousedown", outside);
    window.addEventListener("resize", away);
    window.addEventListener("scroll", away, true);
    return () => {
      document.removeEventListener("mousedown", outside);
      window.removeEventListener("resize", away);
      window.removeEventListener("scroll", away, true);
    };
  }, [open]);

  // Keep the keyboard-highlighted row visible.
  useEffect(() => {
    if (open) list.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  function onKeyDown(e) {
    const k = e.key;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(k)) { e.preventDefault(); show(); }
      return;
    }
    if (k === "ArrowDown") { e.preventDefault(); setActive((i) => Math.min(i + 1, ordered.length - 1)); }
    else if (k === "ArrowUp") { e.preventDefault(); setActive((i) => Math.max(i - 1, 0)); }
    else if (k === "Home") { e.preventDefault(); setActive(0); }
    else if (k === "End") { e.preventDefault(); setActive(ordered.length - 1); }
    else if (k === "Enter" || k === " ") { e.preventDefault(); choose(ordered[active]); }
    else if (k === "Escape") { e.preventDefault(); setOpen(false); }
    else if (k === "Tab") setOpen(false);
  }

  return (
    <div className="fs">
      <button
        ref={btn} type="button" className="fs-btn" aria-label={label}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={`${uid}-list`}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKeyDown}
      >
        <FacilityBadge layer={current} />
        <span className="fs-text">{current.label}</span>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="fs-chev">
          <path d="M7 10l5 5 5-5z" fill="currentColor" />
        </svg>
      </button>

      {open && pos && (
        <div ref={list} id={`${uid}-list`} className="fs-list" role="listbox" aria-label={label}
          aria-activedescendant={`${uid}-${ordered[active].id}`} style={pos}>
          {groups.map((g) => (
            <div key={g} role="group" aria-label={g}>
              <div className="fs-group">{g}</div>
              {options.filter((o) => o.group === g).map((o) => (
                <div
                  key={o.id} id={`${uid}-${o.id}`} role="option" className="fs-opt"
                  aria-selected={o.id === value} data-active={ordered[active].id === o.id}
                  onMouseEnter={() => setActive(ordered.findIndex((x) => x.id === o.id))}
                  onMouseDown={(e) => e.preventDefault()} // keep focus on the button
                  onClick={() => choose(o)}
                >
                  <FacilityBadge layer={o} />
                  <span className="fs-label">{o.label}</span>
                  {o.id === value && (
                    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" className="fs-check">
                      <path d="M9 16.2L4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z" fill="currentColor" />
                    </svg>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}