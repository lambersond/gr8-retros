'use client'

import { SessionProvider } from 'next-auth/react'
import { ThemeProvider as NextThemesProvider } from 'next-themes'
import { AppBar } from '../app-bar'
import { ModalProvider } from '../modals/modal-provider'
import { AuthEnabledContext } from '@/hooks/auth-contexts'
import { AblyIdentityGuard, AblyProvider } from '@/providers/ably'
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
      <main className='bg-page font-sans h-screen overflow-hidden'>
        <div className='flex flex-col h-full'>
          <Providers isAuthEnabled={isAuthEnabled}>
            <AppBar />
            {children}
            <footer className='mt-auto text-sm text-text-tertiary bg-appbar/10'>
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
    <AblyProvider>
      <ModalProvider>
        <AuthEnabledContext value={isAuthEnabled}>
          <SessionProvider>
            <AblyIdentityGuard />
            <BoardMembershipProvider>
              <ChangelogProvider>{children}</ChangelogProvider>
            </BoardMembershipProvider>
          </SessionProvider>
        </AuthEnabledContext>
      </ModalProvider>
    </AblyProvider>
  )
}
