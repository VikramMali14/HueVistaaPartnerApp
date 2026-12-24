# The screens

## Signing in — `app/(auth)/`

- **Welcome:** the shade card fanned open, what the app is for a painter and for a shop, one way in,
  and the language switch. Nobody picks a side here; the account they sign in to decides it. A new
  painter is sent to the painter website to make their account.
- **Your mobile number**, then **Enter the code** (`intent: "shop"`, `purpose: "signin"`). Every
  outcome is handled:
  - a number no account holds is texted nothing. The first of the two pages says so, and its button
    becomes **Join as a painter**, with **Open a free shop account** under it, both on the website
    (`NoAccount.tsx`). Whoever comes back finds the number still there, and **Send code** again;
  - the account signs in and opens its side;
  - a shop on a new phone is sent to **Check your email**, when the server asks for that code
    (`SHOP_EMAIL_CODE_ENABLED`, off unless it is set);
  - a homeowner's own account, with no shop or painter behind it, gets the same two ways on, after
    the code;
  - somebody at a shop's counter, an admin, or a homeowner who signs in with email is told where
    they belong, with nothing kept;
  - a number held unconfirmed by another account gets **Sign in with email** or **This isn't my
    account — continue**.
- **Sign in with email:** the same outcomes.
- **Check your email:** a shop's emailed code. Confirming it keeps this phone trusted for 30 days.
- **Opening the app again:** whoever is signed in goes straight to their side, on what the phone
  remembers of them, and the server's answer follows. Nobody waits at the splash for a weak signal, or
  is signed out by one: only the server saying that the sign-in is over does that. The splash goes after
  eight seconds, whatever hasn't come by then. On a phone whose secure storage won't open, the first page
  comes up and they sign in again.

## The shop — `app/shop/`

Behind a RETAILER-only guard. The shop on screen is chosen once, and every tab follows it
(`ShopContext`). An owner of one shop never sees the switch.

**Not switched on yet.** The register, the asks and the price list come from TeamVistaa, which the
HueVistaa team switches on. Until then each of the four tabs says what will be there and who switches
it on, with a way to ask (`SwitchedOff`), instead of an error with Try again.

### Today · `(tabs)/index.tsx`

- **Layout, from the top:**
  1. The date, "Good afternoon, Ramesh", and the shop.
  2. **Needs you:** price questions waiting, with the newest ("Imran Khan: Damp proof 20 kg"),
     asks for leave waiting, and attendance requests (days to put right, overtime to OK, piece
     work). Each opens Asks on its own tab. When none is waiting, it says "Nothing waiting".
  3. **Today's register:** the counts and each person.
  4. **On the website:** only what is waiting there (claims, painter sales, material lists,
     payments not received, dues asked, godown entries).
- **Source:** `GET /api/shop-alerts`, read every minute, and today's register.
- **States:**
  - A skeleton while loading.
  - Staff not switched on for the shop (the HueVistaa team switches them on).
  - No shop on the account yet (set one up on the website).

### Staff · `(tabs)/staff.tsx`

**Web reference:** HueVistaFrontEnd `app/(app)/attendance`.

- The day, which can go back but never past today, and whether an unmarked day counts as present
  or absent.
- **Mark the rest present** (`POST …/attendance/day/{date}` with `onlyUnmarked`).
- **Each person:**
  - their mark, or "Not marked";
  - when they came in and left, how late, whether they never marked out, where they marked from
    ("At Shop", "Punched on Counter machine", "Asked, and you OKed it"), and the note they left
    from away.
  - where the register is TeamVistaa's (it lists `features`): where they went home from ("Went home
    3.1 km away", in red when away or without location) with their note, a mark that reached the
    register late from a phone with no internet ("Marked in 9:58 am with no internet, reached
    10:40 am"), the marks their phone made by itself ("In and out by their phone"), and why their
    overtime waits ("Went home away from your places"). With FORGOT_OUT, a day the register marked
    out at closing time because going home was never marked says so, in red.
  - A tap opens their day in a sheet with the marks, half a day's paid leave among them
    (`PUT …/attendance/{staffId}/{date}`). A mark the shop gave can be cleared; a day the employee
    marked in on stays theirs.
- The shop's holiday on the day, by name, and — where staff mark in on the fingerprint machine —
  a line saying so.
- **Where staff mark in from** (`PlacesCard`): the saved places, each with its radius. With
  PLACE_KINDS, each says what it is (shop or godown, area, customer's site) and a site its days
  ("20 Nov – 5 Dec", "· not today" outside them); with PLACE_PEOPLE, who marks there ("Everybody",
  "Only Mohan"). **Save or change a place** opens the shop's website: the app never asks where the
  phone is (`play-store.md`, "Why there is no location permission"). Not shown where staff mark in on
  the machine only.
- **Phones mark staff by themselves** (with AUTO): a switch (`PUT …/attendance/settings` with
  `autoAttendance`). Each person still turns it on in HueVistaa Staff, on their own phone. With no
  place saved, it says the phones have nowhere to mark from.
- **When somebody forgets to mark going home** (with FORGOT_OUT; `PUT …/attendance/settings` with
  `outReminder` or `autoOutAfterMinutes`): a switch to have the staff app remind whoever is still
  marked in 15 minutes after closing (on unless turned off), and when to mark them out at closing
  time if they still don't — never, or 1 to 4 hours after closing (2 unless changed; a time set
  some other way shows as one more choice). With no closing time set, it says to set that on the
  website first.
- **Set up on the website:** the machine, the shop's rules and holidays; salary and advances; and
  piece-work rates — each opens that page of the partner website.

### Asks · `(tabs)/asks.tsx`

- Three tabs, **Prices**, **Leave** and **Attendance**, each with how many are waiting. Today's
  cards open the right one.
- **A price question:**
  - shows who asked, when, the item and their note;
  - **Answer** opens a sheet for one line ("₹1,240 — 4 in stock");
  - the line is sent with `POST …/price-requests/{id}/answer` and the employee reads it in
    HueVistaa Staff.
- **An ask for leave:**
  - shows who, the days and why;
  - half a day off shows as the half it is ("28 Nov · second half off");
  - where the shop gives paid leave by a rule, it says what the person has left that month, and
    **Approve, by your rule** pays as far as that covers and the rest without pay (no `paid` sent);
  - **Approve, paid** and **Approve, without pay** answer it at once. Approved days go into the
    register by themselves, so the register is read again.
  - **Refuse** asks first, with an optional word for them.
- Answered asks follow, quieter, with who decided — "Approved — 1 day paid, ½ day without pay"
  when only some of it was paid.
- **Attendance** (`AttendanceAsks`):
  - **Days to put right** — "forgot to punch", or out on work from somebody who marks on the
    machine — with the times they gave and why. **Approve · mark present** writes the day present
    with those times (`POST …/attendance/corrections/{id}/answer`); **Refuse**.
  - **Overtime to OK** — the day and how long: all of it, fewer half hours with the stepper, or
    **Not paid** (`PUT …/attendance/{staffId}/{date}/overtime`). Overtime TeamVistaa's register held
    because the person went home away from the shop's places, or without location, says so, with
    where they went home from and their note.
  - **Piece work to OK** — what a helper wrote down and what it comes to: **Approve · ₹350** or
    **Refuse** (`POST …/piece-work/{id}/answer`). Adding the others who were on the job is on the
    website.

### Prices · `(tabs)/prices.tsx`

- The staff app's search and cards.
- The lowest price is covered until tapped, and covers itself again after 15 seconds or when the
  app is put away.
- A link to change prices on the website.

### Me · `(tabs)/me.tsx`

- The account and the shop.
- **Open the shop's website**, for salaries, claims, the godown book and editing prices.
- **Your other work**: another shop, or the painter's side, on the same sign-in. An owner who also
  paints starts that side here ("Work as a painter too").
- The language, help, privacy, terms, sign out, and the version.
- **Delete my account** says a shop can't be deleted from the app, why, and whom to write to.

## The painter — `app/painter/`

Behind a PAINTER-only guard. The rules and calls are the painter website's (HueVistaaPainter); the
P-numbers are the ones the code uses. Tests: `src/__tests__/painter-screens.test.tsx`,
`painter-me.test.tsx` and `work-screens.test.tsx`.

**Tabs:** Home · Rewards · **Scan** · Customers · Me.

### Home · `(tabs)/index.tsx` · P1

The points, with the shade card fanned behind them. Then, each only when there is something to say:

1. **Scan a finished board**, and "Got the board as a PDF?".
2. Points about to run out.
3. **Points waiting for you**: a customer bought the Colour Combination Book with this painter's
   number before the server paid such points with the sale, and its link still pays
   (`GET /api/painter/referrals`). What is bought now is in the points already.
4. **Your work**: a tile for each book the painter has, saying how it stands today.
5. **Your next voucher**.
6. **Customers near you**: certified or not, shown or not.
7. The latest points; or, before the first board, how it works in three pictures.

### Scan · `(tabs)/scan.tsx` · P3

- The camera, with a torch. A HueVistaa code goes on with a tap of the hand; anybody else's is said
  to be so at once, without asking the server.
- **Board came as a PDF** (P7, `upload-board.tsx`) reads the file on the phone, last page first. A PDF
  opened with the app from WhatsApp or Files goes straight there.
- **Type the code** (P8, `type-code.tsx`) takes the code or the whole link.
- **A board** (P6, `claim/[token].tsx`): what it is worth, then **Take 100 points**. One that pays
  nothing says who scanned it first and when, or why not. A room bought with a certified painter's
  number has paid that painter already (`paidAtSale`): its board says whom the points went to.
- **A referral link from before** (`referral/[token].tsx`): who bought the Colour Combination Book with
  this painter's number, and **Take 50 points**.
- Both claims have no request key. One that got no answer is never simply asked again: the server is
  read, and says whether it landed.

### Rewards · `(tabs)/rewards.tsx` · P4

- The balance, and the cash vouchers, the cheapest first: ready, how many points to go, or out of
  stock. The catalogue's gifts aren't offered yet, here or on the website.
- **One voucher** (P9, `reward/[code].tsx`): what is left after, and what happens next. The key of a
  redemption is kept until one comes back, so pressing again never spends twice.
- **My vouchers** (P10) and **one of them** (P11), with its code and where it stands.
- **Points history** (P2, `points.tsx`): the statement, when points run out, how it works.
- **Points rules** (`points-rules.tsx`): what earns points, what they buy, and the rules. Google Play
  asks for it.

### Customers · `(tabs)/nearby.tsx` · P5

- One switch: customers can see you, or they can't. It saves as it moves.
- The PIN code, which names its town as it is typed. What else it takes to be shown, ticked off. The
  card a customer sees.
- Only HueVistaa Certified painters are shown. The Google Play build never opens a page to pay on, so
  there the row opens the help page.

### Me · `(tabs)/profile.tsx`

- **My card** (`card.tsx`): the photo, the name and the address, as a customer sees them. The photo is
  saved when it is chosen. A phone with little memory closes the app to make room for its camera: opened
  again, the app goes back to the card and sends the photo that was taken (`lib/phone-copies.ts`).
- **Mobile number**, **certification**, and **reviews** (`reviews.tsx`).
- **Your other work**, and **your own home** on the website. That page sells rooms, so the Google Play
  build doesn't have the row.
- The language, help, privacy, terms, sign out.
- **Delete my account** (`app/delete-account.tsx`): everything that goes, a box to tick, then the
  button. It is the server's list (`AuthService#deleteAccount`) and the website's
  (`/legal/delete-account`): change one, change all three.

### The painter's own books · `work/`

Shown only to a painter who has them. They come from TeamVistaa, like the shop's register.

- **Attendance** (P14, `team.tsx`): a day at a time, back but never past today. Present, half day or
  absent for each person, and **Mark the rest present**. Below, what each is owed this month.
- **Estimates** (P15, P16): what was said to each. One estimate as the customer reads it, sent on
  WhatsApp; what the customer answered.
- **Sites** (P17, P18): what is still to collect; money in and out written down as it changes hands.
- **Shops** (P19, P20): what a shop owes and since when; got it, or didn't arrive; remind it, call it.

What the website does and the app doesn't yet: joining, paying for certification, answering quote
requests, adding people to the team and paying them, making an estimate, starting a site, the
material book and photos, and sending a shop a claim.
