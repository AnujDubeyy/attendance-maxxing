"use client";
import { useRef, useId, useState, useEffect } from "react";
import { ChevronDown, Check } from "lucide-react";

export default function Select({
  value,
  options,
  onChange,
  label,
  disabled = false,
}) {
  const id = useId(),
    root = useRef(null),
    trigger = useRef(null),
    list = useRef(null);
  const [open, setOpen] = useState(false),
    [active, setActive] = useState(0);
  const items = Object.entries(options).map(([k, v]) => ({
    k,
    v: v?.label ?? v,
    disabled: !!v?.disabled,
  }));
  const index = Math.max(
    0,
    items.findIndex((x) => String(x.k) === String(value)),
  );
  function show() {
    if (disabled) return;
    setActive(index);
    setOpen(true);
  }
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function choose(i) {
    if (items[i]?.disabled) return;
    onChange(items[i].k);
    close();
  }
  function step(dir) {
    let i = active;
    for (let n = 0; n < items.length; n++) {
      i = (i + dir + items.length) % items.length;
      if (!items[i].disabled) {
        setActive(i);
        return;
      }
    }
  }
  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!root.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  useEffect(() => {
    if (open)
      list.current
        ?.querySelector('[data-active="true"]')
        ?.scrollIntoView({ block: "nearest" });
  }, [open, active]);
  return (
    <div
      className="select-box"
      ref={root}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        ref={trigger}
        disabled={disabled}
        className="select-trigger"
        aria-label={label}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close() : show())}
        onKeyDown={(e) => {
          if (
            ["ArrowDown", "ArrowUp", "Home", "End", "Enter", " "].includes(
              e.key,
            )
          ) {
            e.preventDefault();
            if (!open) {
              show();
              return;
            }
            if (e.key === "ArrowDown") step(1);
            else if (e.key === "ArrowUp") step(-1);
            else if (e.key === "Home")
              setActive(
                Math.max(
                  0,
                  items.findIndex((x) => !x.disabled),
                ),
              );
            else if (e.key === "End")
              setActive(items.findLastIndex((x) => !x.disabled));
            else choose(active);
          } else if (e.key === "Escape" && open) {
            e.preventDefault();
            close();
          } else if (e.key === "Tab") setOpen(false);
        }}
        aria-activedescendant={open ? id + "-" + active : undefined}
      >
        <span>{items[index]?.v ?? "Choose"}</span>
        <ChevronDown size={17} />
      </button>
      {open && (
        <div
          className="select-menu"
          ref={list}
          role="listbox"
          aria-label={label}
          id={id}
        >
          {items.map((item, i) => (
            <button
              type="button"
              role="option"
              id={id + "-" + i}
              key={item.k}
              tabIndex={-1}
              aria-selected={i === index}
              disabled={item.disabled}
              data-active={i === active}
              onPointerMove={() => !item.disabled && setActive(i)}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => choose(i)}
            >
              {item.v}
              {i === index && <Check size={16} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
