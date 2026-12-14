/** Gabungkan nama kelas opsional; nilai false/undefined diabaikan. */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ');
}
