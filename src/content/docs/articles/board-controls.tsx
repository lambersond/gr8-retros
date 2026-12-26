import { CirclePause, CirclePlay, CircleStop, Hammer, Move } from 'lucide-react'
import { BoardRoleBadge } from '@/components/badges'
import { BoardRole } from '@/enums'

export default function BoardControls() {
  return (
    <>
      <h1 className='pt-8'>Board Controls</h1>
      <p>
        Board Controls are located at the top-center of the retro board and are
        typically viewed as a timer. The controls give facilitators and
        participants quick access to the timer, music, voting, and facilitation
        features.
      </p>

      <p className='text-sm text-text-secondary italic'>
        Note: If the overall setting for a board control is turned off, its
        related icon will not appear in the control bar indicators and the
        control will not be available when the panel is expanded.
      </p>

      <h2>Timer</h2>
      <p>
        The timer provides a shared countdown visible to everyone on the board.
        Use it to time-box phases of your retrospective.
      </p>
      <ul>
        <li>
          Set the duration using the time input. The default duration is
          configured in board settings (5 minutes by default).
        </li>
        <li>
          Press <strong>Play</strong> to start the countdown. Press again to{' '}
          <strong>Pause</strong>.
        </li>
        <li>
          Use <strong>+1 min</strong> to extend the timer on the fly.
        </li>
        <li>
          Press <strong>Reset</strong> (visible while running) to return to the
          configured default duration.
        </li>
        <li>
          A time-remaining indicator is always visible in the control bar so
          participants can see the countdown at a glance.
        </li>
      </ul>
      <p>
        When the timer is restricted, only{' '}
        <BoardRoleBadge variant='simple' role={BoardRole.FACILITATOR} /> and
        above can start, pause, or reset it. All participants can still see the
        countdown.
      </p>

      <h2>Music</h2>
      <p>
        Background music helps set the mood during writing and brainstorming
        phases. The music controls let you pick a track and manage playback.
      </p>
      <ul>
        <li>
          Open the track picker to choose from the available ambient tracks.
        </li>
        <li>
          Use{' '}
          <CirclePlay size={16} className='inline-block align-text-bottom' />{' '}
          <strong>Play</strong>,{' '}
          <CirclePause size={16} className='inline-block align-text-bottom' />{' '}
          <strong>Pause</strong>, and{' '}
          <CircleStop size={16} className='inline-block align-text-bottom' />{' '}
          <strong>Stop</strong> to control playback.
        </li>
        <li>Adjust the volume with the volume slider.</li>
        <li>
          A music status indicator in the control bar shows whether music is
          currently playing.
        </li>
        <li>
          If music is playing when a timer ends, the music will also stop
          automatically.
        </li>
      </ul>
      <p>
        When music is restricted, only{' '}
        <BoardRoleBadge variant='simple' role={BoardRole.FACILITATOR} /> and
        above can change the track, start, or stop playback.
      </p>

      <h2>Voting</h2>
      <p>
        The board supports two forms of voting: <strong>Upvoting</strong> for
        quick, lightweight signaling and <strong>Structured Voting</strong> for
        formal prioritization. Both can be enabled simultaneously.
      </p>

      <h3>Upvoting</h3>
      <p>
        Upvoting is a lightweight alternative to structured voting. Each
        participant can cast a single upvote per card at any time (when the
        feature is enabled) to signal agreement or importance. Unlike structured
        voting, upvoting does not have open/close phases &mdash; it is always
        available.
      </p>
      <ul>
        <li>Click the upvote button on a card to add your vote.</li>
        <li>
          The upvote count is displayed directly on the card for everyone to
          see.
        </li>
        <li>
          An optional upvote limit can cap how many upvotes each participant can
          give across the board.
        </li>
      </ul>

      <h3>Structured Voting</h3>
      <p>
        Structured voting lets the team formally prioritize discussion topics. A
        voting session moves through three phases. With structured voting, if
        multi-mode is enabled a single participant can place multiple votes on
        the same card, unlike upvoting where each participant gets one vote per
        card.
      </p>

      <h4>1. Start Vote</h4>
      <p>
        Before opening a vote, configure the session. Set the number of votes
        per participant and choose the voting mode:
      </p>
      <ul>
        <li>
          <strong>Single mode:</strong> Each participant can vote for a card at
          most once.
        </li>
        <li>
          <strong>Multi mode:</strong> Participants can place multiple votes on
          the same card.
        </li>
      </ul>
      <p>
        Click <strong>Start Voting</strong> to open the vote. All eligible
        participants will see vote indicators appear on cards.
      </p>

      <h4>2. Active Vote</h4>
      <p>While voting is open:</p>
      <ul>
        <li>
          Participants click cards to pick them. A <strong>Picked</strong> badge
          shows how many of their votes are on each card.
        </li>
        <li>
          <strong>Clear</strong> takes your picks off a card again until you
          have cast them.
        </li>
        <li>
          Press the green <strong>Cast</strong> button at the top to submit your
          votes. It says how many you have picked, and you don&rsquo;t have to
          use them all. The badges then change to <strong>Voted</strong>.
        </li>
        <li>
          Picks you haven&rsquo;t cast don&rsquo;t count. If voting closes
          first, a note in the header tells you so.
        </li>
        <li>
          A progress bar in the controls shows how many participants have
          submitted their votes.
        </li>
        <li>
          The facilitator can end the vote early by clicking{' '}
          <strong>End Vote</strong>.
        </li>
      </ul>

      <h4>3. Closed Vote</h4>
      <p>
        After voting ends, the total vote count is displayed. Cards are
        annotated with their vote tallies so the team can see which items were
        prioritized. Click <strong>Reset Votes</strong> to clear results and
        return to the start state.
      </p>

      <h4>Moving On to Discussion</h4>
      <p>
        Once a session facilitator has been picked with{' '}
        <strong>Choose Facilitator</strong>, that person &mdash; and only that
        person &mdash; gets an <strong>All votes are in</strong> popup as soon
        as every participant has submitted. &ldquo;Every participant&rdquo; is
        the same count the progress bar shows, so when voting is restricted to
        members, only members count. The popup asks{' '}
        <em>Discuss voted on topics?</em> and offers two choices:
      </p>
      <ul>
        <li>
          <strong>Yes, Start Discussing</strong> &mdash; closes the vote,
          counting every vote cast up to that click. When Facilitator Mode is
          enabled in board settings, facilitation starts at the same time.
        </li>
        <li>
          <strong>No, Leave me Alone</strong> &mdash; closes the popup and
          leaves voting open. Closing it with the X or by clicking outside it
          does the same.
        </li>
      </ul>
      <p>
        If the vote is closed another way instead, such as with{' '}
        <strong>End Vote</strong>, and Facilitator Mode is enabled, the chosen
        facilitator is offered <strong>Start Discussions</strong> once voting
        closes. A <strong>Start Discussions</strong> button also sits beside the{' '}
        <strong>Voting is Closed</strong> indicator in the header, for the
        chosen facilitator (or, when nobody has been chosen,{' '}
        <BoardRoleBadge variant='simple' role={BoardRole.FACILITATOR} /> and
        above).
      </p>
      <p>
        The chosen facilitator only ever sees one of these popups at a time. If
        someone else ends the vote while <strong>All votes are in</strong> is
        still waiting for an answer, it is replaced by{' '}
        <strong>Start Discussions</strong>. Answering{' '}
        <strong>No, Leave me Alone</strong> keeps both popups away until the
        vote is reset or reopened, even if votes are reset and resubmitted in
        the meantime; the <strong>Start Discussions</strong> button is still
        there when you&rsquo;re ready. That answer is remembered in the browser
        tab where you gave it, so reloading the page or another open tab can
        still show a popup. Guided sessions have their own{' '}
        <strong>All votes are in</strong> popup, described in Guided Mode.
      </p>

      <h3>Upvoting &amp; Voting Together</h3>
      <p>
        When both upvoting and structured voting are enabled, they work in
        harmony. When a vote is started, cards within each column are
        automatically ordered from most to least upvotes so the team can use
        upvote signals to inform their structured vote.
      </p>

      <h2>Facilitation</h2>
      <p>
        When Facilitator Mode is enabled in board settings, a{' '}
        <strong>Facilitate Session</strong> button appears in the board
        controls. Clicking it activates a presenter-style view that transforms
        the board into a guided discussion.
      </p>
      <ul>
        <li>
          The multi-column layout is replaced with a single-card focus view.
        </li>
        <li>
          The top undiscussed card is displayed prominently, with upcoming cards
          visible as a stacked preview behind it.
        </li>
        <li>
          Cards are shown in order, sorted by votes and filtered by any active
          filters. After a vote where nobody voted, every card is shown, most
          upvoted first.
        </li>
        <li>
          Since the columns are hidden, every card in a group is labeled with
          the column it came from.
        </li>
        <li>A counter shows how many items remain to discuss.</li>
        <li>
          When the team is done discussing a card, it is marked as discussed and
          the next card moves to the front.
        </li>
        <li>
          Moved on too soon? <strong>Back</strong> returns everyone to the
          previous card, whether it was marked discussed or skipped. It works
          after the last card too. It remembers the cards you have seen since
          opening the board, so it is off right after a refresh.
        </li>
        <li>
          When a card or group is taller than the screen, the discussion area
          scrolls so every card can be reached. The{' '}
          <strong>Mark Discussed</strong>, <strong>Add Action Item</strong>,{' '}
          <strong>View Comments</strong>, <strong>Back</strong>, and{' '}
          <strong>Skip</strong> buttons stay pinned at the top while you scroll,
          and moving on to the next item jumps back to the top so it starts at
          its beginning. There is extra room at the end so the last card can
          scroll clear of the quick-controls remote.
        </li>
        <li>
          Drag and drop and card editing are disabled during facilitated
          sessions to keep the focus on discussion.
        </li>
      </ul>

      <h3>Facilitate a Session</h3>
      <ul>
        <li>
          The multi-column layout is replaced with a single-card focus view.
        </li>
        <li>
          The top undiscussed card is displayed prominently, with upcoming cards
          visible as a stacked preview behind it.
        </li>
        <li>
          Cards are shown in order, sorted by votes and filtered by any active
          filters.
        </li>
        <li>A counter shows how many items remain to discuss.</li>
        <li>
          When the team is done discussing a card, it is marked as discussed and
          the next card moves to the front.
        </li>
        <li>
          Drag and drop and card editing are disabled during facilitated
          sessions to keep the focus on discussion.
        </li>
      </ul>
      <p>
        Click <strong>End Session</strong> in the board controls to return to
        the normal board view. The results of a closed vote stay, so you can
        pick the discussion up again.
      </p>
      <p>
        After the last card, the screen lists the open action items, to check
        that each has an owner, and the cards that were not discussed because
        they were skipped or got no votes. <strong>Discuss Now</strong> brings
        one of those up for everyone, <strong>Report</strong> previews the PDF
        report (facilitators and above on a claimed board), and{' '}
        <strong>End Retro</strong> takes everyone back to the columns and clears
        the votes.
      </p>

      <p className='text-sm text-text-secondary italic'>
        Note: Facilitation cannot be started while a voting session is active.
        End or reset the current vote before beginning a facilitation session.
        The chosen facilitator&rsquo;s <strong>Yes, Start Discussing</strong>{' '}
        does both in one step.
      </p>

      <h3>Quick Controls</h3>
      <p>
        Once a session facilitator has been picked with{' '}
        <strong>Choose Facilitator</strong>, that person gets a round remote,
        starting in the bottom-right corner of the screen, so they can run the
        clock without opening the board controls:
      </p>
      <ul>
        <li>
          <strong>Top</strong> &mdash; start or pause the timer.
        </li>
        <li>
          <strong>Right</strong> &mdash; play or pause the music.
        </li>
        <li>
          <strong>Bottom</strong> &mdash; add one minute to the timer.
        </li>
        <li>
          <strong>Left</strong> &mdash; reset the timer to its default duration.
        </li>
      </ul>
      <p>
        The center of the remote shows the time remaining. Click it to set a new
        time limit: pick a preset from 1 to 15 minutes, or type an exact time.
        Changing the time while the timer runs keeps it running from the new
        value. A section is dimmed when its control is turned off or restricted
        to <BoardRoleBadge variant='simple' role={BoardRole.FACILITATOR} /> and
        above; hover it to see why.
      </p>
      <p>
        The remote can be moved anywhere on screen with the small{' '}
        <Move size={16} className='inline-block align-text-bottom' /> move
        handle on its upper-left rim:
      </p>
      <ul>
        <li>Drag the handle with a mouse, finger, or pen.</li>
        <li>
          Or focus the handle (it comes after the timer controls and the
          countdown when you Tab through the remote) and use the arrow keys;
          hold <strong>Shift</strong> for bigger steps. Its tooltip lists these
          shortcuts.
        </li>
        <li>
          Double-click the handle, or press <strong>Home</strong> while
          it&rsquo;s focused, to send the remote back to the bottom-right
          corner. On some phones and tablets a double-tap won&rsquo;t reset it;
          drag it back to the corner instead.
        </li>
      </ul>
      <p>
        The remote always stays fully on screen and keeps its relative spot when
        the window is resized. Its position is remembered in your browser, so it
        carries across boards and moves along in your other open tabs, and no
        one else&rsquo;s board changes.
      </p>
      <p>
        Other <BoardRoleBadge variant='simple' role={BoardRole.FACILITATOR} />{' '}
        and above can show or hide the quick controls for themselves from the{' '}
        <Hammer size={16} className='inline-block align-text-bottom' />{' '}
        <strong>Facilitator Actions</strong> menu. The choice is remembered in
        your browser, and no one else&rsquo;s board changes.
      </p>

      <h2>Board Canvas</h2>
      <p>
        When Board Canvas is enabled in board settings, a{' '}
        <BoardRoleBadge variant='simple' role={BoardRole.FACILITATOR} /> and
        above can choose <strong>Open Board Canvas</strong> to switch everyone
        to the canvas, and <strong>Back to Columns</strong> to return. It
        isn&rsquo;t there during a guided retro or a facilitated session, or
        from the start of a vote until its results are reset. See the Board
        Canvas guide for details.
      </p>

      <h2>Control Bar Indicators</h2>
      <p>
        Even when the controls panel is closed, the control bar shows
        at-a-glance status indicators:
      </p>
      <ul>
        <li>
          <strong>Time remaining</strong> &mdash; live countdown in mm:ss
          format.
        </li>
        <li>
          <strong>Music status</strong> &mdash; play/pause icon for the current
          track.
        </li>
        <li>
          <strong>Votes remaining</strong> &mdash; how many votes the current
          user has left to cast.
        </li>
        <li>
          <strong>Facilitation</strong> &mdash; when a facilitation session is
          active, its icon appears in the control bar. If the voting session is
          closed, the facilitation icon replaces the voting indicator.
        </li>
      </ul>
    </>
  )
}
