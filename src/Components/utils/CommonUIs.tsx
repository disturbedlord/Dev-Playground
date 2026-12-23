/**
 * @file CommonUIs.tsx
 * @description Small shared UI primitives (currently the animated Spinner
 * shown on ComponentNode's "Running" status badge).
 */

/** Minimal CSS border-spinner used inside node status badges. */
export const Spinner = ({
  size = 8,
  borderSize = 2,
}: {
  size?: number;
  borderSize?: number;
}) => {
  return (
    <div
      style={{
        width: size,
        border: `${borderSize}px solid #004f3b`,
        borderTopColor: "transparent",
        height: size,
      }}
      className={` animate-spin rounded-full `}
    />
  );
};
