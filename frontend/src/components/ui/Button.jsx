import { Loader2 } from "lucide-react";

const variants = {
  primary: "page-primary-button text-white shadow-sm hover:-translate-y-0.5 hover:shadow-md",
  secondary: "border border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800",
  danger: "bg-rose-600 text-white shadow-sm shadow-rose-900/10 hover:-translate-y-0.5 hover:bg-rose-700 disabled:bg-rose-300",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white",
};

export function Button({
  children,
  variant = "primary",
  loading = false,
  loadingLabel = "Saving...",
  className = "",
  icon: Icon,
  disabled,
  size = "md",
  type = "button",
  ...props
}) {
  return (
    <button
      className={`focus-ring inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition duration-150 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60 ${size === "sm" ? "min-h-8 px-2.5 py-1 text-xs" : "min-h-10 px-4 py-2 text-sm"} ${variants[variant]} ${className}`}
      {...props}
      disabled={loading || disabled}
      type={type}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : Icon ? <Icon className="h-4 w-4" /> : null}
      <span>{loading ? loadingLabel : children}</span>
    </button>
  );
}
