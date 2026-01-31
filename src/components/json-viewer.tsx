"use client";

import { cn } from "@/lib/utils";

interface JsonViewerProps {
  data: unknown;
  className?: string;
}

export function JsonViewer({ data, className }: JsonViewerProps) {
  return (
    <pre
      className={cn(
        "overflow-auto rounded-md bg-slate-900 p-4 text-xs text-slate-100",
        className
      )}
    >
      <code>{JSON.stringify(data, null, 2)}</code>
    </pre>
  );
}
