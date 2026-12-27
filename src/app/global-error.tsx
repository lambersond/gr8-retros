'use client'

import { ErrorScreen } from '@/components/error-screen'
import './globals.css'

/** For what `error.tsx` is itself inside of: the bar at the top and the modals. */
export default function GlobalErrorPage({
  error,
}: Readonly<{ error: unknown }>) {
  return (
    <html lang='en'>
      <body className='h-dvh bg-page font-sans antialiased'>
        <title>Gr8 Retros</title>
        <ErrorScreen error={error} />
      </body>
    </html>
  )
}
