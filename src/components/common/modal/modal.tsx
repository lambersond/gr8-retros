'use client'

import { useId, useRef, useEffect, useState } from 'react'
import clsx from 'clsx'
import { X } from 'lucide-react'
import { IconButton } from '../button'
import { useDialogFocus } from './use-dialog-focus'
import type { ModalProps } from './types'

export function Modal(props: Readonly<ModalProps>) {
  return props.isOpen ? <OpenModal {...props} /> : undefined
}

function OpenModal({
  children,
  headerClassName = '',
  onClose,
  title,
  subtitle,
  width = '',
  fullHeight = false,
  fullScreen = false,
  disableContainerStyles = false,
  containerClassName = '',
}: Readonly<ModalProps>) {
  const titleId = useId()
  const dialogRef = useDialogFocus()
  const headerRef = useRef<HTMLDivElement>(null)
  const [headerHeight, setHeaderHeight] = useState(52)

  useEffect(() => {
    if (!headerRef.current) return

    const updateHeaderHeight = () => {
      if (headerRef.current) {
        setHeaderHeight(headerRef.current.offsetHeight)
      }
    }

    updateHeaderHeight()

    const resizeObserver = new ResizeObserver(updateHeaderHeight)
    resizeObserver.observe(headerRef.current)

    return () => {
      resizeObserver.disconnect()
    }
  }, [headerClassName])

  const headerClassNames = clsx(
    'flex justify-between items-center p-3',
    headerClassName,
  )

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return
    // What it was for may be on top of it, such as a list of emoji. React also
    // tells of those.
    const isInside = event.currentTarget.contains(event.target as Node)
    if (isInside && !event.nativeEvent.isComposing) onClose()
  }

  return (
    <div className='fixed inset-0 flex items-center justify-center z-1200'>
      <summary
        className='absolute inset-0 bg-black opacity-75'
        data-testid='modal__backdrop'
        onClick={onClose}
      />
      <div
        ref={dialogRef}
        role='dialog'
        aria-labelledby={titleId}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        data-testid='modal'
        className={clsx(
          'relative bg-paper outline-none z-1500 overflow-hidden shadow-lg h-full sm:rounded-none',
          {
            'sm:rounded-xl max-w-2xl min-w-full sm:min-w-sm sm:w-auto':
              !fullScreen,
            'min-w-full w-full min-h-full': fullScreen,
            'w-sm md:w-md': !fullScreen,
            'sm:h-fit': !fullHeight,
          },
          width,
        )}
      >
        <div className={headerClassNames} ref={headerRef}>
          <div>
            <h2 id={titleId} className='text-2xl font-bold text-text-primary'>
              {title}
            </h2>
            {subtitle}
          </div>
          <IconButton icon={X} label='Close' onClick={onClose} size='lg' />
        </div>
        <div
          style={{
            maxHeight: `calc(100dvh - ${headerHeight}px)`,
            height: fullScreen ? `calc(100dvh - ${headerHeight}px)` : 'auto',
          }}
          className={clsx(
            {
              'overflow-y-auto p-3 h-full md:h-unset': !disableContainerStyles,
            },
            containerClassName,
          )}
        >
          {children}
        </div>
      </div>
    </div>
  )
}
