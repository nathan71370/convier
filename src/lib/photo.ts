/** Deterministic ink colour from a name, so an avatar keeps its identity. */
export function inkFor(name: string): string {
  const hues = [12, 28, 46, 96, 152, 188, 214, 268, 320];
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  return `hsl(${hues[hash % hues.length]} 42% 42%)`;
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  // Guests mostly enter a first name alone; one letter reads better than two.
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
