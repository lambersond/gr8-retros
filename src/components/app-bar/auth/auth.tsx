'use client'

import { useState } from 'react'
import clsx from 'clsx'
import {
  BookOpen,
  ChevronDown,
  LogInIcon,
  LogOutIcon,
  Megaphone,
  MessageCircleQuestion,
  UserCircle,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import ColorModeToggle from '../color-mode-toggle'
import { ThemeAvatarBadge } from './theme-avatar-badge'
import { BoardRoleBadge, PaymentTierBadge } from '@/components/badges'
import { IconButton, Popover } from '@/components/common'
import { LinkSpinner } from '@/components/link-spinner'
import { useAuth } from '@/hooks/use-auth'
import { useModals } from '@/hooks/use-modals'
import { decodeBoardId } from '@/lib/board-id'
import { useBoardMemberships } from '@/providers/board-memberships'
import { useChangelog } from '@/providers/changelog'
import { boardPath } from '@/utils/board-url'

function openSupport() {
  // Sleekplan is bootstrapped in src/app/layout.tsx — its SDK attaches an
  // `open()` method onto window.$sleek after the script loads.
  ;(globalThis as any).$sleek?.open?.()
}

export function Auth() {
  const { user, isAuthenticated, signOut } = useAuth()
  const pathname = usePathname()
  const { openModal } = useModals()
  const { unviewedCount, markAllViewed } = useChangelog()

  if (!isAuthenticated) {
    const signInRedirectTo = pathname?.startsWith('/retro/') ? pathname : '/me'
    return (
      <IconButton
        icon={LogInIcon}
        size='xl'
        intent='primary'
        tooltip='Sign In'
        onClick={() =>
          openModal('SignInModal', { redirectTo: signInRedirectTo } as any)
        }
      />
    )
  }

  const handleWhatsNew = () => {
    markAllViewed()
    ;(globalThis as any).$sleek?.open?.('changelog')
  }

  return (
    <Popover
      asChild
      placement='bottom-end'
      content={
        <div className='w-72 rounded-xl border border-border-light bg-paper shadow-xl overflow-hidden'>
          <div className='relative flex flex-col items-center px-4 pt-4 pb-3 border-b border-border-light'>
            <div className='absolute top-2 left-2'>
              <PaymentTierBadge tier={user.paymentTier} redirectToPlans />
            </div>
            <Image
              src={user.image}
              alt={user.name}
              width={72}
              height={72}
              className='rounded-full border border-border-light'
            />
            <p className='mt-2 font-semibold text-text-primary'>{user.name}</p>
          </div>

          <BoardsSection pathname={pathname} />

          <div className='flex flex-col py-1'>
            <button
              type='button'
              onClick={handleWhatsNew}
              className='flex items-center justify-between gap-3 px-4 py-2 text-sm text-text-primary hover:bg-hover cursor-pointer text-left'
            >
              <span className='flex items-center gap-3'>
                <Megaphone size={18} />
                What&apos;s New
              </span>
              {unviewedCount > 0 && (
                <span className='inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-secondary px-1.5 text-xs font-bold text-white'>
                  {unviewedCount}
                </span>
              )}
            </button>
            <Link
              href='/me'
              className='flex items-center gap-3 px-4 py-2 text-sm text-text-primary hover:bg-hover'
            >
              <UserCircle size={18} />
              My Account
            </Link>
            <Link
              href='/docs'
              className='flex items-center gap-3 px-4 py-2 text-sm text-text-primary hover:bg-hover'
            >
              <BookOpen size={18} />
              Documentation
            </Link>
            <button
              type='button'
              onClick={openSupport}
              className='flex items-center gap-3 px-4 py-2 text-sm text-text-primary hover:bg-hover cursor-pointer text-left'
            >
              <MessageCircleQuestion size={18} />
              Support
            </button>
          </div>

          <div className='flex items-center justify-between gap-2 px-3 py-2 border-t border-border-light'>
            <ColorModeToggle />
            <button
              type='button'
              onClick={() => signOut({ redirectTo: pathname })}
              className='flex items-center gap-1.5 text-sm font-semibold text-danger/80 hover:text-danger cursor-pointer'
            >
              Log out
              <LogOutIcon size={16} />
            </button>
          </div>
        </div>
      }
    >
      <button
        type='button'
        aria-label='Account menu'
        className='relative flex items-center cursor-pointer rounded-full focus:outline-none focus:ring-2 focus:ring-primary'
      >
        <Image
          src={user.image}
          alt={user.name}
          width={36}
          height={36}
          className='rounded-full border border-border-light'
        />
        <ThemeAvatarBadge />
        {unviewedCount > 0 && (
          <span
            aria-label={`${unviewedCount} unviewed changelog updates`}
            className='absolute -top-0.5 -right-0.5 flex size-2.5'
          >
            <span className='absolute inline-flex h-full w-full animate-ping rounded-full bg-secondary opacity-75' />
            <span className='relative inline-flex size-2.5 rounded-full bg-secondary' />
          </span>
        )}
      </button>
    </Popover>
  )
}

function BoardsSection({ pathname }: Readonly<{ pathname: string | null }>) {
  const { boards } = useBoardMemberships()
  const [expanded, setExpanded] = useState(false)

  if (boards.length === 0) return

  return (
    <div className='border-b border-border-light'>
      <button
        type='button'
        onClick={() => setExpanded(prev => !prev)}
        className='w-full flex items-center justify-between px-4 py-2 text-sm font-semibold text-text-primary hover:bg-hover cursor-pointer'
      >
        <span>Boards ({boards.length})</span>
        <ChevronDown
          size={16}
          className={clsx('transition-transform', expanded && 'rotate-180')}
        />
      </button>
      {expanded && (
        <ul className='max-h-60 overflow-y-auto'>
          {boards.map(({ boardId, boardName, role }) => {
            const href = boardPath(boardId)
            // Decoded, as browsers leave signs like & in a typed address alone.
            const isCurrent =
              decodeBoardId(pathname ?? '') === decodeBoardId(href)
            return (
              <li key={boardId}>
                <Link
                  href={href}
                  className='flex items-center gap-2 pl-4 pr-3 py-2 text-sm text-text-primary hover:bg-hover'
                >
                  <span
                    aria-hidden
                    className={clsx(
                      'shrink-0 size-1.5 rounded-full',
                      isCurrent ? 'bg-primary' : 'bg-transparent',
                    )}
                  />
                  <span className='flex-1 truncate'>{boardName}</span>
                  <LinkSpinner />
                  <BoardRoleBadge role={role} variant='simple' />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
