import { Component } from 'react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Keep the console useful during development; no external telemetry.
    console.error('Chardho UI error:', error, info);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6 dark:bg-ink-950">
          <div className="w-full max-w-md space-y-4 rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xl dark:border-white/10 dark:bg-ink-900">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/10 text-2xl">
              !
            </div>
            <div className="space-y-1">
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Something went wrong
              </h1>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                The campus app hit an unexpected error. Reloading usually fixes it — your data is safe
                in the institute database.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full rounded-xl bg-brand-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-brand-500"
            >
              Reload the site
            </button>
            <a href="/" className="block text-[11px] font-bold text-slate-500 hover:text-brand-600">
              Back to the home page
            </a>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
