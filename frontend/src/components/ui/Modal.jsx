import { X } from "lucide-react";
import { Button } from "./Button.jsx";

export function Modal({ open, title, children, onClose }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/55 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto overscroll-contain rounded-t-2xl border border-white/70 bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl shadow-slate-950/20 dark:border-slate-700 dark:bg-slate-900 sm:max-h-[88vh] sm:rounded-2xl sm:pb-0">
        <div className="sticky top-0 flex items-center justify-between gap-3 border-b border-slate-100 bg-white/95 px-4 py-3.5 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 sm:px-6 sm:py-4">
          <h2 className="min-w-0 text-base font-semibold tracking-tight text-slate-900 dark:text-white sm:text-lg">{title}</h2>
          <Button variant="ghost" icon={X} onClick={onClose} aria-label="Close" />
        </div>
        <div className="min-w-0 p-4 sm:p-6">{children}</div>
      </div>
    </div>
  );
}
