"use client";

import dynamic from "next/dynamic";
import { Component, type ReactNode } from "react";
import { LampGlyph } from "./lamp-glyph";

const LampScene = dynamic(() => import("./lamp-scene"), {
  ssr: false,
  loading: () => <div className="h-full w-full" />,
});

class SceneBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

type StageProps = {
  color: string;
  glyph: "upright" | "hanging" | "wall";
  stem: number;
  className?: string;
};

export function ProductStage({ color, glyph, stem, className }: StageProps) {
  return (
    <div
      className={`relative overflow-hidden ${className ?? ""}`}
      style={{
        background: `radial-gradient(circle at 50% 56%, ${color}33, transparent 64%), var(--paper-deep)`,
      }}
    >
      <SceneBoundary
        fallback={
          <LampGlyph
            variant={glyph}
            stem={stem}
            color={color}
            className="absolute inset-0 h-full w-full p-10"
          />
        }
      >
        <div className="absolute inset-0">
          <LampScene color={color} />
        </div>
      </SceneBoundary>
    </div>
  );
}
