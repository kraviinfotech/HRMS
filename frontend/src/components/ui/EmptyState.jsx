import { Inbox } from "lucide-react";

export function EmptyState({ title = "Nothing here yet", action }) {
  return (
    <div className="flex min-h-48 flex-col items-center justify-center gap-3 p-8 text-center text-slate-500 dark:text-slate-400">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500"><Inbox className="h-5 w-5" /></span>
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</p>
      {action}
    </div>
  );
}
