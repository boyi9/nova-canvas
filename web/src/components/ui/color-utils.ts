export const DEFAULT_COLOR_PRESETS = ["#2563eb", "#3b82f6", "#22c55e", "#f97316", "#ef4444", "#a855f7", "#0ea5e9", "#64748b", "#111827", "#ffffff"] as const;

export function normalizeHexColor(value: string): string | null {
    const trimmed = value.trim().toLowerCase();
    if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;
    const shorthand = trimmed.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
    if (shorthand) return `#${shorthand[1]}${shorthand[1]}${shorthand[2]}${shorthand[2]}${shorthand[3]}${shorthand[3]}`;
    return null;
}
