import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export function PageShell({
  children,
  className,
  measure = "wide",
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  measure?: "readable" | "wide" | "full";
}) {
  return (
    <div
      {...props}
      className={cx("ds-page", `ds-page--${measure}`, className)}
    >
      {children}
    </div>
  );
}
