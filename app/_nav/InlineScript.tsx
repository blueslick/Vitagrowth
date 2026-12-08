'use client';
// Runs a script during HTML parsing, before first paint. Pattern from the Next.js
// "preventing flash before hydration" guide: text/plain on the client keeps React quiet.
export default function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
