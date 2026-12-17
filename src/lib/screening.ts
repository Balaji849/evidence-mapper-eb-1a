const rules: [RegExp, string][] = [
  [/\b(?:https?:\/\/|mongodb(?:\+srv)?:\/\/)\S+/gi, "link"],
  [/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi, "email"],
  [/\b(?:api[_ -]?key|password|token|secret)\s*[:=]\s*\S+|\b(?:re_|sk-)[\w-]{12,}/gi, "secret"],
  [/\b(?:project|codename|client|customer)\s+["']?[A-Z][\w.-]*/gi, "internal name"],
  [/\b(?:\d{1,3}\.){3}\d{1,3}\b|\b[A-Z]{1,3}\d{6,}\b|\+?\d[\d ().-]{6,}\d/g, "identifier"],
  [/(?:[$€£₹]\s*\d[\d,.]*|(?:\d[\d,.]*)\s*(?:%|million\b|billion\b|users\b|transactions\b))/gi, "metric"],
];

export function screenDraft(value: string) {
  const flags = new Set<string>();
  try {
    let summary = value.trim();
    for (const [pattern, label] of rules) {
      summary = summary.replace(pattern, () => {
        flags.add(label);
        return "[" + label + "]";
      });
    }
    return { summary, flags: [...flags] };
  } catch {
    return null;
  }
}
