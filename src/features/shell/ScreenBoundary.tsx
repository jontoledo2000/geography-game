import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ScreenCrash, type CrashActions } from './ScreenCrash.tsx';

/**
 * Error boundary of a screen: an unexpected error while rendering it (or in its effects) shows a
 * recovery message instead of unmounting the whole app. Progress lives above it (useProgress), so
 * nothing recorded is lost. It resets when the screen changes (`resetKey`).
 *
 * A class: React has no hook for error boundaries. The only class component of the app.
 */
export class ScreenBoundary extends Component<
  CrashActions & { readonly resetKey: unknown; readonly children: ReactNode },
  { readonly failedKey: { readonly key: unknown } | null }
> {
  state: { readonly failedKey: { readonly key: unknown } | null } = { failedKey: null };

  static getDerivedStateFromError(): { failedKey: { key: unknown } } {
    // The key is filled in componentDidCatch (getDerivedStateFromError has no access to props).
    return { failedKey: { key: undefined } };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('Screen failed', error, info.componentStack);
    // Remember on which screen it failed: only leaving that screen resets the boundary. Resetting
    // on the update that brought the failing screen would render it (and run its effects) twice.
    this.setState({ failedKey: { key: this.props.resetKey } });
  }

  componentDidUpdate(): void {
    const failed = this.state.failedKey;
    if (failed && failed.key !== undefined && failed.key !== this.props.resetKey)
      this.setState({ failedKey: null });
  }

  render(): ReactNode {
    const { resetKey: _key, children, ...actions } = this.props;
    void _key;
    return this.state.failedKey ? <ScreenCrash {...actions} /> : children;
  }
}
