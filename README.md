# HueVistaa Partner

The phone app for the businesses that work with HueVistaa: **paint shops** and **painters**. There
is one app and one sign-in, and the account decides which side opens. Somebody who is more than one
of these on the same sign-in — a shop owner who also paints, a painter with a counter, an owner with
two branches — switches between them from **Me** ("Your other work"). A shop owner starts their
painter work there too ("Work as a painter too"), which keeps it apart from the shop. Somebody whose
own sign-in is a customer's, with a shop the team added to it, goes straight into that shop.

**A painter** scans a finished job's colour board and earns points:

| Tab | What it's for |
| --- | --- |
| **Home** | The points, and Scan. Then only what there is to say: points about to run out, the painter's own work, the next voucher, and whether customers can see them. |
| **Rewards** | The cash vouchers, each priced against the balance. My vouchers, the points history, and the points rules. |
| **Scan** | The board's QR by camera, as a PDF, or typed. |
| **Customers** | One switch: customers nearby can see you, or they can't. The PIN code, and the card a customer sees. Only HueVistaa Certified painters are shown. |
| **Me** | The card (photo, name, address), mobile, reviews, the language, help, sign out, and Delete my account. |

A painter who keeps their own books also has them on Home: attendance, estimates, sites, and their
shops' khata.

**A shop** (its owner) sees its day:

| Tab | What it's for |
| --- | --- |
| **Today** | What needs the owner, first: price questions from the staff, and asks for leave. Then today's register (who is in, who isn't marked), and what waits on the website (painters' claims, the godown, painters' payments). When nothing is waiting, it says so. |
| **Staff** | The register for any day: each person's mark, from where and when, how late, and the note they left when they marked from away. A tap marks a day; **Mark the rest present** covers everyone not marked yet. It also shows where each went home from, marks sent late from a phone with no internet or made by the phone itself, and why overtime waits. Under it are the places staff mark in from, which are saved on the shop's website, and a switch that lets staff phones mark them by themselves. |
| **Asks** | Answer a price question in a line the employee reads in the HueVistaa Staff app. Approve leave (paid or without pay), or refuse it with a word. |
| **Prices** | The shop's price list, searched as it's typed, with the lowest price covered until tapped. Changing prices is on the website. |
| **Me** | The account, the shop, the shop's website (salaries, claims, the godown book, editing prices), the language, help, sign out. |

**The shop's day, and a painter's own books, come from TeamVistaa**, a service the backend talks to.
Until it is connected (`TEAMVISTAA_URL` on the backend), the shop's four tabs say what will be there
and who switches it on, and a painter's Home has no work tiles. Points, vouchers, the card and being
found by customers work without it.

Everything works in Hindi and English, and in light and dark. [docs/screens.md](docs/screens.md)
has every screen, [docs/design.md](docs/design.md) the design, and
[docs/play-store.md](docs/play-store.md) what Google Play asks: the listing, the Data safety form,
the permissions, the reviewers' accounts, and the steps in order.

The other apps:

- **HueVistaa Staff**, for the people at a shop's counter.
- **HueVistaa**, for homeowners. It is homeowners-only: a painter or a shop signing in there is
  sent here (VikramMali14/HuevistaaMobile#53).

All three talk to the same backend (`api.huevistaa.com`).

## Getting started

Expo SDK 57, React Native 0.86, TypeScript, expo-router.

```bash
npm install
```

```bash
cp .env.example .env
```

```bash
npm start
```

It opens in **Expo Go**, on a phone or an Android emulator. Point `EXPO_PUBLIC_API_ORIGIN` in `.env`
at a HueVista backend; the Android emulator reaches this computer at `http://10.0.2.2:8080`.

| Script | What it does |
| --- | --- |
| `npm start` | Metro, for Expo Go or an emulator |
| `npm run web` | The screens in a browser, for a quick look (tokens are kept in memory there) |
| `npm run typecheck` | TypeScript, strict |
| `npm run lint` | ESLint with Expo's config and the React Compiler's rules |
| `npm test` | Jest: unit tests, and both sides through their real routes with only the network faked |
| `npm run check` | All three |
| `npm run icons` | Draws the icon and splash images again (`scripts/make-icons.py`, Python with Pillow) |
| `npm run board-reader` | Builds the board reader's page again (pdf.js and jsQR in a WebView, for a board's PDF) |

## Signing in

The rules are the same as on the partner website:

- **Mobile number:** `POST /api/auth/phone/start`, then `/verify` with `intent: "shop"`, both with
  `purpose: "signin"`: the app makes no accounts.
  - A number no account holds gets no code (`PHONE_NOT_REGISTERED`). The app says so at once and
    offers joining as a painter and a free shop account, both on the website.
  - A painter's or a shop's number signs in.
  - Where the server asks for it (`SHOP_EMAIL_CODE_ENABLED`, off unless it is set), a shop on a
    phone it hasn't used for 30 days first confirms a code sent to its email. The phone is then
    trusted for 30 days, and its token is kept in secure storage, across sign-outs.
  - A number with an account but no shop or painter behind it, a homeowner's, opens nothing
    (`shopSignupRequired`) and gets the same two ways on.
- **Email and password:** the same.
- **Not a shop or a painter:** nothing of the sign-in is kept, and the app says where the account
  belongs. It is not ended on the server, because the backend's logout ends every session the
  account has, and their own app should stay signed in.
  - Somebody at a shop's counter: HueVistaa Staff.
  - A homeowner: HueVistaa.
  - An admin or a distributor: the website.

The rule lives in one place, `src/auth/sides.ts`.

A link that arrives while nobody is signed in is kept through the sign-in
(`src/auth/pending-route.ts`, as in the HueVistaa app). That is how the HueVistaa app hands a
painter over: its board links open `huevistaapartner://painter/claim/{token}`, and the board's
claim is still there once the painter has signed in. Not after a sign-out by choice, since
whoever signs in next may be someone else.

## The backend it uses

| | |
| --- | --- |
| The account | `POST /api/auth/phone/start`, `…/phone/verify`, `…/login`, `…/login/email-code` (and `/resend`), `GET` and `PATCH /api/auth/profile`, `POST /api/auth/refresh`, `…/logout`, `DELETE /api/auth/account` |
| The shop | `GET /api/organizations/mine`, `GET /api/shop-alerts` |
| The register | `GET /api/organizations/{orgId}/attendance?date=`, `PUT …/attendance/{staffId}/{date}`, `POST …/attendance/day/{date}`, `PUT …/attendance/settings` |
| Leave | `GET …/attendance/leave`, `POST …/attendance/leave/{id}/answer` |
| Prices | `GET /api/organizations/{orgId}/price-list`, `GET …/price-requests`, `POST …/price-requests/{id}/answer` |
| The painter | Points and vouchers: `/api/painter/points`, `/api/painter/rewards`, `/api/painter/redemptions`. A board: `/api/rewards/{token}`. What customers bought with the painter's number: `/api/painter/referrals`, and `/api/referrals/{token}` for a book sold before such points were paid with the sale. The card and being found: `/api/painters/me/**`, `/api/nearby/**`. Their own books: `/api/painter/crew/**`, `…/estimates/**`, `…/sites/**`, `…/commission/**` |

## How it is laid out

```
app/
  (auth)/                 welcome, phone, code, email, email-code
  shop/                   the shop's side (RETAILER): (tabs) index, staff, asks, prices, me
  painter/                the painter's side (PAINTER): (tabs) index, rewards, scan, nearby, profile;
                          the claims, vouchers, points and their rules, the card, reviews; work/
  edit-name.tsx, mobile-number.tsx, delete-account.tsx, not-partner.tsx
src/
  auth/                   the session (shop or painter), sides.ts, secure token storage
  api/endpoints/          auth, shop, and the painter's: painter, rewards, work, nearby
  features/shop/          ShopContext, the register's sheets, places, price cards, words, SwitchedOff
  features/painter/       the painter's screens' logic, the board reader
  features/work/          the painter's own books
  features/settings/      language, help, sign-out and deleting the account, shared by both sides
  i18n/                   en.ts / hi.ts, with painter-en.ts / painter-hi.ts for the painter's side;
                          server-hi.ts is the Hindi for what the server says in English
  theme/                  the colours (hues.ts: one for each part of the app), type and spacing
  navigation/TabBar.tsx   the bottom bar (a painter's Scan stands up out of it)
plugins/                  two settings for the Android project. A text keeps its last word on Android 15 and
                          later: take it out with the upgrade to React Native 0.88, which does it itself.
                          And the app, its photo buttons with it, goes on working after the phone's text
                          size is changed: take it out once Expo does it itself (the file says how to tell)
patches/                  one fix inside a library, put in by `npm install` (patch-package). As the app starts,
                          two threads set up react-native-screens at the same moment, and the app can stop there
                          or at a page opened later. Version 4.28.0 of the library has the same fix: delete the
                          file with the upgrade to Expo SDK 58
docs/store/               the listing's icon, feature graphic and screenshots
```

## Building

EAS profiles are in `eas.json`:

- `development`: an internal build.
- `preview`: an APK to pass around.
- `production`: a Play Store bundle.

Android package and iOS bundle: `com.gridstore.huevistaa.partner`.

```bash
npx eas-cli@latest build --profile preview --platform android
```

**A test APK without any account:** `.github/workflows/android-apk.yml` builds one on each push to
`main` or a `claude/` branch that changes more than the docs. GitHub → Actions → **Android APK** → the
run → the `huevistaa-partner-apk` artifact, a zip with the APK in it. It talks to the live servers. It
is signed with the Expo template's debug key, so it is for trying on a phone, never for the store. The
build stops if the finished app asks a phone for something the Data safety form doesn't speak of.

## Next

- Joining as a painter in the app: register, Google sign-in and "forgot password" are on the painter
  website.
- Asking for certification, answering a customer's request for a quote, and the writing half of a
  painter's own books. They are on the painter website too.
- Notifications: points from a customer's purchase, a voucher sent or refused, a staff member's ask, a
  painter's claim. The server already sends them to a phone that registered (`POST /api/me/push-tokens`).
  The app needs `expo-notifications` and a Firebase project for it, and the Data safety answers change.
- Adding staff, and checking claims and painter sales, in the app. Both are on the website for now.
- The board links (`huevistaa.com/r/…`) opening this app for painters. That needs the website's
  `assetlinks.json` to name this app too.
- Crash reports and over-the-air updates, once the app has an EAS project.
- Expo SDK 58 (React Native 0.88) once version 1.0.0 is out and quiet. It has the fixes in `patches/`
  and `plugins/with-measured-text.js` itself.
