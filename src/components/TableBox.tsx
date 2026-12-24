import React, { useEffect, useRef, useState } from "react";

/** A wide table scrolls sideways in its own box, edge to edge on a phone, instead of widening the page. */
const TableBox: React.FC<React.ComponentProps<"table">> = (props) => {
  const box = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);

  // Safari's Tab skips a box that scrolls unless it has a tabindex; on a box that fits, one would be an empty stop.
  useEffect(() => {
    const el = box.current!;
    const observer = new ResizeObserver(() => setScrolls(el.scrollWidth > el.clientWidth));
    observer.observe(el);
    observer.observe(el.firstElementChild!);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={box}
      {...(scrolls && { tabIndex: 0, role: "group", "aria-label": "Scrollable table" })}
      className="-mx-4 overflow-x-auto px-4 outline-offset-[-2px] sm:mx-0 sm:px-0"
    >
      <table {...props} />
    </div>
  );
};

export default TableBox;
