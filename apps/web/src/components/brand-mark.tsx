/** The logo: a business and a lender as two circles, the match between them filled in. */
export function BrandMark({ className = 'size-6' }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={`${className} shrink-0 text-primary`}>
      <circle cx="9" cy="12" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="15" cy="12" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <path d="M12 6.52A6.25 6.25 0 0 1 12 17.48A6.25 6.25 0 0 1 12 6.52Z" fill="currentColor" />
    </svg>
  );
}
