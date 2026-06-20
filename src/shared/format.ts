// Pure helpers shared by the Worker (size limits, API labels) and the React
// client (rendering the view page). No DOM or Workers globals — just TextEncoder,
// which exists in both runtimes.

export function byteLength(s: string): number {
  return new TextEncoder().encode(s).length;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export function expiresLabel(expiresAt: number | null): string {
  if (!expiresAt) return "Never expires";
  const ms = expiresAt - Date.now();
  if (ms <= 0) return "Expired";
  const mins = Math.round(ms / 60000);
  if (mins < 60) return `Expires in ${mins} min`;
  const hrs = Math.round(mins / 60);
  if (hrs < 48) return `Expires in ${hrs} h`;
  return `Expires in ${Math.round(hrs / 24)} days`;
}
