"use client";

import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { getConfidenceLevel, formatConfidence } from "@/lib/score";
import { cn } from "@/lib/utils";
import { CheckCircle, AlertCircle } from "lucide-react";
import type { ConfidenceFactor } from "@/lib/types";

interface ConfidenceBadgeProps {
  confidence: number | null;
  confidenceFactors?: ConfidenceFactor[];
  showPercentage?: boolean;
  className?: string;
}

export function ConfidenceBadge({
  confidence,
  confidenceFactors,
  showPercentage = true,
  className,
}: ConfidenceBadgeProps) {
  const level = getConfidenceLevel(confidence);

  if (confidence === null) {
    return (
      <Badge variant="outline" className={cn("text-gray-500", className)}>
        —
      </Badge>
    );
  }

  const badge = (
    <Badge className={cn(level.bgColor, level.textColor, "border-0 cursor-default", className)}>
      {showPercentage ? formatConfidence(confidence) : level.label}
    </Badge>
  );

  // If no confidence factors, just return the badge
  if (!confidenceFactors || confidenceFactors.length === 0) {
    return badge;
  }

  return (
    <TooltipProvider>
      <Tooltip delayDuration={200}>
        <TooltipTrigger asChild>
          {badge}
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs p-3">
          <div className="space-y-2">
            <p className="font-semibold text-sm">Confidence Factors</p>
            <ul className="space-y-1">
              {confidenceFactors.map((factor, i) => (
                <li key={i} className="flex items-start gap-2 text-xs">
                  {factor.positive ? (
                    <CheckCircle className="h-3.5 w-3.5 text-green-600 mt-0.5 flex-shrink-0" />
                  ) : (
                    <AlertCircle className="h-3.5 w-3.5 text-amber-500 mt-0.5 flex-shrink-0" />
                  )}
                  <span>{factor.factor}</span>
                </li>
              ))}
            </ul>
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
