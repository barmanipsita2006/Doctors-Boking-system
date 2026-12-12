import { Component, type ErrorInfo, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "./ui/Button";

interface State {
  error: Error | null;
}

/** Catches render-time crashes so a bad screen never blanks the app. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("MediAI render error", error, info.componentStack);
  }

  private reset = () => this.setState({ error: null });

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-bg px-6">
        <div className="card w-full max-w-md p-8 text-center">
          <p className="label-eyebrow">Unexpected error</p>
          <h1 className="mt-2 font-display text-2xl font-semibold text-ink">
            This screen hit a snag
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            Nothing you did caused this. Your data is safe — try reloading this view, or go back
            to the home page.
          </p>
          <pre className="mt-4 max-h-32 overflow-auto rounded-lg bg-surface-2 p-3 text-left font-mono text-[0.7rem] text-muted">
            {error.message}
          </pre>
          <div className="mt-5 flex flex-col justify-center gap-2 sm:flex-row">
            <Button onClick={this.reset} iconLeft={<RefreshCw className="h-4 w-4" aria-hidden="true" />}>
              Reload view
            </Button>
            <Button variant="secondary" onClick={() => window.location.assign("/")}>
              Go home
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
