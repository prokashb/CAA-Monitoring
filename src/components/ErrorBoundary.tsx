import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isQuotaError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isQuotaError: false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'An unexpected application error occurred.';
    const isQuotaError = raw.toLowerCase().includes('quota exceeded');
    let friendly = raw;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.error === 'string') {
        friendly = `${parsed.error}${parsed.path ? ` (Path: ${parsed.path})` : ''}`;
      }
    } catch {
      // keep raw message
    }
    return {
      hasError: true,
      errorMessage: friendly,
      isQuotaError,
    };
  }

  componentDidCatch(error: Error) {
    console.error('CAA Desk ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-8">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-lg bg-red-50 text-red-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-3 flex-1 min-w-0">
                <h1 className="text-lg font-semibold text-slate-900">
                  {this.state.isQuotaError
                    ? 'Firestore Daily Quota Reached'
                    : 'CAA Desk Encountered a Sync Error'}
                </h1>
                <p className="text-sm text-slate-600 leading-relaxed break-words">
                  {this.state.isQuotaError
                    ? 'The Firestore free-tier daily quota has been reached and resets at midnight Pacific time.'
                    : this.state.errorMessage}
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => window.location.reload()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#1E3A8A] rounded-lg hover:bg-[#172E6E] transition-colors whitespace-nowrap"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Reload Portal
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
