// src/components/admin/shared/pdf-icon.tsx
// A page marked PDF, drawn like the other line icons (lucide has none).
export const PdfIcon = ({ className }: { className?: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M14 2v5a1 1 0 0 0 1 1h5" />
    <path d="M4 11V4a2 2 0 0 1 2-2h8l6 6v3" />
    <path d="M4 22v-7h1.8a2 2 0 0 1 0 4H4" />
    <path d="M11 15v7h1a2.5 2.5 0 0 0 2.5-2.5v-2A2.5 2.5 0 0 0 12 15z" />
    <path d="M21 15h-3v7M18 18.5h2.5" />
  </svg>
);
