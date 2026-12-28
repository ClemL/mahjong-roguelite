"use client";

import { type CSSProperties, useEffect, useId, useRef } from "react";
import { centreWithin, screenAngle } from "./screenFrame";

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
  /** A second line under the label, e.g. "HK standard". */
  sub?: string;
  /** Said under the control while this option is the chosen one. */
  hint?: string;
}

/**
 * Mutually exclusive options as one bar, the chosen one filled. Each option is
 * a real button marked pressed, so the choice never rests on the fill alone.
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled = false,
  note,
}: {
  label: string;
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  /** Said in place of the chosen option's hint — why it cannot be changed now, say. */
  note?: string;
}) {
  const hint = note ?? options.find((o) => o.value === value)?.hint;
  return (
    <div className="seg-field">
      <span className="seg-field__label">{label}</span>
      <div
        className="seg"
        role="group"
        aria-label={label}
        style={{ "--seg-count": options.length } as CSSProperties}
      >
        {options.map((option) => {
          const on = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              className={`seg__btn${on ? " seg__btn--on" : ""}${option.sub ? " seg__btn--tall" : ""}`}
              aria-pressed={on}
              disabled={disabled}
              title={option.hint}
              onClick={() => onChange(option.value)}
            >
              <span className="seg__label">{option.label}</span>
              {option.sub ? <span className="seg__sub">{option.sub}</span> : null}
            </button>
          );
        })}
      </div>
      {hint ? <span className="seg-field__hint">{hint}</span> : null}
    </div>
  );
}

/** One setting that is either on or off: what it is, what it does, and the switch. */
export function SwitchRow({
  label,
  hint,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <div className="switch-row">
      <span className="switch-row__text">
        <span className="switch-row__label">{label}</span>
        {hint ? <span className="switch-row__hint">{hint}</span> : null}
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        className="switch"
        disabled={disabled}
        onClick={() => onChange(!checked)}
      >
        <span className="switch__knob" aria-hidden="true" />
      </button>
    </div>
  );
}

const SLIDER_STEP = 5;
/** `.slider`'s thumb, whose centre stops half its width short of either end. */
const THUMB_PX = 28;
const isTurned = (angle: number) => Math.abs(Math.sin(angle)) > 0.01;

/**
 * Where a finger is along a slider, on a page turned on its side. A browser
 * moves its own slider there for a tap but not for a drag, so this does it; on
 * a page the right way up there is nothing to add, and it says so.
 */
function draggedTo(el: HTMLInputElement, at: { clientX: number; clientY: number }): number | null {
  if (el.disabled) return null;
  const angle = screenAngle(el);
  if (!isTurned(angle)) return null;
  const { x } = centreWithin(el, new DOMRect(at.clientX, at.clientY, 0, 0), angle);
  const share = (x - THUMB_PX / 2) / (el.clientWidth - THUMB_PX);
  return Math.round((Math.min(1, Math.max(0, share)) * 100) / SLIDER_STEP) * SLIDER_STEP;
}

/** One setting from nothing to all of it, with where it stands said beside its name. */
export function SliderRow({
  label,
  hint,
  value,
  onChange,
  disabled = false,
}: {
  label: string;
  hint?: string;
  /** From 0 to 100. */
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const dragging = useRef(false);
  const follow = (el: HTMLInputElement, at: { clientX: number; clientY: number }) => {
    const to = draggedTo(el, at);
    if (to !== null && to !== value) onChange(to);
  };
  // Claimed as the browser claims it for a slider that is not turned. Unclaimed, a quick drag counts as a
  // flick of the page, and the next tap anywhere is swallowed to stop it. React's own listener cannot claim it.
  useEffect(() => {
    const el = input.current;
    const claim = (e: TouchEvent) => {
      if (e.cancelable && isTurned(screenAngle(el))) e.preventDefault();
    };
    el?.addEventListener("touchmove", claim, { passive: false });
    return () => el?.removeEventListener("touchmove", claim);
  }, []);
  return (
    <div className="slider-row">
      <label className="slider-row__label" htmlFor={id}>
        {label}
      </label>
      <output className="slider-row__value" htmlFor={id}>
        {value === 0 ? "Off" : `${value}%`}
      </output>
      <input
        ref={input}
        id={id}
        className="slider"
        type="range"
        min={0}
        max={100}
        step={SLIDER_STEP}
        value={value}
        disabled={disabled}
        aria-valuetext={value === 0 ? "Off" : `${value}%`}
        aria-describedby={hint ? `${id}-hint` : undefined}
        style={{ "--filled": `${value}%` } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
        // A finger is followed by its touches: some browsers take a drag for a scroll and end its pointer
        // events part way, but the touches go on to where it is lifted.
        onPointerMove={(e) => {
          if (e.pointerType !== "touch" && e.buttons !== 0) follow(e.currentTarget, e);
        }}
        onTouchStart={() => {
          dragging.current = false;
        }}
        onTouchMove={(e) => {
          dragging.current = true;
          follow(e.currentTarget, e.touches[0]);
        }}
        onTouchEnd={(e) => {
          if (dragging.current) follow(e.currentTarget, e.changedTouches[0]);
          dragging.current = false;
        }}
      />
      {hint ? (
        <span className="slider-row__hint" id={`${id}-hint`}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}
