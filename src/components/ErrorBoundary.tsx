import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = 'Something unexpected went wrong. Please refresh the page.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error && parsed.error.toLowerCase().includes('quota')) {
        message =
          'Daily database usage limit was reached. Quota resets daily at midnight Pacific time.';
      } else if (parsed.error && parsed.error.toLowerCase().includes('permission')) {
        message =
          'Access was denied for this action. Please make sure you are signed in with a verified email.';
      }
    } catch {
      if (error.message && error.message.length < 180) {
        message = error.message;
      }
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('PortXGPT UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#080A12] text-[#EDF0F7] flex items-center justify-center p-6">
          <div className="w-full max-w-md rounded-2xl bg-[#101424] border border-[#232A45] p-6 space-y-4">
            <div className="flex items-center gap-3 text-rose-300">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h1 className="font-display text-lg font-semibold text-white">PortXGPT hit a snag</h1>
            </div>
            <p className="text-sm text-[#A6B0CC] leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-lg bg-[#6D28D9] hover:bg-[#7C3AED] px-4 py-2 text-sm font-medium text-white transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4" />
              Reload PortXGPT
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
