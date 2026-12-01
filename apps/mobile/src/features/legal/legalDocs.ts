import { z } from 'zod';

// The legal pages. Both are placeholders until store release (step 31) and say so on screen.
export const legalDocSchema = z.enum(['terms', 'privacy']);
export type LegalDoc = z.infer<typeof legalDocSchema>;
