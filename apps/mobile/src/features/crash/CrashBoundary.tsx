import { Component, type ErrorInfo, type ReactNode } from 'react';

import { CrashScreen } from './CrashScreen';
import { useCrashed } from './crashState';

interface CrashBoundaryProps {
  children: ReactNode;
  /** Sends the error to crash reports (telemetry.ts). */
  report: (error: unknown) => void;
}

/** The app under the root: a render error or a fatal error elsewhere (crashState) shows CrashScreen instead. */
export function CrashBoundary({ children, report }: CrashBoundaryProps) {
  const crashed = useCrashed();
  if (crashed) return <CrashScreen />;
  return <RenderBoundary report={report}>{children}</RenderBoundary>;
}

// Error boundaries are still class-only in React.
class RenderBoundary extends Component<CrashBoundaryProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override componentDidCatch(error: Error, _info: ErrorInfo): void {
    this.props.report(error);
  }

  override render(): ReactNode {
    return this.state.failed ? <CrashScreen /> : this.props.children;
  }
}
