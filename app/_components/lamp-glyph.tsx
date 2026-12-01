const shapes = {
  upright: (stem: number) => {
    const stemTop = 168 - stem * 108;
    return (
      <>
        <line
          x1="100"
          y1="168"
          x2="100"
          y2={stemTop}
          strokeWidth="2.5"
          stroke="currentColor"
        />
        <path
          d={`M${100 - 34} ${stemTop} L${100 + 34} ${stemTop} L${100 + 22} ${stemTop - 30} L${100 - 22} ${stemTop - 30} Z`}
          fill="currentColor"
          opacity="0.9"
        />
        <ellipse cx="100" cy="172" rx="34" ry="6" fill="currentColor" opacity="0.35" />
      </>
    );
  },
  hanging: (stem: number) => {
    const shadeTop = 60 + stem * 40;
    return (
      <>
        <line
          x1="100"
          y1="20"
          x2="100"
          y2={shadeTop}
          strokeWidth="1.5"
          stroke="currentColor"
          opacity="0.6"
        />
        <path
          d={`M${100 - 40} ${shadeTop + 34} L${100 + 40} ${shadeTop + 34} L${100 + 20} ${shadeTop} L${100 - 20} ${shadeTop} Z`}
          fill="currentColor"
          opacity="0.9"
        />
        <ellipse cx="100" cy={shadeTop + 34} rx="40" ry="6" fill="currentColor" opacity="0.5" />
      </>
    );
  },
  wall: (stem: number) => {
    const barTop = 120 - stem * 60;
    return (
      <>
        <line
          x1="52"
          y1="40"
          x2="52"
          y2="180"
          strokeWidth="2"
          stroke="currentColor"
          opacity="0.45"
        />
        <line
          x1="52"
          y1={barTop + 18}
          x2="94"
          y2={barTop + 18}
          strokeWidth="2.5"
          stroke="currentColor"
        />
        <rect
          x="94"
          y={barTop}
          width="18"
          height="74"
          rx="8"
          fill="currentColor"
          opacity="0.9"
        />
      </>
    );
  },
};

export function LampGlyph({
  variant,
  stem,
  color,
  className,
}: {
  variant: keyof typeof shapes;
  stem: number;
  color: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 200 200"
      aria-hidden="true"
      className={className}
      style={{ color }}
    >
      <defs>
        <radialGradient id={`glow-${variant}-${stem}`}>
          <stop offset="0%" stopColor={color} stopOpacity="0.55" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="100" cy="120" r="86" fill={`url(#glow-${variant}-${stem})`} />
      {shapes[variant](stem)}
    </svg>
  );
}
