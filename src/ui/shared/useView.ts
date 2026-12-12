import { useState } from 'react';

export type View = 'verdict' | 'import' | 'recurring';

// Single view-switching hook for v1 (no router). See ARCHITECTURE.md §8.
export function useView(initial: View = 'verdict') {
  const [view, setView] = useState<View>(initial);
  return { view, setView };
}
