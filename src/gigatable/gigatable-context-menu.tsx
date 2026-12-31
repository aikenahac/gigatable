import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export interface GigatableContextMenuPosition {
  x: number;
  y: number;
}

interface GigatableContextMenuProps {
  /** Viewport coordinates of the right-click; `null` keeps the menu closed. */
  position: GigatableContextMenuPosition | null;
  /** The grid's resolved `--gt-*` variables: the menu is portalled out of the grid, so it carries them itself. */
  themeVars: React.CSSProperties;
  onClose: () => void;
  onCopy: () => void;
  /** Omit to hide the Paste item (e.g. when the table does not allow pasting). */
  onPaste?: () => void;
}

const isMac = (): boolean =>
  typeof navigator !== "undefined" &&
  /Mac|iPhone|iPad/.test(navigator.platform);

const VIEWPORT_MARGIN = 8;

interface MenuProps extends Omit<GigatableContextMenuProps, "position"> {
  position: GigatableContextMenuPosition;
}

const Menu = ({ position, themeVars, onClose, onCopy, onPaste }: MenuProps) => {
  const menuRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(position);
  const modifierKey = isMac() ? "⌘" : "Ctrl+";
  const items = [
    { label: "Copy", shortcut: `${modifierKey}C`, run: onCopy },
    ...(onPaste
      ? [{ label: "Paste", shortcut: `${modifierKey}V`, run: onPaste }]
      : []),
  ];

  // Keeps the menu inside the viewport, measured before paint so it never flashes at the wrong place.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) {
      return;
    }
    const rect = menu.getBoundingClientRect();
    setOffset({
      x: Math.max(
        VIEWPORT_MARGIN,
        Math.min(position.x, window.innerWidth - rect.width - VIEWPORT_MARGIN),
      ),
      y: Math.max(
        VIEWPORT_MARGIN,
        Math.min(
          position.y,
          window.innerHeight - rect.height - VIEWPORT_MARGIN,
        ),
      ),
    });
    menu.querySelector<HTMLElement>('[role="menuitem"]')?.focus();
  }, [position]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      if (
        !(event.target instanceof Node) ||
        !menuRef.current?.contains(event.target)
      ) {
        onClose();
      }
    };
    // Capture: the grid stops some events from bubbling, and a scroll anywhere moves the cells under the menu.
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    window.addEventListener("blur", onClose);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
      window.removeEventListener("blur", onClose);
    };
  }, [onClose]);

  const moveFocus = (delta: number): void => {
    const menuItems = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
    const current = menuItems.indexOf(document.activeElement as HTMLElement);
    menuItems[(current + delta + menuItems.length) % menuItems.length]?.focus();
  };

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Cell actions"
      className="gt-context-menu fixed z-1000 min-w-40 rounded-md border border-(--gt-cell-border-color) bg-(--gt-row-bg) p-1 text-(--gt-cell-text-color) shadow-lg outline-none"
      style={{
        ...themeVars,
        left: `${offset.x}px`,
        top: `${offset.y}px`,
        fontFamily: "var(--gt-cell-font-family)",
        fontSize: "var(--gt-cell-font-size)",
      }}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        // The menu is portalled, but React bubbles its keys to the grid: every key stays here.
        event.stopPropagation();
        if (event.key === "Escape" || event.key === "Tab") {
          event.preventDefault();
          onClose();
        } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          moveFocus(event.key === "ArrowDown" ? 1 : -1);
        }
      }}
    >
      {items.map((item) => (
        <button
          key={item.label}
          type="button"
          role="menuitem"
          className="flex w-full cursor-default items-center justify-between gap-6 rounded-sm px-2 py-1.5 text-left outline-none hover:bg-(--gt-row-hover-bg) focus-visible:bg-(--gt-range-bg)"
          onClick={() => {
            item.run();
            onClose();
          }}
        >
          <span>{item.label}</span>
          <span aria-hidden="true" className="opacity-60">
            {item.shortcut}
          </span>
        </button>
      ))}
    </div>
  );
};

/**
 * Right-click menu offering Copy/Paste of the current cell selection, opened at the pointer. It is portalled to
 * `document.body`: inside a transformed ancestor (e.g. a modal) `position: fixed` would be relative to that ancestor
 * instead of the viewport. Mounted only while open, so a closed menu costs nothing.
 */
export const GigatableContextMenu = ({
  position,
  ...props
}: GigatableContextMenuProps) =>
  position && typeof document !== "undefined"
    ? createPortal(<Menu position={position} {...props} />, document.body)
    : null;
