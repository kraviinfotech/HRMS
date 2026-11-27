const palette = (accent, hover, end, soft, border, text = accent) => ({
  "--page-accent": accent,
  "--page-accent-hover": hover,
  "--page-accent-end": end,
  "--page-accent-soft": soft,
  "--page-accent-border": border,
  "--page-accent-text": text,
});

const themes = {
  "admin:dashboard": palette("#6d4aff", "#5838d8", "#9278ff", "#f2efff", "#ddd4ff"),
  "admin:employees": palette("#0f8b78", "#0b6f61", "#35ae96", "#e8f7f3", "#bce8dc"),
  "admin:attendance": palette("#087f8c", "#066773", "#27a6b1", "#e6f6f7", "#b8e4e6"),
  "admin:shifts": palette("#7c55c7", "#6541a9", "#a284e5", "#f1edfa", "#d7c9f0"),
  "admin:timesheets": palette("#c56b18", "#a9540d", "#e49336", "#fff4e6", "#f4d7b2"),
  "admin:leaves": palette("#c94f68", "#ad3e56", "#e77a88", "#fff0f2", "#f3c5cd"),
  "admin:announcements": palette("#a76a0b", "#875306", "#d89d32", "#fff7e5", "#f0dba9"),
  "admin:notifications": palette("#8750b2", "#6c3c91", "#ad79d1", "#f6effb", "#e0cbed"),
  "admin:birthdays": palette("#bf4383", "#a5326e", "#e66aa8", "#fff0f7", "#f2c5dc"),
  "admin:reports": palette("#4564b5", "#344e96", "#728bd1", "#edf1ff", "#cad5f5"),
  "admin:holidays": palette("#538342", "#3f6c31", "#83aa62", "#f0f7e9", "#d3e5c2"),
  "admin:salary": palette("#16804a", "#11663b", "#42a36b", "#eaf7ef", "#c4e8d0"),
  "admin:joining-letters": palette("#7650a6", "#613e8c", "#9a78c4", "#f4effa", "#dacbea"),
  "admin:documents": palette("#1478a6", "#0d638b", "#39a1c8", "#eaf6fb", "#c1e1ee"),
  "admin:settings": palette("#596b7c", "#435363", "#8495a5", "#eef2f5", "#d0d9e0"),
  "admin:profile": palette("#aa477a", "#8c3563", "#d06b9b", "#fbf0f5", "#edc8da"),
  "admin:change-password": palette("#b9522d", "#963f20", "#da7954", "#fff1eb", "#f0cabb"),
  "employee:dashboard": palette("#137d78", "#0d6661", "#42aaa0", "#e8f7f5", "#bde6e2"),
  "employee:profile": palette("#713db0", "#5c2e94", "#9b6bd0", "#f3edfa", "#d8c8eb"),
  "employee:attendance": palette("#0e7490", "#0b5f76", "#38a3bd", "#e8f6fa", "#bee4ed"),
  "employee:timesheets": palette("#a16207", "#854d0e", "#ca8a04", "#fdf6e8", "#f1dfb5"),
  "employee:leave": palette("#be3455", "#9f2847", "#df607d", "#fff0f3", "#f1c2cd"),
  "employee:salary": palette("#0f766e", "#0c5f59", "#34a399", "#e8f7f5", "#bce5df"),
  "employee:announcements": palette("#92400e", "#78350f", "#c26724", "#fff5eb", "#f0d1b5"),
  "employee:notifications": palette("#8750b2", "#6c3c91", "#ad79d1", "#f6effb", "#e0cbed"),
  "employee:documents": palette("#075985", "#064766", "#1592bd", "#eaf5fa", "#bfdfee"),
};

const publicThemes = {
  login: palette("#126b7a", "#0c5663", "#3b9aab", "#eaf6f8", "#c1e2e8"),
  activate: palette("#4f6d32", "#3d5526", "#7e9b55", "#f1f7e9", "#d4e4bf"),
  "verify-otp": palette("#4766ad", "#354e8e", "#7d96d2", "#eef2ff", "#cbd6f4"),
  "forgot-password": palette("#9352a7", "#743d87", "#b17bc0", "#f7eff9", "#e2cbea"),
  "reset-password": palette("#bd5b35", "#994425", "#dd865e", "#fff2eb", "#f0cbbc"),
  "change-password": palette("#a44454", "#853541", "#cf6978", "#fff0f2", "#efc6cc"),
  "access-denied": palette("#b9364b", "#98283b", "#dc6877", "#fff0f2", "#efc4cc"),
  "not-found": palette("#52616b", "#3c4a53", "#84939b", "#f0f3f5", "#d1dadd"),
};

const defaultTheme = palette("#137d78", "#0d6661", "#42aaa0", "#e8f7f5", "#bde6e2");

export function getPageTheme(pathname) {
  const [, role, ...segments] = pathname.split("/");
  if (publicThemes[role]) return publicThemes[role];
  const route = segments[0] || "dashboard";
  const key = `${role}:${route}`;
  return themes[key] || publicThemes["not-found"] || defaultTheme;
}
