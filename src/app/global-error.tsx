"use client";

import { useEffect } from "react";
import {
  SELF_CONTAINED_FONT_STACKS,
  TYPE_SCALE_REM,
} from "@/lib/type-scale";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[global error boundary]", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#000000",
          color: "#FFFFFF",
          fontFamily: SELF_CONTAINED_FONT_STACKS.body,
        }}
      >
        <div style={{ textAlign: "center", padding: "2rem", maxWidth: "28rem" }}>
          <p
            style={{
              fontSize: TYPE_SCALE_REM.xs,
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.12em",
              color: "#B8B8B8",
              marginBottom: "0.5rem",
            }}
          >
            System failure
          </p>
          <h1 style={{ fontSize: TYPE_SCALE_REM.xl, fontWeight: 600, margin: "0 0 0.5rem" }}>
            Something went wrong
          </h1>
          <p
            style={{
              fontSize: TYPE_SCALE_REM.sm,
              color: "#B8B8B8",
              lineHeight: 1.6,
              marginBottom: "1.5rem",
            }}
          >
            A critical error occurred. Please try again.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0.5rem 1.25rem",
              fontSize: TYPE_SCALE_REM.xs,
              fontWeight: 600,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              color: "#000000",
              background: "#FFFFFF",
              border: "none",
              borderRadius: "4px",
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
