import { Component, type ErrorInfo, type ReactNode } from "react";

import { Body, Hero } from "./Hero";

/** Shows a message instead of an empty page when a screen breaks. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <>
        <Hero crumbs={[{ label: "Home", to: "/" }, { label: "Error" }]} title="Something broke" />
        <Body>
          <p role="alert" className="text-lg">
            This screen could not be shown. Your projects are safe.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="button-outline glass self-start"
          >
            Try again
          </button>
        </Body>
      </>
    );
  }
}
