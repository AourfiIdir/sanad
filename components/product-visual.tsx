/** Neutral, unbranded drawing of nutrition bottles, used when a product has no photo. */
export function ProductVisual({ className }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 320 200" fill="none">
      <ellipse cx="160" cy="176" rx="112" ry="9" fill="var(--color-primary)" opacity=".12" />
      {[
        { x: 74, y: 40, s: 0.86, label: "var(--color-apricot)" },
        { x: 192, y: 40, s: 0.86, label: "var(--color-apricot)" },
        { x: 128, y: 18, s: 1, label: "var(--color-primary)" },
      ].map((b) => (
        <g key={b.x} transform={`translate(${b.x} ${b.y}) scale(${b.s})`}>
          <rect x="18" y="0" width="28" height="18" rx="4" fill="var(--color-primary-deep)" />
          <path
            d="M20 18h24v8c0 6 20 10 20 26v96a10 10 0 0 1-10 10H10a10 10 0 0 1-10-10V52c0-16 20-20 20-26z"
            fill="#fff"
            stroke="var(--color-outline-variant)"
            strokeWidth="2"
          />
          <path d="M1 72h62v56H1z" fill={b.label} />
          <path
            d="M32 113c-8-5.6-12-10-12-15a6.2 6.2 0 0 1 12-2 6.2 6.2 0 0 1 12 2c0 5-4 9.4-12 15z"
            fill="#fff"
          />
        </g>
      ))}
    </svg>
  );
}
