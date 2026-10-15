/** Decorative pitch markings used behind hero areas. Purely visual. */
export function PitchLines({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 240"
      preserveAspectRatio="xMidYMid slice"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <rect x="8" y="8" width="384" height="224" rx="4" />
      <path d="M200 8v224" />
      <circle cx="200" cy="120" r="34" />
      <circle cx="200" cy="120" r="3" fill="currentColor" />
      <rect x="8" y="64" width="62" height="112" />
      <rect x="8" y="94" width="24" height="52" />
      <rect x="330" y="64" width="62" height="112" />
      <rect x="368" y="94" width="24" height="52" />
      <path d="M70 100a34 34 0 0 1 0 40M330 100a34 34 0 0 0 0 40" />
    </svg>
  );
}
