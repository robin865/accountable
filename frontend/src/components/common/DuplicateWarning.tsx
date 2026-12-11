import { AlertTriangle } from "lucide-react";

export function DuplicateWarning({ message }: { message: string }) {
  return (
    <div className="warning-banner" role="status">
      <AlertTriangle size={16} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
