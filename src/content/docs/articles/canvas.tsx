import { BoardRoleBadge, PaymentTierBadge } from '@/components/badges'
import { BoardRole, PaymentTier } from '@/enums'

export default function Canvas() {
  return (
    <>
      <h1 className='pt-8'>Canvas</h1>
      <p>
        A canvas is a board without columns. Everyone puts notes wherever they
        like, you group what belongs together, and then you turn the groups into
        columns. From there it is a standard board, with everything that comes
        with one.
      </p>
      <p className='text-sm text-text-secondary italic'>
        Note: Making a canvas needs the{' '}
        <PaymentTierBadge tier={PaymentTier.SUPPORTER} /> plan or above.
        Everyone else on the board can take part without a subscription.
      </p>

      <h2>Starting One</h2>
      <p>
        Choose <strong>New Board</strong> on your profile page and pick{' '}
        <strong>Canvas</strong>. An existing board can&rsquo;t be changed into
        one.
      </p>

      <h2>Adding Notes</h2>
      <ul>
        <li>
          An empty canvas opens with a box to type in. Press{' '}
          <strong>Enter</strong> to add the note and go straight on to the next
          one. <strong>Shift + Enter</strong> starts a new line, and{' '}
          <strong>Escape</strong> closes the box.
        </li>
        <li>
          Double-click an empty spot to add a note there, or choose{' '}
          <strong>Add note</strong> at the top.
        </li>
        <li>
          Paste a list of up to 50 lines to add a note for each. Bullets and
          numbers are left out.
        </li>
      </ul>
      <p>
        You don&rsquo;t have to wait for a note to be saved. If one can&rsquo;t
        be, it stays on your screen marked <strong>Not saved</strong>, and you
        can try again.
      </p>

      <h2>Adding Notes From a Phone</h2>
      <p>
        Choose <strong>Add from phone</strong> to show a code that everyone in
        the room can scan. It opens a page with a box to type in. What you send
        appears on everyone&rsquo;s canvas, in the first free spot from the top
        left.
      </p>
      <ul>
        <li>
          Nobody has to sign in, unless the board is private and guests
          can&rsquo;t open it.
        </li>
        <li>Paste a list to send a note for each line.</li>
        <li>
          If you open the canvas itself on a phone, <strong>Add notes</strong>{' '}
          takes you to the same page.
        </li>
        <li>
          Once the canvas has columns, the page leads to the board instead. You
          can still send what you were typing.
        </li>
      </ul>

      <h2>Moving and Grouping</h2>
      <ul>
        <li>
          Drag a note to move it. Drop it on another note to group the two, or
          on a group to add it. Drag it out to take it out again.
        </li>
        <li>
          You can also click several notes and choose <strong>Group</strong>.
        </li>
        <li>
          On a phone or tablet, tap a note first and then drag it. To move a
          whole group, tap one of its notes and drag the group by its name.
        </li>
        <li>
          Click a group&rsquo;s name to change it. The name is what its column
          will be called.
        </li>
        <li>
          Click one of your own notes to edit it. You can also delete it there,
          once it isn&rsquo;t in a group.
        </li>
      </ul>

      <h2>Turning It Into Columns</h2>
      <p>
        A <BoardRoleBadge variant='simple' role={BoardRole.FACILITATOR} /> and
        above can choose <strong>Turn into columns</strong>. It first shows the
        columns you will get. Every group becomes a column with the
        group&rsquo;s name, from left to right as they are on the canvas. Notes
        that aren&rsquo;t in a group go in a column called{' '}
        <strong>Everything else</strong>. What someone is still typing at that
        moment goes there too, or in the last column if every note was in a
        group.
      </p>
      <p>
        Everyone&rsquo;s screen switches at the same time. After that you can
        vote, comment, add action items, run a guided retro and customize the
        columns. A board can&rsquo;t go back to being a canvas.
      </p>

      <h2>If the Plan Ends</h2>
      <p>
        When the owner&rsquo;s plan ends, their canvases are locked. Everyone
        can still look at the notes, and a{' '}
        <BoardRoleBadge variant='simple' role={BoardRole.FACILITATOR} /> can
        still turn them into columns, but nothing can be added or moved until
        the owner has a plan again.
      </p>
    </>
  )
}
