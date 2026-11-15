import { Component, type ReactNode, type ErrorInfo } from 'react';
import { Button } from '@/components/ui/button';
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(_error: Error, _info: ErrorInfo) { /* Keep credentials and game state out of logs. */ }
  render() {
    if (this.state.failed) return <main className="min-h-dvh grid place-items-center p-6"><div className="space-y-4 max-w-md"><h1 className="text-3xl font-display">Table interrupted</h1><p className="text-muted-foreground">Your online game stays saved. Reload to reconnect.</p><Button onClick={() => window.location.reload()}>Reload game</Button></div></main>;
    return this.props.children;
  }
}
