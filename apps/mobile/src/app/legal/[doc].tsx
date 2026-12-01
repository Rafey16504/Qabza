import { Redirect, useLocalSearchParams } from 'expo-router';

import { legalDocSchema } from '@/features/legal/legalDocs';
import { LegalScreen } from '@/features/legal/LegalScreen';

export default function LegalRoute() {
  const params = useLocalSearchParams<{ doc?: string }>();
  const doc = legalDocSchema.safeParse(params.doc);
  if (!doc.success) return <Redirect href="/" />;
  return <LegalScreen doc={doc.data} />;
}
