import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'An unexpected rendering error occurred.' };
  }

  componentDidCatch(error: Error) {
    console.error('UI ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F3EC] text-[#252724] flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-[#252724]/15 bg-[#FFFFFF] p-8">
            <p className="text-xs tracking-[0.2em] uppercase text-[#77746C] mb-3">Application Notice</p>
            <h1 className="font-serif text-3xl text-[#123F38] mb-3">Something interrupted this page.</h1>
            <p className="text-sm text-[#252724]/75 mb-6 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#123F38] text-[#F7F3EC] text-sm hover:bg-[#172B3A] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
