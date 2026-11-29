/** What's wrong with a new program name, in words, or null when it can be saved (D-070). */
import type { Program } from '@/lib/api-types';

const same = (a: string, b: string) => a.trim().toLowerCase().replace(/\s+/g, ' ') === b.trim().toLowerCase().replace(/\s+/g, ' ');

export function programNameProblem(name: string, program: Program, programs: Program[]): string | null {
  if (!name.trim()) return 'Give the program a name.';
  if (programs.some((p) => p.id !== program.id && same(p.name, name))) return 'Another program already has this name.';
  return null;
}
