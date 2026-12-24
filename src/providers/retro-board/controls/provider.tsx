import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
} from 'react'
import {
  isFacilitateSessionAvailable,
  useBoardSettings,
} from '../board-settings'
import {
  RetroBoardControlsActionsStoreContext,
  RetroBoardControlsStateStoreContext,
} from './context'
import { createStore } from './store'
import {
  clampVotingLimit,
  elapsedSeconds,
  getVoteSubmission,
  isInResults,
  tallyVotes,
} from './utils'
import { GuidedPhase, VotingMode, VotingState } from '@/enums'
import { useAuth } from '@/hooks/use-auth'
import { useBoardControlsLiveMap } from '@/hooks/use-channel-state'
import { useCountdownTimer } from '@/hooks/use-countdown-timer'
import { useMusic } from '@/hooks/use-music'
import { useVoting } from '@/hooks/use-voting'
import { reportIssue } from '@/utils/telemetry'
import type {
  GuidedVotingConfig,
  RetroBoardControls,
  RetroBoardControlsActions,
  RetroBoardControlsState,
} from './types'
import type { DropdownOption } from '@/components/common'

const TICKING_TRIGGER_AT = 10 // seconds remaining when ticking starts

export function RetroBoardControlsProvider({
  boardId,
  children,
}: Readonly<{
  boardId: string
  children: ReactNode
}>) {
  const {
    user: { id: userId },
  } = useAuth()

  // ---------------------------------------------------------------------------
  // Board settings (defaults)
  // ---------------------------------------------------------------------------
  const { settings } = useBoardSettings()
  const canDiscuss = isFacilitateSessionAvailable(settings)
  const {
    settings: {
      timer: {
        subsettings: {
          defaultDuration: { value: defaultDuration },
        },
      },
      voting: {
        subsettings: {
          votingMode: { choice: defaultVotingMode },
          limit: { value: defaultVotingLimit },
        },
      },
    },
  } = useBoardSettings()

  // ---------------------------------------------------------------------------
  // Core hooks
  // ---------------------------------------------------------------------------
  const { formatted, isRunning, start, pause, setSeconds, secondsLeft } =
    useCountdownTimer({ initialSeconds: defaultDuration, autoStart: false })

  const {
    musicRef,
    dingRef,
    tickingRef,
    isPlaying,
    startMusic,
    pauseMusic,
    changeTrackById,
    selectedTrackOption,
    startTicking,
    stopTicking,
    playDing,
  } = useMusic()

  const {
    boardControls,
    voteSubmissions,
    isReady,
    updateBoardControls,
    updateBoardControlsAndResetVotes,
    setVoteSubmission,
    removeVoteSubmission,
  } = useBoardControlsLiveMap({
    channelName: boardId,
    defaultTimerDuration: defaultDuration,
    defaultVotingMode,
    defaultVotingLimit,
  })

  // The board as of the latest render, for actions that end up as a confirm
  // modal's onConfirm. A modal keeps the callback it was opened with, so one
  // closing over its render's state would tally the votes as they were when
  // the modal opened and drop any submitted while it sat on screen.
  const latestRef = useRef({ boardControls, voteSubmissions, canDiscuss })
  useLayoutEffect(() => {
    latestRef.current = { boardControls, voteSubmissions, canDiscuss }
  }, [boardControls, voteSubmissions, canDiscuss])

  const handleVoteSubmit = useCallback(
    (picks: string[], roundId: string | undefined) =>
      setVoteSubmission(userId, picks, roundId),
    [setVoteSubmission, userId],
  )

  const {
    votes,
    uncountedPicks,
    hasVoted,
    canVote,
    isSubmitting: isSubmittingVotes,
    submitFailed: voteSubmitFailed,
    addMyVote,
    removeMyVote,
    clearMyVotes,
    submitVotes,
  } = useVoting({
    state: boardControls.voting.state,
    roundId: boardControls.voting.roundId,
    mode: boardControls.voting.mode,
    limit: boardControls.voting.limit,
    submitted: getVoteSubmission(voteSubmissions, userId),
    isCounted: isInResults(boardControls.voting.results, userId),
    onSubmit: handleVoteSubmit,
  })

  // ---------------------------------------------------------------------------
  // Sync board-settings defaults → LiveMap
  // ---------------------------------------------------------------------------
  const boardVotingRef = useRef(boardControls.voting)
  boardVotingRef.current = boardControls.voting

  const prevDefaultsRef = useRef({
    mode: defaultVotingMode,
    limit: defaultVotingLimit,
  })
  const prevVotingStateRef = useRef(boardControls.voting.state)

  useEffect(() => {
    const votingState = boardControls.voting.state
    if (votingState === VotingState.OPEN) {
      prevVotingStateRef.current = votingState
      return
    }

    const defaultsChanged =
      prevDefaultsRef.current.mode !== defaultVotingMode ||
      prevDefaultsRef.current.limit !== defaultVotingLimit

    const returnedToIdle =
      prevVotingStateRef.current !== votingState &&
      (votingState === VotingState.IDLE || votingState === VotingState.CLOSED)

    prevDefaultsRef.current = {
      mode: defaultVotingMode,
      limit: defaultVotingLimit,
    }
    prevVotingStateRef.current = votingState

    if (defaultsChanged || returnedToIdle) {
      updateBoardControls({
        voting: {
          ...boardVotingRef.current,
          mode: defaultVotingMode,
          limit: clampVotingLimit(defaultVotingLimit),
        },
      })
    }
  }, [
    boardControls.voting.state,
    defaultVotingMode,
    defaultVotingLimit,
    updateBoardControls,
  ])

  // ---------------------------------------------------------------------------
  // Ticking / ding refs
  // ---------------------------------------------------------------------------
  const isTickingRef = useRef(false)
  const dingPlayedRef = useRef(false)

  // ---------------------------------------------------------------------------
  // Board → local sync
  // ---------------------------------------------------------------------------
  const resetTimerLocally = useCallback(() => {
    stopTicking()
    isTickingRef.current = false
    dingPlayedRef.current = false
  }, [stopTicking])

  const syncTimerFromBoard = useCallback(() => {
    const { timer } = boardControls
    const remaining = timer.remaining ?? defaultDuration
    const diff = elapsedSeconds(timer.startedAt)

    if (timer.isPlaying) start()
    else pause()

    const newSeconds = Math.max(0, remaining - diff)
    if (newSeconds > 0) {
      setSeconds(newSeconds)
    } else {
      setSeconds(0)
      resetTimerLocally()
    }
  }, [
    boardControls,
    defaultDuration,
    pause,
    resetTimerLocally,
    setSeconds,
    start,
  ])

  const syncMusicFromBoard = useCallback(() => {
    const { music } = boardControls
    const boardWantsMusic = music.isPlaying && music.shouldPlay

    const desiredTrackId = music.trackId ?? selectedTrackOption.id
    const needsTrackChange = desiredTrackId !== selectedTrackOption.id

    if (boardWantsMusic) {
      if (needsTrackChange) changeTrackById(desiredTrackId, { autoplay: true })
      if (!isPlaying) startMusic({ force: true })
      return
    }

    if (isPlaying) pauseMusic()
  }, [
    boardControls,
    changeTrackById,
    isPlaying,
    pauseMusic,
    selectedTrackOption.id,
    startMusic,
  ])

  useEffect(() => {
    syncTimerFromBoard()
    syncMusicFromBoard()
  }, [syncTimerFromBoard, syncMusicFromBoard])

  // Reset board state when the local countdown reaches 0.
  const completedRef = useRef(false)

  useEffect(() => {
    const isComplete = secondsLeft === 0 && !isRunning

    if (isComplete && !completedRef.current) {
      completedRef.current = true
      resetTimerLocally()
      updateBoardControls({
        timer: {
          isCompleted: true,
          isPlaying: false,
          remaining: defaultDuration,
          startedAt: undefined,
        },
        music: { ...boardControls.music, shouldPlay: false, isPlaying: false },
      })
    }

    if (!isComplete) {
      completedRef.current = false
    }
  }, [
    secondsLeft,
    isRunning,
    defaultDuration,
    boardControls.music,
    resetTimerLocally,
    updateBoardControls,
  ])

  // ---------------------------------------------------------------------------
  // Ticking / ding effects
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const shouldTick =
      isRunning && secondsLeft <= TICKING_TRIGGER_AT && secondsLeft > 0

    if (shouldTick && !isTickingRef.current) {
      startTicking(secondsLeft)
      isTickingRef.current = true
    }

    if (!shouldTick && isTickingRef.current) {
      stopTicking()
      isTickingRef.current = false
    }

    if (isRunning && secondsLeft < 1.1 && !dingPlayedRef.current) {
      stopTicking()
      isTickingRef.current = false
      setTimeout(playDing, 500)
      dingPlayedRef.current = true
    }

    if (!isRunning || secondsLeft >= TICKING_TRIGGER_AT) {
      dingPlayedRef.current = false
    }
  }, [isRunning, secondsLeft, startTicking, stopTicking, playDing])

  useEffect(() => stopTicking, [stopTicking])

  // ---------------------------------------------------------------------------
  // Board control helpers
  // ---------------------------------------------------------------------------
  const patchTimer = useCallback(
    (patch: Partial<RetroBoardControls['timer']>) => {
      updateBoardControls({ timer: { ...boardControls.timer, ...patch } })
    },
    [boardControls.timer, updateBoardControls],
  )

  const patchMusic = useCallback(
    (patch: Partial<RetroBoardControls['music']>) => {
      updateBoardControls({ music: { ...boardControls.music, ...patch } })
    },
    [boardControls.music, updateBoardControls],
  )

  const patchVoting = useCallback(
    (patch: Partial<RetroBoardControls['voting']>) => {
      updateBoardControls({ voting: { ...boardControls.voting, ...patch } })
    },
    [boardControls.voting, updateBoardControls],
  )

  // ---------------------------------------------------------------------------
  // Timer actions
  // ---------------------------------------------------------------------------
  const togglePlay = useCallback(() => {
    if (isRunning) {
      pause()
      updateBoardControls({
        timer: {
          isCompleted: false,
          isPlaying: false,
          remaining: secondsLeft,
          startedAt: undefined,
        },
        music: { ...boardControls.music, shouldPlay: false },
      })
      return
    }

    start()
    updateBoardControls({
      timer: {
        isCompleted: false,
        isPlaying: true,
        remaining: secondsLeft,
        startedAt: Date.now(),
      },
      music: { ...boardControls.music, shouldPlay: true },
    })
  }, [
    boardControls.music,
    isRunning,
    pause,
    secondsLeft,
    start,
    updateBoardControls,
  ])

  const reset = useCallback(() => {
    resetTimerLocally()
    updateBoardControls({
      timer: {
        isCompleted: false,
        isPlaying: false,
        remaining: defaultDuration,
        startedAt: undefined,
      },
      music: { ...boardControls.music, shouldPlay: false, isPlaying: false },
    })
  }, [
    boardControls.music,
    defaultDuration,
    resetTimerLocally,
    updateBoardControls,
  ])

  const addOneMinute = useCallback(() => {
    const newSeconds = secondsLeft + 60
    setSeconds(newSeconds)
    patchTimer({
      remaining: newSeconds,
      startedAt: isRunning ? Date.now() : undefined,
    })
  }, [isRunning, secondsLeft, setSeconds, patchTimer])

  // ---------------------------------------------------------------------------
  // Music actions
  // ---------------------------------------------------------------------------
  const toggleMusic = useCallback(() => {
    if (isPlaying) {
      patchMusic({ isPlaying: false, shouldPlay: false, trackId: undefined })
    } else {
      patchMusic({
        isPlaying: true,
        shouldPlay: true,
        trackId: selectedTrackOption.id,
      })
    }
  }, [isPlaying, selectedTrackOption.id, patchMusic])

  const changeTrack = useCallback(
    (option: DropdownOption) => patchMusic({ trackId: option.id }),
    [patchMusic],
  )

  const handleManualSecondsChange = useCallback(
    (newSeconds: number) => {
      setSeconds(newSeconds)
      patchTimer({
        remaining: newSeconds,
        startedAt: isRunning ? Date.now() : undefined,
      })
    },
    [isRunning, setSeconds, patchTimer],
  )

  // ---------------------------------------------------------------------------
  // Voting actions
  // ---------------------------------------------------------------------------
  // Opening and resetting a vote each start a fresh, empty set of submissions
  // in the same write as the state change (updateBoardControlsAndResetVotes),
  // so the round changes for everyone at once.
  const openVoting = useCallback(() => {
    updateBoardControlsAndResetVotes({
      voting: { ...boardControls.voting, state: VotingState.OPEN },
    })
  }, [boardControls.voting, updateBoardControlsAndResetVotes])

  // Reads the board at call time (see latestRef): "Close Voting Early?" calls
  // this from its onConfirm, and a vote cast while that sat open must count.
  // Does nothing once someone else has already closed or reset the vote.
  const closeVoting = useCallback(() => {
    const { boardControls: latest, voteSubmissions: submissions } =
      latestRef.current
    if (latest.voting.state !== VotingState.OPEN) return
    updateBoardControls({
      voting: {
        ...latest.voting,
        state: VotingState.CLOSED,
        results: tallyVotes(submissions),
      },
    })
  }, [updateBoardControls])

  const resetVoting = useCallback(() => {
    clearMyVotes()
    updateBoardControlsAndResetVotes({
      voting: { ...boardControls.voting, state: VotingState.IDLE, results: {} },
    })
  }, [boardControls.voting, clearMyVotes, updateBoardControlsAndResetVotes])

  // Only removes this user's own submission; the rest of the board is untouched.
  const undoVoteSubmission = useCallback(() => {
    if (boardControls.voting.state !== VotingState.OPEN) return
    clearMyVotes()
    removeVoteSubmission(userId).catch(() => {
      reportIssue('vote_undo_failed')
    })
  }, [boardControls.voting.state, userId, removeVoteSubmission, clearMyVotes])

  // Adjustable even while a vote is open: the guided Vote phase opens voting
  // automatically, so the facilitator sets the allowance/mode during the open
  // vote. In the manual flow these are only surfaced while IDLE, so allowing
  // OPEN here changes nothing there. Changing the limit only moves the per-user
  // cap; already-submitted votes are untouched.
  const setVotingMode = useCallback(
    (mode: VotingMode) => {
      patchVoting({ mode })
    },
    [patchVoting],
  )

  const setVotingLimit = useCallback(
    (limit: number) => {
      patchVoting({ limit: clampVotingLimit(limit) })
    },
    [patchVoting],
  )

  // ---------------------------------------------------------------------------
  // Facilitator mode actions
  // ---------------------------------------------------------------------------
  const toggleFacilitatorMode = useCallback(() => {
    const willBeActive = !boardControls.facilitatorMode.isActive
    updateBoardControls({
      facilitatorMode: {
        isActive: willBeActive,
        skippedIds: [],
      },
      // Releasing the chosen facilitator when ending a session avoids carrying
      // over a stale choice into the next retro.
      ...(willBeActive ? {} : { chosenFacilitatorId: undefined }),
    })
  }, [boardControls.facilitatorMode.isActive, updateBoardControls])

  // The chosen facilitator's "All votes are in" answer in a normal session:
  // close the vote and, when the board has Facilitator Mode, start discussing
  // in the same write. Chaining closeVoting() + toggleFacilitatorMode() races
  // on compact() and trips the Ably rate limit (see handleEndFacilitation in
  // facilitator-view.tsx); one write also means the closed vote never lands
  // without facilitation, which would offer Start Discussions on top. Reads
  // the board at call time and does nothing once the vote has been closed or
  // a guided session (which owns voting) has started.
  const closeVotingAndDiscuss = useCallback(() => {
    const {
      boardControls: latest,
      voteSubmissions: submissions,
      canDiscuss,
    } = latestRef.current
    if (latest.voting.state !== VotingState.OPEN || latest.guided?.isActive) {
      return
    }
    updateBoardControls({
      voting: {
        ...latest.voting,
        state: VotingState.CLOSED,
        results: tallyVotes(submissions),
      },
      ...(canDiscuss
        ? { facilitatorMode: { isActive: true, skippedIds: [] } }
        : {}),
    })
  }, [updateBoardControls])

  // Ends a facilitated discussion and the vote it was discussing in one write
  // (sequential resetVoting + toggleFacilitatorMode writes raced on stale
  // reads), releasing the chosen facilitator.
  const endFacilitation = useCallback(() => {
    clearMyVotes()
    updateBoardControlsAndResetVotes({
      voting: { ...boardControls.voting, state: VotingState.IDLE, results: {} },
      facilitatorMode: { isActive: false, skippedIds: [] },
      chosenFacilitatorId: undefined,
    })
  }, [boardControls.voting, clearMyVotes, updateBoardControlsAndResetVotes])

  // ---------------------------------------------------------------------------
  // Guided (Parabol-style) mode actions
  //
  // Each phase transition writes the phase's full canonical snapshot in ONE
  // updateBoardControls call. Every call is a separate Ably `set` that re-reads
  // state via compact(); chaining openVoting()/closeVoting()/toggleFacilitatorMode()
  // in a tick races on that stale read and trips the channel rate limit (see
  // handleEndFacilitation in facilitator-view.tsx). Batching keeps Next/Back
  // atomic and makes them symmetric, so entering a phase from either direction
  // just re-applies that phase's snapshot.
  // ---------------------------------------------------------------------------
  const applyGuidedPhase = useCallback(
    (
      phase: GuidedPhase,
      isActive: boolean,
      votingConfig?: GuidedVotingConfig,
    ) => {
      const base = latestRef.current.boardControls

      // Local picks are dropped by useVoting when the voting state leaves
      // OPEN, and hasVoted follows the shared submissions, so nothing is
      // cleared eagerly here: doing so flashed the "I'm done" button a frame
      // before the synced state caught up when stepping out of the Vote phase.

      if (phase === GuidedPhase.VOTE) {
        // Fresh voting session each time Vote is entered, carrying the
        // allowance and mode the session lead picked on the way in (when
        // given) so everyone gets them along with the open vote.
        return updateBoardControlsAndResetVotes({
          guided: { isActive, phase },
          voting: {
            ...base.voting,
            ...(votingConfig
              ? {
                  limit: clampVotingLimit(votingConfig.limit),
                  mode: votingConfig.mode,
                }
              : {}),
            state: VotingState.OPEN,
            results: {},
          },
          facilitatorMode: { isActive: false, skippedIds: [] },
        })
      }

      if (phase === GuidedPhase.DISCUSS) {
        // Tally the submissions as they are now (latestRef), then hand off to
        // the facilitator stack view (mirrors closeVoting + starting
        // facilitator mode).
        return updateBoardControls({
          guided: { isActive, phase },
          voting: {
            ...base.voting,
            state: VotingState.CLOSED,
            results: tallyVotes(latestRef.current.voteSubmissions),
          },
          facilitatorMode: { isActive: true, skippedIds: [] },
        })
      }

      // Reflect / Group: no voting, no facilitation.
      return updateBoardControlsAndResetVotes({
        guided: { isActive, phase },
        voting: { ...base.voting, state: VotingState.IDLE, results: {} },
        facilitatorMode: { isActive: false, skippedIds: [] },
      })
    },
    [updateBoardControls, updateBoardControlsAndResetVotes],
  )

  // Reads the board at call time: a free board asks the server first, and
  // someone else's session may have started by the time it answers.
  const startGuidedRetro = useCallback(async () => {
    if (latestRef.current.boardControls.guided?.isActive) return
    await applyGuidedPhase(GuidedPhase.REFLECT, true)
  }, [applyGuidedPhase])

  const setGuidedPhase = useCallback(
    (phase: GuidedPhase, votingConfig?: GuidedVotingConfig) => {
      applyGuidedPhase(phase, true, votingConfig)
    },
    [applyGuidedPhase],
  )

  const endGuidedRetro = useCallback(() => {
    updateBoardControlsAndResetVotes({
      guided: { isActive: false, phase: GuidedPhase.REFLECT },
      voting: { ...boardControls.voting, state: VotingState.IDLE, results: {} },
      facilitatorMode: { isActive: false, skippedIds: [] },
      chosenFacilitatorId: undefined,
    })
  }, [boardControls.voting, updateBoardControlsAndResetVotes])

  // ---------------------------------------------------------------------------
  // Stores
  // ---------------------------------------------------------------------------
  const stateStoreRef = useRef(
    createStore<RetroBoardControlsState>({
      boardControls,
      isReady,
      formatted,
      isRunning,
      secondsLeft,
      play: isPlaying,
      musicRef,
      tickingRef,
      dingRef,
      selectedTrackOption,
      votes,
      uncountedPicks,
      voteSubmissions,
      hasVoted,
      canVote,
      isSubmittingVotes,
      voteSubmitFailed,
    }),
  )

  const actionsStoreRef = useRef(
    createStore<RetroBoardControlsActions>({
      togglePlay,
      reset,
      addOneMinute,
      setSeconds: handleManualSecondsChange,
      toggleMusic,
      changeTrack,
      updateBoardControls,
      addMyVote,
      removeMyVote,
      clearMyVotes,
      submitVotes,
      undoVoteSubmission,
      openVoting,
      closeVoting,
      resetVoting,
      setVotingMode,
      setVotingLimit,
      toggleFacilitatorMode,
      closeVotingAndDiscuss,
      endFacilitation,
      startGuidedRetro,
      setGuidedPhase,
      endGuidedRetro,
    }),
  )

  useLayoutEffect(() => {
    stateStoreRef.current.setState({
      boardControls,
      isReady,
      formatted,
      isRunning,
      secondsLeft,
      play: isPlaying,
      musicRef,
      tickingRef,
      dingRef,
      selectedTrackOption,
      votes,
      uncountedPicks,
      voteSubmissions,
      hasVoted,
      canVote,
      isSubmittingVotes,
      voteSubmitFailed,
    })
  }, [
    boardControls,
    isReady,
    formatted,
    isRunning,
    secondsLeft,
    isPlaying,
    musicRef,
    tickingRef,
    dingRef,
    selectedTrackOption,
    votes,
    uncountedPicks,
    voteSubmissions,
    hasVoted,
    canVote,
    isSubmittingVotes,
    voteSubmitFailed,
  ])

  useLayoutEffect(() => {
    actionsStoreRef.current.setState({
      togglePlay,
      reset,
      addOneMinute,
      setSeconds: handleManualSecondsChange,
      toggleMusic,
      changeTrack,
      updateBoardControls,
      addMyVote,
      removeMyVote,
      clearMyVotes,
      submitVotes,
      undoVoteSubmission,
      openVoting,
      closeVoting,
      resetVoting,
      setVotingMode,
      setVotingLimit,
      toggleFacilitatorMode,
      closeVotingAndDiscuss,
      endFacilitation,
      startGuidedRetro,
      setGuidedPhase,
      endGuidedRetro,
    })
  }, [
    togglePlay,
    reset,
    addOneMinute,
    handleManualSecondsChange,
    toggleMusic,
    changeTrack,
    updateBoardControls,
    addMyVote,
    removeMyVote,
    clearMyVotes,
    submitVotes,
    undoVoteSubmission,
    openVoting,
    closeVoting,
    resetVoting,
    setVotingMode,
    setVotingLimit,
    toggleFacilitatorMode,
    closeVotingAndDiscuss,
    endFacilitation,
    startGuidedRetro,
    setGuidedPhase,
    endGuidedRetro,
  ])

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  return (
    <RetroBoardControlsStateStoreContext.Provider value={stateStoreRef.current}>
      <RetroBoardControlsActionsStoreContext.Provider
        value={actionsStoreRef.current}
      >
        {children}
      </RetroBoardControlsActionsStoreContext.Provider>
    </RetroBoardControlsStateStoreContext.Provider>
  )
}
