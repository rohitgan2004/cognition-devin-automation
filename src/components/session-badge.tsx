"use client";

import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Loader2, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

interface SessionBadgeProps {
  status: string | null;
  blockedReason?: string;
  className?: string;
}

const statusConfig: Record<
  string,
  { label: string; variant: "default" | "secondary" | "destructive" | "success" | "warning" | "info" | "outline" }
> = {
  working: { label: "Working", variant: "info" },
  blocked: { label: "Blocked", variant: "warning" },
  finished: { label: "Finished", variant: "success" },
  expired: { label: "Expired", variant: "destructive" },
  suspend_requested: { label: "Suspending", variant: "secondary" },
  suspend_requested_frontend: { label: "Suspending", variant: "secondary" },
  resume_requested: { label: "Resuming", variant: "secondary" },
  resume_requested_frontend: { label: "Resuming", variant: "secondary" },
  resumed: { label: "Resumed", variant: "info" },
};

export function SessionBadge({ status, blockedReason, className }: SessionBadgeProps) {
  if (!status) {
    return (
      <Badge variant="outline" className={cn("text-gray-500", className)}>
        —
      </Badge>
    );
  }

  const config = statusConfig[status] || { label: status, variant: "outline" as const };
  const isLoading = ["working", "resumed", "resume_requested", "resume_requested_frontend"].includes(status);
  const isBlocked = status === "blocked";

  const badge = (
    <Badge variant={config.variant} className={cn("gap-1 cursor-default", className)}>
      {isLoading && <Loader2 className="h-3 w-3 animate-spin" />}
      {config.label}
    </Badge>
  );

  // Show tooltip with blocked reason if available
  if (isBlocked && blockedReason) {
    return (
      <TooltipProvider>
        <Tooltip delayDuration={200}>
          <TooltipTrigger asChild>
            {badge}
          </TooltipTrigger>
          <TooltipContent side="bottom" className="max-w-xs p-3">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
              <div>
                <p className="font-semibold text-sm mb-1">Blocked Reason</p>
                <p className="text-xs text-muted-foreground">{blockedReason}</p>
              </div>
            </div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return badge;
}
