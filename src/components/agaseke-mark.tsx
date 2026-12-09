import { Sprout } from "lucide-react";

/** Uses the established Lucide Sprout mark as AKEBO's app mark.
 * A supplied official AKEBO logo asset can replace this mark without changing layout. */
export function AgasekeMark({ className = "" }: { className?: string }) {
  return <Sprout className={className} role="img" aria-label="AKEBO agriculture mark" strokeWidth={1.8} />;
}
