import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ScreenCrash } from './ScreenCrash.tsx';

/**
 * Error boundary of a screen: an unexpected error while rendering it (or in its effects) shows a
 * recovery message instead of unmounting the whole app. Progress lives above it (useProgress), so
 * nothing recorded is lost. It resets when the screen changes (`resetKey`).
 *
 * A class: React has no hook for error boundaries. The only class component of the app.
 */
export class ScreenBoundary extends Component<
  {
    readonly resetKey: unknown;
    /** Leaves the broken screen (null: only reloading is offered, e.g. at the top level). */
    readonly onHome: (() => void) | null;
    readonly children: ReactNode;
  },
  { readonly failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('Screen failed', error, info.componentStack);
  }

  componentDidUpdate(previous: { readonly resetKey: unknown }): void {
    if (this.state.failed && previous.resetKey !== this.props.resetKey)
      this.setState({ failed: false });
  }

  render(): ReactNode {
    return this.state.failed ? <ScreenCrash onHome={this.props.onHome} /> : this.props.children;
  }
}
