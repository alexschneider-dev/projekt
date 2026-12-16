import { cn } from "@/lib/utils";
import type { ReactNode } from "react";


export function Disclosure({
  title,
  compact = false,
  children,
}: {
  title: string;
  compact?: boolean;
  children: ReactNode;
}) {
  return (
    <details className={cn("min-w-0 rounded-lg border border-border px-4 open:pb-4", compact && "max-w-md")}>
      <summary className="cursor-pointer py-3 text-sm font-medium focus-visible:outline-primary">
        {title}
      </summary>
      {children}
    </details>
  );
}
