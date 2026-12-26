'use client'

import { SessionProvider } from 'next-auth/react'
import { ThemeProvider as NextThemesProvider } from 'next-themes'
import { AppBar } from '../app-bar'
import { ModalProvider } from '../modals/modal-provider'
import { AuthEnabledContext } from '@/hooks/auth-contexts'
import { BoardMembershipProvider } from '@/providers/board-memberships'
import { ChangelogProvider } from '@/providers/changelog'

export function SessionWrapper({
  isAuthEnabled,
  children,
}: Readonly<{
  isAuthEnabled: boolean
  children: React.ReactNode
}>) {
  return (
    <NextThemesProvider
      attribute='class'
      defaultTheme='system'
      enableSystem
      disableTransitionOnChange
    >
      <main className='group/page bg-page font-sans h-dvh overflow-hidden'>
        <div className='flex flex-col h-full'>
          <Providers isAuthEnabled={isAuthEnabled}>
            <AppBar />
            {children}
            <footer className='mt-auto text-sm text-text-tertiary bg-appbar/10 group-has-data-fills-screen/page:hidden'>
              <p className='p-1 text-center'>
                Gr8 Retros © 2026 • A simple and effective retrospective tool
                for teams
              </p>
            </footer>
          </Providers>
        </div>
      </main>
    </NextThemesProvider>
  )
}

function Providers({
  isAuthEnabled,
  children,
}: Readonly<{ isAuthEnabled: boolean; children: React.ReactNode }>) {
  return (
    <ModalProvider>
      <AuthEnabledContext value={isAuthEnabled}>
        <SessionProvider>
          <BoardMembershipProvider>
            <ChangelogProvider>{children}</ChangelogProvider>
          </BoardMembershipProvider>
        </SessionProvider>
      </AuthEnabledContext>
    </ModalProvider>
  )
}
