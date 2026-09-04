// Drag-handle affordance for dnd-kit sortable rows/items — a plain inline
// SVG rather than pulling in an icon library for one glyph. Six dots in a
// 2x3 grid, the conventional "grip" shape; inherits color via currentColor
// so it follows the button's text color/hover state for free.
export default function GripIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="5" cy="3" r="1.25" />
      <circle cx="11" cy="3" r="1.25" />
      <circle cx="5" cy="8" r="1.25" />
      <circle cx="11" cy="8" r="1.25" />
      <circle cx="5" cy="13" r="1.25" />
      <circle cx="11" cy="13" r="1.25" />
    </svg>
  );
}
