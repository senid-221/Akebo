export function AgasekeMark({ className = "" }: { className?: string }) {
  return <svg className={className} viewBox="0 0 100 100" role="img" aria-label="AKEBO agaseke icon">
    <circle cx="50" cy="50" r="45" fill="none" stroke="#c58a42" strokeWidth="4" strokeDasharray="54 14 54 14"/>
    <path d="M27 42 50 23 73 42 68 69Q50 82 32 69Z" fill="#c58a42"/>
    <path d="M32 45 50 31 68 45 64 65Q50 74 36 65Z" fill="#f7f1e6"/>
    <path d="M35 48 65 48M34 56 66 56M37 64 63 64" stroke="#173c31" strokeWidth="4" strokeLinecap="round"/>
    <path d="M27 42 50 23 73 42" fill="none" stroke="#173c31" strokeWidth="5" strokeLinejoin="round"/>
    <path d="M43 24Q50 13 57 24" fill="none" stroke="#173c31" strokeWidth="4" strokeLinecap="round"/>
  </svg>;
}
