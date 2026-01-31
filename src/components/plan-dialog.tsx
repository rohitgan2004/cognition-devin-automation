"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { ConfidenceBadge } from "@/components/confidence-badge";
import { JsonViewer } from "@/components/json-viewer";
import { CheckCircle, AlertCircle, AlertTriangle, FileCode, MessageSquare, Zap, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { TriageOutput } from "@/lib/types";
import { cn } from "@/lib/utils";

interface PlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  issueNumber: number;
  issueTitle: string;
  triageOutput: TriageOutput | null;
}

const complexityColors = {
  low: "bg-green-50 text-green-800 border border-green-200",
  medium: "bg-amber-50 text-amber-900 border border-amber-300",
  high: "bg-red-50 text-red-800 border border-red-200",
};

const riskLevelColors = {
  low: "bg-green-50 text-green-800 border border-green-200",
  medium: "bg-amber-50 text-amber-900 border border-amber-300",
  high: "bg-red-50 text-red-800 border border-red-200",
};

const reproStatusConfig = {
  reproduced: { label: "Reproduced", icon: CheckCircle, color: "text-green-700" },
  not_reproduced: { label: "Not Reproduced", icon: AlertCircle, color: "text-amber-700" },
  not_applicable: { label: "N/A", icon: AlertCircle, color: "text-gray-500" },
};

const recommendedActionConfig = {
  auto_fixable: { label: "Auto-fixable", color: "bg-green-50 text-green-800 border border-green-200" },
  needs_human_input: { label: "Needs Human Input", color: "bg-amber-50 text-amber-900 border border-amber-300" },
  needs_more_info: { label: "Needs More Info", color: "bg-red-50 text-red-800 border border-red-200" },
};

export function PlanDialog({
  open,
  onOpenChange,
  issueNumber,
  issueTitle,
  triageOutput,
}: PlanDialogProps) {
  if (!triageOutput) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Issue #{issueNumber}</DialogTitle>
            <DialogDescription>{issueTitle}</DialogDescription>
          </DialogHeader>
          <div className="py-8 text-center text-muted-foreground">
            No triage data available yet. Start a triage session first.
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const reproConfig = reproStatusConfig[triageOutput.repro_status || "not_applicable"];
  const ReproIcon = reproConfig.icon;
  const actionConfig = recommendedActionConfig[triageOutput.recommended_action || "needs_human_input"];

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 flex-wrap">
            Issue #{issueNumber}
            <ConfidenceBadge 
              confidence={triageOutput.confidence} 
              confidenceFactors={triageOutput.confidence_factors}
            />
          </DialogTitle>
          <DialogDescription className="text-base">{issueTitle}</DialogDescription>
        </DialogHeader>

        {/* Status badges row */}
        <div className="flex flex-wrap gap-2 pb-2 border-b">
          <Badge className={cn("border-0", complexityColors[triageOutput.estimated_complexity])}>
            {triageOutput.estimated_complexity} complexity
          </Badge>
          <Badge className={cn("border-0", riskLevelColors[triageOutput.risk_level || "medium"])}>
            {triageOutput.risk_level || "medium"} risk
          </Badge>
          <Badge variant="outline" className="gap-1">
            <ReproIcon className={cn("h-3 w-3", reproConfig.color)} />
            {reproConfig.label}
          </Badge>
          <Badge className={cn("border-0", actionConfig.color)}>
            <Zap className="h-3 w-3 mr-1" />
            {actionConfig.label}
          </Badge>
        </div>

        {/* Summary section - always visible */}
        <div className="space-y-2">
          <h3 className="font-semibold text-sm flex items-center gap-2">
            <FileCode className="h-4 w-4" />
            Summary
          </h3>
          <p className="text-sm text-muted-foreground bg-muted/50 p-3 rounded-lg">
            {triageOutput.summary || "No summary available."}
          </p>
        </div>

        {/* Confidence factors - if available */}
        {triageOutput.confidence_factors && triageOutput.confidence_factors.length > 0 && (
          <div className="space-y-2">
            <h3 className="font-semibold text-sm">Confidence Factors</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {triageOutput.confidence_factors.map((factor, i) => (
                <div key={i} className="flex items-start gap-2 text-sm p-2 rounded bg-muted/30">
                  {factor.positive ? (
                    <CheckCircle className="h-4 w-4 text-green-600 mt-0.5 flex-shrink-0" />
                  ) : (
                    <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                  )}
                  <span className="text-muted-foreground">{factor.factor}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <Accordion type="multiple" defaultValue={["plan"]} className="w-full">
          <AccordionItem value="plan">
            <AccordionTrigger>Action Plan ({triageOutput.plan.length} steps)</AccordionTrigger>
            <AccordionContent>
              {triageOutput.plan.length > 0 ? (
                <ol className="list-decimal space-y-2 pl-4 text-sm">
                  {triageOutput.plan.map((step, i) => (
                    <li key={i} className="text-muted-foreground">
                      {step}
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">No plan steps available.</p>
              )}
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="risks">
            <AccordionTrigger>
              Risk Factors
              {triageOutput.risk_factors.length > 0 && (
                <Badge variant="outline" className="ml-2">{triageOutput.risk_factors.length}</Badge>
              )}
            </AccordionTrigger>
            <AccordionContent>
              {triageOutput.risk_factors.length > 0 ? (
                <ul className="space-y-1 text-sm">
                  {triageOutput.risk_factors.map((risk, i) => (
                    <li key={i} className="flex items-start gap-2 text-muted-foreground">
                      <AlertTriangle className="h-4 w-4 text-amber-500 mt-0.5 flex-shrink-0" />
                      {risk}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No risk factors identified.</p>
              )}
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="questions">
            <AccordionTrigger>
              Questions for Human
              {triageOutput.questions_for_human.length > 0 && (
                <Badge variant="outline" className="ml-2">{triageOutput.questions_for_human.length}</Badge>
              )}
            </AccordionTrigger>
            <AccordionContent>
              {triageOutput.questions_for_human.length > 0 ? (
                <ul className="list-disc space-y-1 pl-4 text-sm">
                  {triageOutput.questions_for_human.map((q, i) => (
                    <li key={i} className="text-muted-foreground">
                      {q}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No questions at this time.</p>
              )}
            </AccordionContent>
          </AccordionItem>

          <AccordionItem value="files">
            <AccordionTrigger>
              Files Likely Affected
              {triageOutput.files_likely_affected.length > 0 && (
                <Badge variant="outline" className="ml-2">{triageOutput.files_likely_affected.length}</Badge>
              )}
            </AccordionTrigger>
            <AccordionContent>
              {triageOutput.files_likely_affected.length > 0 ? (
                <ul className="space-y-1 text-sm">
                  {triageOutput.files_likely_affected.map((file, i) => (
                    <li key={i}>
                      <code className="rounded bg-muted px-1.5 py-0.5 text-xs">
                        {file}
                      </code>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground">No specific files identified.</p>
              )}
            </AccordionContent>
          </AccordionItem>

          {triageOutput.suggested_comment && (
            <AccordionItem value="comment">
              <AccordionTrigger>
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-4 w-4" />
                  Suggested Comment for Maintainers
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="relative">
                  <div className="bg-muted/50 p-3 rounded-lg text-sm whitespace-pre-wrap">
                    {triageOutput.suggested_comment}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="absolute top-2 right-2"
                    onClick={() => copyToClipboard(triageOutput.suggested_comment || "")}
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </AccordionContent>
            </AccordionItem>
          )}

          <AccordionItem value="json">
            <AccordionTrigger>Raw JSON</AccordionTrigger>
            <AccordionContent>
              <JsonViewer data={triageOutput} className="max-h-64" />
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </DialogContent>
    </Dialog>
  );
}
