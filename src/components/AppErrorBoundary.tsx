import React from 'react';

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  AppErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    const message =
      error instanceof Error && error.message
        ? error.message
        : 'An unexpected hiccup occurred.';
    return { hasError: true, message };
  }

  componentDidCatch(error: unknown) {
    console.error('Mochi Meadows 2 recovered from runtime error:', error);
  }

  private handleReload = () => {
    try {
      window.location.reload();
    } catch {
      this.setState({ hasError: false, message: '' });
    }
  };

  private handleRetryRender = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-[#1c1328] p-4 text-center text-[#fff9f2]">
        <div className="max-w-md rounded-3xl border-2 border-[#f4d7b2]/35 bg-[#2a1d3a] p-6 shadow-2xl">
          <div className="mb-2 text-3xl">🌸</div>
          <h1 className="font-display text-xl font-bold text-[#ffe6b8]">
            Mochi Paused for a Breath
          </h1>
          <p className="mt-2 text-sm text-[#e8d9f0]">
            The island hit a brief bump. Your progress is auto-saved safely in your browser.
          </p>
          {this.state.message && (
            <p className="mt-2 truncate rounded-xl bg-black/25 px-3 py-1.5 text-xs text-[#cbb8dc]">
              {this.state.message}
            </p>
          )}
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={this.handleRetryRender}
              className="rounded-xl border border-[#ffd89c]/40 bg-[#4b3564] px-4 py-2 text-sm font-bold text-white active:scale-95"
            >
              Resume Game
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="rounded-xl bg-[#ff7aa8] px-4 py-2 text-sm font-bold text-white shadow active:scale-95"
            >
              Reload Island
            </button>
          </div>
        </div>
      </div>
    );
  }
}
