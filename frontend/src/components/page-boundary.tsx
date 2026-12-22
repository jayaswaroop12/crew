import { Component, Suspense } from 'react'
import type { ReactNode } from 'react'
import { ErrorCard } from '@/components/page-states'

type Props = { children: ReactNode; fallback: ReactNode; resetKey: string }

/**
 * Shows `fallback` while a page is downloading, and a clear message if the download fails or the page crashes.
 * Only a class can catch such errors in React. Going to another page (a new `resetKey`) clears the error.
 */
export class PageBoundary extends Component<Props, { failed: boolean; resetKey: string }> {
  state = { failed: false, resetKey: this.props.resetKey }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  static getDerivedStateFromProps({ resetKey }: Props, state: { resetKey: string }) {
    return resetKey === state.resetKey ? null : { failed: false, resetKey }
  }

  render() {
    if (this.state.failed) {
      return (
        <ErrorCard
          message="This page could not be shown. Check your connection and try again."
          onRetry={() => window.location.reload()}
        />
      )
    }
    return <Suspense fallback={this.props.fallback}>{this.props.children}</Suspense>
  }
}
