import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  override componentDidCatch(error: Error) {
    console.error('Studio ErrorBoundary caught:', error);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF8F4] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#E7E2D8] rounded-xl p-8">
            <h1 className="font-display text-2xl font-semibold text-[#1F2421] mb-2">
              Something interrupted the studio
            </h1>
            <p className="text-sm text-[#5C635D] mb-6 leading-relaxed">
              Your saved work in Firestore is safe. Try reloading the studio or
              checking your connection.
            </p>
            <div className="bg-[#F3EFE7] border border-[#E7E2D8] rounded-lg p-3 text-xs font-mono text-[#1F2421] break-words mb-6">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#1F4E46] text-white text-sm font-medium hover:bg-[#163A34] transition-colors whitespace-nowrap"
            >
              Reload studio
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
