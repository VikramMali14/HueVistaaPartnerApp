# The design

HueVistaa Partner has a design of its own. HueVistaa Staff and the homeowners' app are quiet and
mostly paper; this one is bright, because of who opens it and where.

## Who it is for

- **A painter** opens it on site: in the sun, with paint on their hands, often reading Hindi slowly
  or not at all. They come to scan a finished board, see their points, or take a voucher.
- **A shop's owner** checks it a few times a day, between customers: what is waiting, who is in, and
  an answer they can give in a line.

## The rules

1. **A colour and a picture for each part, the same everywhere.** Somebody who can't read the title
   still knows where they are.
2. **Two colours have one job each.** Royal blue is what you press. Marigold is points, vouchers and
   Scan, and nothing else.
3. **The one number first.** A page opens on a deep block of its part's colour, with its title and
   the figure it is about, before anything to scroll.
4. **Big.** The main button is 54 high and the bottom bar 68, and a painter's words are set at 16.5.
5. **Say how things stand, not that they went wrong.** What isn't switched on says who switches it
   on. What got no answer is checked before it is asked again.
6. **Nothing is said by colour alone.** A pill has a word, a mark has a tick or a cross.

## Colour

`src/theme/colors.ts` and `src/theme/hues.ts`. The blues come from the new HueVistaa logo.

| | Light | Dark |
|---|---|---|
| Page | `#f3f6fc` | `#090f24` |
| Royal: press this | `#1d3bd1` | `#3f5af0` |
| Marigold: points, vouchers, Scan | `#ffb81c` | `#ffb81c` |

| Part | Colour | Where |
|---|---|---|
| Points | royal | Home, Scan, the points page, reviews |
| Rewards | marigold, with ink on it | Rewards, vouchers, points landing |
| Customers | green | Customers near you |
| Team | teal | Attendance |
| Estimates | violet | Estimates and bills |
| Sites | orange | Sites and their money |
| Shops | pink | The shops' khata |
| Account and answers of "no" | slate | A board that pays nothing, a link that isn't ours |

Every pair of colours that has words on it is held to WCAG AA by
`src/theme/__tests__/colors.test.ts`, in light and in dark.

## Type

**Poppins**, in both languages. It has its own Devanagari, drawn with its Latin, so Hindi isn't the
phone's fallback beside a designed English. It is also the largest-looking of the faces that do.

Poppins draws the end of many Hindi words past the word's own width, and Android cuts a text off
there: "नहीं" would read "नही". Our `Text` leaves room after a last Hindi letter. Where the screen has
room for it, it also keeps a short last word from standing alone on its line, and the dot between two
facts ("Rajasthan · 302021") from starting one. And with the phone set to larger text, Android 14 and
later would grow a line less than the letters in it, and "यहाँ" would read "यहॉ": it grows the two
alike (`text-size.ts`). So every word on a page goes through it, never through React Native's own text.

## What pages are made of

In `src/components/`:

- **`ColourScreen`**: the block of colour at the top, behind the phone's own status bar, with the
  title and the figure; the page comes up over its foot with rounded corners. As the page is
  scrolled, a strip of the block (**`StatusStrip`**) stays behind the clock, so nothing runs under it.
- **`FormScreen`**: a picture, a title, the fields, and the button pinned where a thumb reaches. When
  the fields no longer fit over the keyboard, the picture and the second button make room for them;
  on a very short phone so does the line under the title. With the largest text on a small phone the
  picture isn't there at all, and the second button stands under the fields.
- **`Reply`**: what answers something pressed or typed brings itself into view. A field's error does, a
  failure's `Banner` does, any other `Banner` with `reply` does, and `Reply` itself goes round anything
  else, like the button that comes up once a PIN code is found. They can come up behind the keyboard, or
  far above a button pinned to the bottom, and then the button would seem to do nothing. The page looks
  again when its layout changes, and stays where it is once it has been moved by hand. A field tapped
  after that comes first: it stays in view while the form makes room for its keyboard, and the page lets
  go of an answer that no longer fits. A field that turns a press down before anything is sent also gets
  the cursor: pressed again, it would say the same words, and nothing would move.
- **What fails in an open `Sheet` is said in the sheet**, in a danger `Banner` over its button. The short
  messages of `useToast()` come at the top of the page, under a sheet and its shade: use them once the
  sheet has gone.
- **`KeyboardRoom`**: what every page is laid in, so that its foot stays above the keyboard. A sheet
  with a field in it stands on the keyboard by itself.
- **Leaving a page with a field**: call `Keyboard.dismiss()` before `router.replace` or `router.back`,
  so that the keyboard goes with its page and not when the phone gets round to it. The arrow back does
  it by itself. From the mobile number to its code the keyboard stays on purpose.
- **`SignalBar`**: "No internet right now", at the top of every page. A page never waits in grey
  for a signal: it says there is no connection, keeps what it had, and fills by itself when it is back.
  With a weak one, a page still empty after six seconds says "Slow internet. Still trying…", and so
  does a button that was pressed six seconds ago.
- **`ListGroup` / `ListRow`**: a picture on a coloured tile, a title, a line under it, a value.
  A row with both a value and a status puts the two under the words when there is little room: an
  old phone 320 wide, or any phone set to large text or a large display (`useRoomy`).
  With the largest text whatever stands at the right goes under them, and a phone number may break
  between its groups (`useTight`).
- **`Ticket`**: a voucher drawn as one, with a torn edge and what it is worth on the stub.
- **`PictureButton`**, **`BigChoice`**: two or three ways to do a thing, side by side, each a picture.
  Three picture buttons stand under each other on a small phone set to large text (`useTight`), and any
  button's label may take a third line there: a word is never broken, and a label never ends in "…".
- **`FanDeck`**: the painter's shade card, fanned open. On the first page and on Home, and nowhere
  else.
- **`PointsFigure`**, **`PaintSplash`** (`src/features/painter`): the balance, and the coin landing in
  a splash of paint when a board pays. The only loud moment in the app.

Pictures are Material's filled icons: a roller, a coin, a ticket, a helmet. Where the page has a
list of steps, each has its picture. A word always goes with one, and a screen reader reads only that.

## Movement

A figure counts up, the card laid over a page's block settles in, and a button gives under the thumb.
All of it stops when the phone asks for less movement. Taking points also taps the hand.

## The shop's side

The same colours and pieces, and its own order:

- **Today leads with what needs the owner.** Only what is waiting shows. A day with nothing waiting
  says so.
- **The register reads like the shop's own book**: a card for each person, their mark as a word, and
  the facts behind it. A tap opens the marks. **Mark the rest present** is the one big action, and it
  shows only while someone is unmarked.
- **Asks** are answered in a line. Refusing asks first.
- **The price list** covers its lowest price until it is tapped, and covers it again after 15 seconds,
  because the phone is on the counter.

## The bottom bar

`src/navigation/TabBar.tsx`. The tab you are on is royal with its picture filled. The painter's
**Scan** is a round marigold button that stands up out of the bar, in the middle: it is the one thing a
painter opens the app to do. The shop's **Asks** carries a count of what is waiting.

## The icon

The H of the HueVistaa logo in white on royal, with the stroke that crosses it in marigold, like paint
going on. The homeowners' app has the same mark in the logo's own colours on white, so the two are one
family and nobody opens the wrong one. `npm run icons` draws all of them from
`src/lib/brand-art.ts`.

## Words

- Short, and to a person: "Take 100 points", not "Claim reward".
- The same thing has the same name on every page and in both languages.
- Hindi is written, not translated word by word, and has no exclamation marks.
- A message says what happened and what to do next.
- Points are never given a ₹ value. A voucher is.
