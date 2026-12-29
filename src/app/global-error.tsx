// src/app/global-error.tsx
// The last resort, when even the header can't be shown. Carries its own few styles, because
// nothing else on the site can be relied on here.
"use client";

export default function SiteError({ retry }: { retry: () => void }) {
  const button = {
    padding: "0.75rem 1.5rem",
    border: 0,
    borderRadius: "2rem",
    background: "#962926",
    color: "#fff",
    font: "inherit",
    cursor: "pointer",
  };
  return (
    <html lang="en">
      <body
        style={{
          display: "grid",
          minHeight: "100vh",
          placeContent: "center",
          margin: 0,
          padding: "1rem",
          fontFamily: "system-ui, sans-serif",
          textAlign: "center",
        }}
      >
        <title>Something went wrong | SIRC Engineering</title>
        <h1>Something went wrong</h1>
        <p>Please try again in a moment.</p>
        <p>
          <button type="button" style={button} onClick={() => retry()}>
            Try again
          </button>
        </p>
      </body>
    </html>
  );
}
