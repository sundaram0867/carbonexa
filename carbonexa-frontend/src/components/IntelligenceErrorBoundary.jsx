import { Component } from 'react';

class IntelligenceErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Carbonexa intelligence module failed to render.', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <section className="intelligence-module-error" role="alert">
          <strong>This intelligence module could not be displayed.</strong>
          <p>Other workspace sections remain available. Reload the page or select another sample block to continue.</p>
        </section>
      );
    }

    return this.props.children;
  }
}

export default IntelligenceErrorBoundary;
