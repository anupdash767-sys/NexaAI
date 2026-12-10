export function BrandMark({ large = false }: { large?: boolean }) {
  return (
    <svg
      className={large ? "brand-mark brand-mark-large" : "brand-mark"}
      viewBox="0 0 48 48"
      fill="none"
      aria-label="NexaAI"
    >
      <path
        d="M11 35V13l26 22V13"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="m11 13 26 22" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
    </svg>
  );
}
