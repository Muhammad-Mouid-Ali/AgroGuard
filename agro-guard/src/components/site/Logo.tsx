/** A leaf inside the corner marks that the pest model draws around a find. */
export default function Logo({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden fill="none">
      <path
        d="M2 9V4a2 2 0 0 1 2-2h5M23 2h5a2 2 0 0 1 2 2v5M30 23v5a2 2 0 0 1-2 2h-5M9 30H4a2 2 0 0 1-2-2v-5"
        stroke="#f4c430"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path d="M24 8c1 9-3 15.5-10 15.5-3 0-5.5-2-5.5-5.3C8.5 11.5 15 8.5 24 8Z" fill="currentColor" />
      <path d="M8 25c2-5 5.5-8.5 10-11" stroke="#1c3a22" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
