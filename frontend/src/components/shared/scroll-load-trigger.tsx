"use client";

import { useEffect, useRef } from "react";

export function ScrollLoadTrigger({
  enabled,
  onLoad,
}: {
  enabled: boolean;
  onLoad: () => void;
}) {
  const targetRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const target = targetRef.current;
    if (!target || !enabled || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) onLoad();
      },
      { rootMargin: "0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [enabled, onLoad]);

  return (
    <span
      aria-hidden="true"
      ref={targetRef}
      style={{
        display: "block",
        height: 1,
        width: "100%",
        gridColumn: "1 / -1",
      }}
    />
  );
}
