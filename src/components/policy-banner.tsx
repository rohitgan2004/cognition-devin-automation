"use client";

import { Shield, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

interface PolicyBannerProps {
  className?: string;
}

// Policy settings (in a real app, these would come from a config/API)
const POLICY_SETTINGS = {
  autoFixLabels: ["contributor friendly", "good first issue", "help wanted"],
  requireApprovalPaths: ["src/auth/", "src/payments/", "src/security/"],
  maxConfidenceAutoFix: 0.75,
};

export function PolicyBanner({ className }: PolicyBannerProps) {
  const enabledLabels = POLICY_SETTINGS.autoFixLabels.slice(0, 2).join(", ");
  const hasMoreLabels = POLICY_SETTINGS.autoFixLabels.length > 2;

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-4 rounded-lg border bg-muted/30 px-4 py-2.5 text-sm",
        className
      )}
    >
      <div className="flex items-center gap-3">
        <Shield className="h-4 w-4 text-blue-600" />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
          <span>
            <span className="font-medium text-foreground">Auto-fix enabled</span> for{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              {enabledLabels}
              {hasMoreLabels && ` +${POLICY_SETTINGS.autoFixLabels.length - 2}`}
            </code>{" "}
            issues
          </span>
          <span className="hidden sm:inline text-muted-foreground/60">•</span>
          <span className="hidden sm:inline">
            Requires approval for changes in{" "}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              auth/, payments/
            </code>
          </span>
        </div>
      </div>
      <button
        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        onClick={() => {
          // TODO: Open policy settings modal
          console.log("Open policy settings");
        }}
      >
        <Settings className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Configure</span>
      </button>
    </div>
  );
}
