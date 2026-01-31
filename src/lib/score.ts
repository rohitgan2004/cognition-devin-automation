export interface ConfidenceLevel {
  label: string;
  color: string;
  bgColor: string;
  textColor: string;
}

export function getConfidenceLevel(confidence: number | null): ConfidenceLevel {
  if (confidence === null) {
    return {
      label: "—",
      color: "gray",
      bgColor: "bg-gray-100",
      textColor: "text-gray-600",
    };
  }

  if (confidence >= 0.75) {
    return {
      label: "High",
      color: "green",
      bgColor: "bg-green-50 border border-green-200",
      textColor: "text-green-800",
    };
  }

  if (confidence >= 0.5) {
    return {
      label: "Medium",
      color: "amber",
      bgColor: "bg-amber-50 border border-amber-300",
      textColor: "text-amber-900",
    };
  }

  return {
    label: "Low",
    color: "red",
    bgColor: "bg-red-50 border border-red-200",
    textColor: "text-red-800",
  };
}

export function formatConfidence(confidence: number | null): string {
  if (confidence === null) return "—";
  return `${Math.round(confidence * 100)}%`;
}

export const CONFIDENCE_THRESHOLD = 0.75;
