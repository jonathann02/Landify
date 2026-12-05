import { Component, type ReactNode } from "react";

interface PageErrorBoundaryProps {
  children: ReactNode;
  message: string;
  reloadLabel: string;
}

export class PageErrorBoundary extends Component<PageErrorBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main id="main-content" tabIndex={-1} className="space-y-4 p-6 text-white">
        <h1 role="alert" className="text-xl">{this.props.message}</h1>
        <button type="button" className="rounded-full border border-white/50 px-4 py-2" onClick={() => window.location.reload()}>
          {this.props.reloadLabel}
        </button>
      </main>
    );
  }
}
