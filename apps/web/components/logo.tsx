/** The Nexora ERP mark — a bold "N" built from three rounded strokes, kept simple so it reads clearly down to favicon size. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} role="img" aria-label="Nexora ERP">
      <rect width="32" height="32" rx="8" fill="#4f46e5" />
      <line x1="10.25" y1="8" x2="10.25" y2="24" stroke="white" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="21.75" y1="8" x2="21.75" y2="24" stroke="white" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="10.25" y1="8" x2="21.75" y2="24" stroke="white" strokeWidth="4.5" strokeLinecap="round" />
    </svg>
  );
}
