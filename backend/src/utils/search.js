export function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildTextSearchFilter(search, fields) {
  const terms = typeof search === "string" ? search.trim().split(/\s+/).filter(Boolean) : [];
  if (!terms.length || !fields.length) return null;

  return {
    $and: terms.map((term) => {
      const regex = escapeRegex(term);
      return {
        $or: fields.map((field) => ({
          [field]: { $regex: regex, $options: "i" },
        })),
      };
    }),
  };
}
