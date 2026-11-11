import type { ReactNode } from 'react';

/**
 * Runs a screen's render function as a child of its error boundary: an error while computing the
 * screen (not only inside its components) is then caught by that boundary.
 */
export function ScreenView({ render }: { readonly render: () => ReactNode }) {
  return render();
}
