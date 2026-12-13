import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class FirebaseErrorBoundary extends React.Component<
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
      message: error?.message || 'Unexpected cloud sync error.',
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    let parsedError = this.state.message;
    try {
      const json = JSON.parse(this.state.message);
      if (json && typeof json.error === 'string') {
        parsedError = `${json.operationType?.toUpperCase() || 'SYNC'}: ${json.error}`;
      }
    } catch {
      // Keep plain message
    }

    return (
      <div className="min-h-screen bg-[#EEF4F2] flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-2xl bg-white border border-[#FECACA] p-6 space-y-4 shadow-md text-[#17332B]">
          <div className="flex items-center gap-3 text-[#DC2626]">
            <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden="true" />
            <h1 className="font-display text-lg font-bold">
              Sync or permission error
            </h1>
          </div>
          <p className="text-sm text-[#17332B]/80 break-words">
            {parsedError}
          </p>
          <button
            type="button"
            onClick={() => {
              this.setState({ hasError: false, message: '' });
            }}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[#0F766E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0D665F]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Try again</span>
          </button>
        </div>
      </div>
    );
  }
}
