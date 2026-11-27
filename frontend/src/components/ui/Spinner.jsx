import { Loader2 } from "lucide-react";

export function Spinner() {
  return <div role="status" className="flex min-h-24 items-center justify-center gap-3 text-sm font-medium text-slate-500 dark:text-slate-400"><Loader2 className="page-accent-icon h-5 w-5 animate-spin" /><span>Loading</span></div>;
}
