import { BoardRoleBadge, PaymentTierBadge } from '@/components/badges'
import { BoardRole, PaymentTier } from '@/enums'

export default function Canvas() {
  return (
    <>
      <h1 className='pt-8'>Board Canvas</h1>
      <p>
        The canvas is another way to see your board, without columns. Everyone
        puts notes wherever they like and groups what belongs together. You can
        go back and forth between the canvas and the columns: both show the same
        cards.
      </p>
      <p className='text-sm text-text-secondary italic'>
        Note: The canvas is there when the board owner is on the{' '}
        <PaymentTierBadge tier={PaymentTier.SUPPORTER} /> plan or above.
        Everyone else on the board can take part without a subscription.
      </p>

      <h2>Turning It On</h2>
      <p>
        A <BoardRoleBadge variant='simple' role={BoardRole.ADMIN} /> or the
        owner turns on <strong>Board Canvas</strong> in the board settings. It
        has two settings of its own:
      </p>
      <ul>
        <li>
          <strong>Anonymous Ideas:</strong> new notes on the canvas say{' '}
          <strong>Anonymous</strong> instead of who wrote them, in the columns
          too. They stay that way when you turn this off again, and notes from
          before keep their names. You can still edit and delete your own.
        </li>
        <li>
          <strong>Show Card Author:</strong> whether cards have a name on them.
          This is the same setting as under Advanced Settings, so it counts for
          the canvas and the columns.
        </li>
      </ul>

      <h2>Switching Between the Canvas and the Columns</h2>
      <p>
        A <BoardRoleBadge variant='simple' role={BoardRole.FACILITATOR} /> and
        above can open the board controls at the top and choose{' '}
        <strong>Open Board Canvas</strong>, or <strong>Back to Columns</strong>{' '}
        when the canvas is on. Everyone&rsquo;s screen switches at the same
        time.
      </p>
      <ul>
        <li>
          The first time, your cards are laid out column by column, in the
          colors of their columns. From then on they stay where you put them.
          Colors you pick for notes only show on the canvas.
        </li>
        <li>
          In the columns, notes you added on the canvas are in the first one,
          called <strong>Notes</strong>. It is made when there is a note for it.
          Groups show up as groups. Once you have turned groups into columns,
          those come before it.
        </li>
        <li>
          Voting, guided retros, comments, upvotes and action items are in the
          columns. You can&rsquo;t open the canvas during a vote, until its
          results are reset, and during a guided retro or a facilitated session.
        </li>
        <li>
          Turning <strong>Board Canvas</strong> off takes everyone back to the
          columns. No notes are lost.
        </li>
      </ul>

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
        <li>
          While you type, the colors at the bottom of the canvas are for this
          note and the ones you add after it. They aren&rsquo;t there when notes
          are anonymous or have no names on them, as your color could give you
          away.
        </li>
        <li>
          Type a colon and a word, such as <strong>:pizza</strong>, to pick an
          emoji, or use the smiley at the bottom.
        </li>
      </ul>
      <p>
        You don&rsquo;t have to wait for a note to be saved. If one can&rsquo;t
        be, it stays on your screen marked <strong>Not saved</strong>, and you
        can try again.
      </p>

      <h2>Adding Notes From a Phone</h2>
      <p>
        Open <strong>Share</strong> at the top to show a code that everyone in
        the room can scan. It opens a page with a box to type in. What you send
        appears on everyone&rsquo;s canvas, in the first free spot from the top
        left.
      </p>
      <ul>
        <li>
          Choose <strong>Keep it beside the canvas</strong> to leave the code
          there while everyone adds notes.
        </li>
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
          While everyone is on the columns, the page leads to the board instead.
          You can still send what you were typing.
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
          Click a group&rsquo;s name to change it. It is also what its column is
          called if you turn the groups into columns.
        </li>
      </ul>

      <h2>Editing and Deleting Notes</h2>
      <ul>
        <li>
          Double-click one of your own notes to change what it says, right where
          it is. On a phone or tablet, hold your finger on it.{' '}
          <strong>Enter</strong> saves it, and <strong>Escape</strong> leaves it
          as it was.
        </li>
        <li>
          Click one or more notes and press <strong>Delete</strong> or{' '}
          <strong>Backspace</strong> to delete them. Or choose{' '}
          <strong>Delete</strong> at the bottom of the canvas.
        </li>
        <li>
          Only the person who wrote a note can edit it. Deleting it can also be
          done by a{' '}
          <BoardRoleBadge variant='simple' role={BoardRole.FACILITATOR} /> and
          above. If you picked notes that you can&rsquo;t delete, those stay.
        </li>
      </ul>

      <h2>Changing Colors</h2>
      <p>
        Click a note, or several, and pick a color at the bottom of the canvas.
        Anyone can color any note, just like anyone can move it. The arrow
        beside the colors gives notes their own color back: that of their
        column, or purple for new ones.
      </p>

      <h2>Turning Groups Into Columns</h2>
      <p>
        Once there is a group on the canvas, a{' '}
        <BoardRoleBadge variant='simple' role={BoardRole.FACILITATOR} /> and
        above can open the board controls at the top and choose{' '}
        <strong>Turn Groups Into Columns</strong>. It first shows the columns
        you will get. Every group becomes a column with the group&rsquo;s name,
        from left to right as they are on the canvas. Columns you already had
        stay if they still have notes that aren&rsquo;t in a group. While a quad
        chart is on, its quadrants become columns instead: hide it first.
      </p>
      <p>
        Everyone then switches to the columns. You can go back to the canvas
        later, but the groups are columns from then on.
      </p>

      <h2>Sorting Notes With a Quad Chart</h2>
      <p>
        A quad chart puts four named areas beside the notes, for everyone to
        sort them into: <strong>Impact / Effort</strong>, the{' '}
        <strong>Eisenhower Matrix</strong> or <strong>SWOT</strong>. A{' '}
        <BoardRoleBadge variant='simple' role={BoardRole.FACILITATOR} /> and
        above can open the board controls at the top and choose{' '}
        <strong>Show Quad Chart</strong>. Everyone sees the same chart.
      </p>
      <ul>
        <li>
          Drag a note or a group into a quadrant. A quadrant grows as you add to
          it.
        </li>
        <li>
          Or click one or more notes and choose <strong>Move to</strong>. A note
          that is in a group takes the whole group along.
        </li>
        <li>
          With a keyboard, go to a note with <strong>Tab</strong> and press{' '}
          <strong>1</strong> to <strong>4</strong>, from left to right and from
          top to bottom. You then go on to the next note that isn&rsquo;t in a
          quadrant.
        </li>
        <li>
          Choose the plus in a quadrant to add notes right there. With{' '}
          <strong>Add note</strong> at the top they go beside the chart.
        </li>
        <li>Facilitators can click the name of a quadrant to change it.</li>
        <li>
          <strong>Hide Quad Chart</strong> takes it away and leaves the notes
          where they are. When you show the same one again, it is as you left
          it. With another one you start over: the notes in the old one go
          beside it.
        </li>
      </ul>
      <p>
        <strong>Turn Quadrants Into Columns</strong> makes a column of each
        quadrant, with its notes from left to right, and from top to bottom for
        those above each other, so you can discuss them one by one. Groups stay
        groups. When you go back to the canvas, everything is where it was, also
        cards you have moved to another column since. Notes have the color of
        their new column.
      </p>

      <h2>If the Plan Ends</h2>
      <p>
        When the owner&rsquo;s plan ends, a canvas that is on is locked.
        Everyone can still look at the notes, but nothing can be added or moved
        until the owner has a plan again. A{' '}
        <BoardRoleBadge variant='simple' role={BoardRole.FACILITATOR} /> can
        still take everyone back to the columns, where all the notes are.
      </p>
    </>
  )
}
