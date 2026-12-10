'use client'

import { type ChangeEvent, useId, useState } from 'react'
import { Checkbox, NumberIncrementor } from '@/components/common'
import { VotingMode } from '@/enums'
import {
  MAX_VOTING_LIMIT,
  MIN_VOTING_LIMIT,
  MULTI_MODE_INFO,
} from '@/providers/retro-board/controls/constants'
import { clampVotingLimit } from '@/providers/retro-board/controls/utils'
import type { StartGuidedVoteFormProps } from './types'

const PRIMARY_BUTTON =
  'bg-primary/85 py-2 px-4 hover:bg-primary rounded-xl text-lg text-text-primary uppercase text-center font-bold cursor-pointer'

const SECONDARY_BUTTON =
  'border border-secondary py-2 px-4 hover:border-primary rounded-xl text-lg text-secondary uppercase text-center font-bold cursor-pointer'

// The vote setup's fields, kept locally until Start voting. Not a <form>: the
// Multi-mode info icon is a button, and inside a form it would submit it.
export function StartGuidedVoteForm({
  limit,
  mode,
  onConfirm,
  onCancel,
}: Readonly<StartGuidedVoteFormProps>) {
  const limitId = useId()
  const [votesPerPerson, setVotesPerPerson] = useState(() =>
    clampVotingLimit(limit),
  )
  const [votingMode, setVotingMode] = useState(mode)

  const handleMultiModeChange = (event: ChangeEvent<HTMLInputElement>) => {
    setVotingMode(event.target.checked ? VotingMode.MULTI : VotingMode.SINGLE)
  }

  const handleStart = () => {
    onConfirm({ limit: votesPerPerson, mode: votingMode })
  }

  return (
    <div className='flex flex-col gap-6 p-2'>
      <p className='text-text-secondary'>
        Choose how many votes each person gets. Everyone sees the number on the
        Vote step.
      </p>
      <div className='flex items-start justify-between gap-4'>
        <div className='flex flex-col gap-1'>
          <label
            htmlFor={limitId}
            className='text-sm text-text-secondary tracking-tight italic'
          >
            Votes per person
          </label>
          <NumberIncrementor
            id={limitId}
            value={votesPerPerson}
            onChange={setVotesPerPerson}
            min={MIN_VOTING_LIMIT}
            max={MAX_VOTING_LIMIT}
          />
        </div>
        <Checkbox
          label='Multi-mode'
          size='lg'
          direction='vertical'
          textDirection='start'
          labelClassName='italic text-sm text-text-secondary'
          onChange={handleMultiModeChange}
          info={MULTI_MODE_INFO}
          checked={votingMode === VotingMode.MULTI}
        />
      </div>
      <div className='flex justify-end gap-2'>
        <button type='button' onClick={onCancel} className={SECONDARY_BUTTON}>
          Not yet
        </button>
        <button
          type='button'
          onClick={handleStart}
          className={PRIMARY_BUTTON}
          autoFocus
        >
          Start voting
        </button>
      </div>
    </div>
  )
}
