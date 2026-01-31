"use client";

import { GitPullRequest } from "lucide-react";
import { cn } from "@/lib/utils";

interface PrLinkProps {
  url: string | null;
  className?: string;
}

export function PrLink({ url, className }: PrLinkProps) {
  if (!url) {
    return <span className="text-gray-400">—</span>;
  }

  // Extract PR number from URL
  const prNumber = url.match(/\/pull\/(\d+)/)?.[1];

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "inline-flex items-center gap-1 text-sm text-blue-600 hover:text-blue-800 hover:underline",
        className
      )}
    >
      <GitPullRequest className="h-4 w-4" />
      #{prNumber || "PR"}
    </a>
  );
}
