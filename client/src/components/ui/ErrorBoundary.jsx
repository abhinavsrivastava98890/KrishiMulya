import { Component } from 'react';
import { BrandMark } from './BrandMark';

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('[KrishiMulya UI Error]', error, info?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-dvh bg-[#F6F7F1] flex items-center justify-center px-5 py-10">
          <div className="w-full max-w-md rounded-[24px] border border-[#183928]/10 bg-white p-6 text-center shadow-card">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-[#E7F0DF]">
              <BrandMark className="h-8 w-8" />
            </div>
            <h1 className="font-headline text-[20px] font-semibold text-[#183928]">
              Something went wrong
            </h1>
            <p className="mt-2 font-body text-[13.5px] leading-relaxed text-[#536559]">
              This screen hit an unexpected error. Your data is safe — please reload or return to the dashboard.
            </p>
            <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-center">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-[42px] rounded-full bg-[#183928] px-5 text-[13px] font-medium text-white transition hover:bg-[#234F37]"
              >
                Reload page
              </button>
              <a
                href="/"
                className="inline-flex min-h-[42px] items-center justify-center rounded-full border border-[#D9E1D4] bg-white px-5 text-[13px] font-medium text-[#183928] transition hover:bg-[#F1F4EA]"
              >
                Go home
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
