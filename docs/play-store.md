# Putting HueVistaa Partner in Google Play

What to decide, what to type into each form, and the order of the steps. Every answer about the app
was checked against its code for version 1.0.0. `src/__tests__/store-form.test.ts` fails when a new
library or setting would make one of them untrue, and the APK build on GitHub fails when the finished
app asks a phone for something this page doesn't list.

Google changes its forms, so read each question's wording as you answer it.

## What only the owner can do

| # | What | Why |
|---|---|---|
| 1 | **Check which kind of Play Console account you have.** | A personal account made after 13 November 2023 must first run a closed test: at least 12 testers, opted in for 14 days in a row. Only then can it apply for production. An organisation account doesn't have to, but opening one takes the company's D-U-N-S number. So on such a personal account, "publish in a few days" is not possible: start the closed test at once. |
| 2 | **Confirm the package name** `com.gridstore.huevistaa.partner`. | It can never change after the first upload. |
| 3 | **Put the legal pages live** (HueVistaFrontEnd: privacy, terms, delete account). | Google opens the addresses you give it. The privacy policy has to describe this app, and the terms have to hold the painters' points rules. |
| 4 | **Make two test accounts** for Google's reviewers. | See "App access" below. |
| 5 | **Decide how painters get certified.** | Only HueVistaa Certified painters are shown to customers, and a painter pays ₹299 a year for that on the painter website. The Google Play build must not send anybody to pay outside Google Play, so in this app the row opens our help page instead. Your team can also grant a year from the admin console. To sell the year in the app, it would have to go through Google Play Billing, as rooms do in the homeowner app. |
| 6 | **Ask a native Hindi speaker to read the app once.** | The Hindi was written with care and checked, but not by a native speaker. |
| 7 | **Decide how long a painter stays signed in.** | The server ends a sign-in that wasn't used for 7 days (`app.refresh-token.expiration-ms`, the websites' too). A painter who scans a board every few weeks would need a new texted code each time. 60 days suits a phone app better. |
| 8 | **Raise the server's limits on texted codes before launch day.** | To one internet address the server sends at most 6 codes in 15 minutes, 8 an hour and 20 a day, and it takes at most 12 typed codes in 15 minutes. Many phones on one mobile network can share an address, so painters signing in for the first time could be told "Too many attempts from your network". In the server's `.env`, set for example `RATE_LIMIT_OTP_SEND_MAX=60`, `RATE_LIMIT_OTP_CONFIRM_MAX=120`, `SMS_MAX_PER_IP_HOUR=100` and `SMS_MAX_PER_IP_DAY=300`. The limits per mobile number (3 an hour, 10 a day) and the 2,000 messages a day in all stay, and they keep the bill down. |

## The store listing

- **App name** (30 characters): `HueVistaa Partner for Painters`. The name under the icon stays
  "HueVistaa Partner". When shops use the app too, change it to `HueVistaa Partner`.
- **Short description** (80):
  `For painters: scan finished colour boards, earn points, get cash vouchers.`
- **Full description** (4000). It says only what works on the first day:

  > Finished a job? Scan the board and earn points.
  >
  > When a customer chooses their colours in HueVistaa, they get a colour board with a QR code on its
  > last page. Scan it when the work is done. The first to scan it gets the points.
  >
  > WITH HUEVISTAA PARTNER YOU CAN
  > • Scan the board with the camera, open it as a PDF, or type the code under the QR
  > • See your points, how you earned them, and when they run out
  > • Swap points for cash vouchers. Our team sends the voucher to your mobile
  > • Keep your card: your photo, your area, and what customers say about your work
  > • Be found by customers near you, once you are HueVistaa Certified
  >
  > MADE FOR WORK
  > • In Hindi and English
  > • Big buttons, and a picture for everything
  > • Light and dark
  >
  > POINTS, IN SHORT
  > A board gives 100 points, once, when its room was bought. When a customer buys with a HueVistaa
  > Certified painter's number, that painter gets the points at once, and the board gives none again.
  > A ₹500 voucher costs 500 points and a ₹2,000 voucher costs 1,900. Points last 365 days. They are
  > not money and can't be bought or sold.
  > Full rules: https://huevistaa.com/legal/terms#painter-points
  >
  > You need a HueVistaa painter account. Make one at https://painter.huevistaa.com/register
  >
  > Choosing colours for your own home? Get the HueVistaa app.

- **Hindi listing** (Main store listing → Manage translations → Hindi):
  - Name: `HueVistaa Partner: पेंटर ऐप`
  - Short: `पेंटरों के लिए: पूरे काम का बोर्ड स्कैन करें, पॉइंट्स कमाएँ, कैश वाउचर पाएँ।`
  - Full:

    > काम पूरा हुआ? बोर्ड स्कैन करें और पॉइंट्स कमाएँ।
    >
    > जब ग्राहक HueVistaa में अपने रंग चुनते हैं, तो उन्हें एक कलर बोर्ड मिलता है, जिसके आख़िरी पेज पर QR होता है। काम पूरा होने पर उसे स्कैन करें। जो सबसे पहले स्कैन करे, पॉइंट्स उसके।
    >
    > इस ऐप में आप
    > • बोर्ड को कैमरे से स्कैन करें, PDF में खोलें, या QR के नीचे का कोड लिखें
    > • अपने पॉइंट्स देखें: कैसे मिले और कब तक चलेंगे
    > • पॉइंट्स से कैश वाउचर लें। हमारी टीम वाउचर आपके मोबाइल पर भेजती है
    > • अपना कार्ड रखें: आपकी फ़ोटो, आपका इलाक़ा, और ग्राहकों की राय
    > • HueVistaa सर्टिफ़ाइड होने पर आस-पास के ग्राहकों को दिखें
    >
    > पॉइंट्स, थोड़े में
    > जिस बोर्ड का कमरा ख़रीदा गया हो, वह एक बार 100 पॉइंट्स देता है। ग्राहक किसी HueVistaa सर्टिफ़ाइड पेंटर का नंबर देकर ख़रीदे, तो पॉइंट्स उसी समय उस पेंटर को मिल जाते हैं, और बोर्ड से दोबारा नहीं मिलते। ₹500 का वाउचर 500 पॉइंट्स में और ₹2,000 का वाउचर 1,900 पॉइंट्स में मिलता है। पॉइंट्स 365 दिन चलते हैं। ये पैसे नहीं हैं, और इन्हें ख़रीदा या बेचा नहीं जा सकता।
    > पूरे नियम: https://huevistaa.com/legal/terms#painter-points
    >
    > इसके लिए HueVistaa पेंटर अकाउंट चाहिए। यहाँ बनाएँ: https://painter.huevistaa.com/register

- **Category**: Business.
- **Contact**: support@huevistaa.com · +91 95871 17391 · https://huevistaa.com
- **Privacy policy**: https://huevistaa.com/legal/privacy
- **Pictures**: ready in [`docs/store/`](store): the 512 × 512 icon, the 1024 × 500 feature graphic,
  and phone screenshots (1080 × 1920) in English and Hindi. They are the app's own screens with a
  made-up painter. Replace them with a real phone's whenever you like.
- Don't put a paint company's name or logo in the listing or its pictures.

**When the painters' own books are switched on** (attendance, estimates, sites, shop accounts), add
them to the description and add screenshots. Until then, leave them out: a listing that promises what
isn't there is refused.

## App access

All of the app is behind a sign-in, and a reviewer can't receive a texted code. In the admin console,
**Test accounts** makes accounts that sign in with an email and a password only.

1. Make a **painter** and a **shop**. Choose long passwords and use them nowhere else.
2. Admin → **Certified painters**: give the test painter a year, so the reviewer sees the card live.
   Hide the listing again after the review, or real customers near its PIN code see a test painter.
3. Play Console → App content → App access → *All or some functionality is restricted* → add both:

   > Open the app and press "Sign in with email". Painter: (email, password). Shop: (email, password).
   > No code is sent to these accounts.
   > A painter earns points by scanning the QR code on the last page of a colour board, a PDF our
   > customers get. To try it without a board: Scan → Type the code → (a board's code).
   > Nothing is sold in the app.

   Any board your team has made will do: its code is printed under the QR on the last page. A board
   from a free room opens the page and says why it gives no points.

Never put the passwords in this repository.

## Data safety

**The first questions**

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | Yes |
| Is all of the user data encrypted in transit? | Yes. Release builds refuse plain HTTP. |
| How can people create an account? | *My app does not allow users to create an account.* They sign in with an account made on our website. (A shop's owner can add a painter side to the sign-in they already have; it has its own delete.) |
| Can people ask for their data to be deleted? | Yes: in the app (Me → Delete my account), and at https://huevistaa.com/legal/delete-account |

**What is collected.** "Collected" means it leaves the phone. Answer for the app as it can be, not only
for what the server has switched on today: the books can be switched on without a new version.
Nothing is **shared**: the companies that handle data for us are service providers, which Google
doesn't count as sharing. A painter's card is shown to customers because the painter asks for it,
which it doesn't count either. No data is sold.

| Google's data type | What it is here | Required? | Purposes to tick |
|---|---|---|---|
| Personal info → **Name** | The account's name; names in a painter's own books | Required | App functionality, Account management |
| Personal info → **Email address** | Signing in with email | Optional | Account management |
| Personal info → **User IDs** | The account's own number | Required | Account management |
| Personal info → **Address** | The address on a painter's card; a site's address in their books | Optional | App functionality |
| Personal info → **Phone number** | Signing in; where a voucher is sent; customers' and team's numbers in a painter's books | Required | App functionality, Account management |
| Financial info → **Purchase history** | Points swapped for vouchers | Optional | App functionality |
| Financial info → **Other financial info** | A painter's own books: money on a site, wages, the shop's khata | Optional | App functionality |
| Location → **Approximate location** | The PIN code a painter types. The app never reads where the phone is. | Optional | App functionality |
| Messages → **Other in-app messages** | A shop's answers to its staff; a painter's notes to a shop | Optional | App functionality |
| Photos and videos → **Photos** | The painter's own photo, for their card | Optional | App functionality |
| App activity → **Other user-generated content** | Attendance marks, notes and estimates | Optional | App functionality |
| App activity → **Other actions** | Boards scanned, points taken | Required | App functionality, Fraud prevention |
| App info and performance → **Diagnostics** | Google's code scanner (ML Kit) reports how it performs | Required | Analytics |
| Device or other IDs → **Device or other IDs** | The scanner's own installation number; a shop's trusted-phone token, when the emailed code is on | Required | Analytics, Account management |

For every row: collected, not shared, not processed only for the moment ("ephemeral": no).

**Not collected**: precise location, contacts, calendar, SMS, call logs, microphone or sound, videos,
files (a board's PDF is read on the phone and never sent), the camera's picture while it scans,
health, web history, installed apps, app interactions, crash logs, an advertising ID. The app has no
ads, no analytics library, no crash reporter and no notifications.

What deleting an account removes and keeps is listed at the address above, for painters and for shops.
A shop's owner can't delete a shop from the app: its staff, codes and payouts would be left without
an owner. The app says so and tells them to write to us.

## Content rating

Category: *All other app types*.

- Violence, fear, sexuality, language, drugs, gambling, crude humour: none.
- People interact or exchange content: **yes**. A painter's card and reviews are seen by customers.
  The team reads a review before it is shown.
- Shares someone's exact location with others: **no**. A card shows the painter's area and the
  address they typed.
- Shares personal information with others: **yes**, only what the painter puts on their card, and
  their mobile number to a customer who asks for it.
- Digital purchases: **no**. Nothing is sold in the app.
- If it asks about cash rewards, vouchers or gift cards: **yes**. Points are swapped for cash
  vouchers. They are earned by finishing real jobs, never by chance.
- Unrestricted web access: no. The links open our own pages.
- Content made by AI: no.

**Target audience**: 18 and over. The app isn't for children.

## Permissions

What the finished app asks for. The APK build lists it in the run's summary each time.

| Permission | Why |
|---|---|
| `CAMERA` | Scanning the QR on a board, and taking the painter's own photo. Asked for when it is used. |
| `READ/WRITE_EXTERNAL_STORAGE` (up to Android 12) | Added by the photo picker for old phones. Up to Android 9 the phone asks for it when the painter takes their photo. |
| `INTERNET`, `ACCESS_NETWORK_STATE`, `VIBRATE`, `USE_BIOMETRIC`, `USE_FINGERPRINT` and the like | Ordinary ones, added by the libraries. The app never asks for a fingerprint. |

Blocked in `app.json`, so that no library brings them back: every location permission, the microphone,
wide access to photos and videos, starting with the phone, and drawing over other apps.

### Why there is no location permission

The app never reads where the phone is. A painter types a PIN code. A shop's places (where staff mark
in from) are saved on the shop's website, from **Staff → Save or change a place**.

An earlier version saved a place from where the owner stood. From 27 January 2027 Google wants a
declaration, with a reason it accepts, from every app that asks for the exact location, and a shop's
owner can do the same on the website. To bring the button back: revert the commit "No location
permission: a shop's place is saved on its website", fill in Google's location declaration, and add
*Precise location* to the form above and to the privacy policy.

## Points and vouchers

Google lets an app run a rewards programme, with conditions. How the app meets each:

| Google's condition | Where |
|---|---|
| The official rules are in the app | **Points rules**, from the points page and from Rewards (`app/painter/points-rules.tsx`) |
| The rate points are earned and spent at is easy to see, in the app and in the terms | The same page, and https://huevistaa.com/legal/terms#painter-points |
| Points can't be bought | Nothing in the app or on the server sells them |
| Nothing depends on chance | A board pays a fixed amount |

The numbers are the server's (`app.project-reward.*`, `app.room-referral.*`, `app.painter-referral.*`,
`app.points.validity-days` in HueVista's `application.properties`). The app can't read them before a
board is scanned, so `src/features/painter/rates.ts` repeats them. Change one and you change three
places: the server, that file, and the terms.

## Paying outside Google Play

An app in Google Play may not lead people to pay for anything digital outside it: not with a button, a
link or a sentence, in the app or in its listing. The Google Play build keeps to that:

- It sells nothing, and names no price for anything HueVistaa sells.
- **HueVistaa Certified** opens our help page, not the page where the year is paid.
- **My own home** isn't in it: that page of the website sells rooms.

A build made with `EXPO_PUBLIC_PAYMENTS=web` opens both pages. Never upload one to Google Play.

The other links open sign-up, help and legal pages, a shop's dashboard and, once they are switched on,
the books. Nobody pays on those pages, but a signed-in shop or painter can go on from them to one where
they do (a plan, a certified year). Should Google object, take out **Open the shop's website** first
(`app/shop/(tabs)/me.tsx`, `src/features/shop/SwitchedOff.tsx`).

## Everything else under App content

- **Ads**: no. **Advertising ID**: not used.
- **Government app**: no. **Financial features**: none. The app doesn't lend, invest or move
  money. **Health**: none. **News**: no.
- **Photo and video permissions**, **location permissions**, **foreground services**: Google asks
  only when the app requests them. This one doesn't.
- **Trader status**: trader. HueVistaa Technology Private Limited.

## The steps, in order

1. Put the legal pages live, and deploy the backend with the version that has Test accounts.
2. Try the test APK on a real phone: GitHub → Actions → **Android APK** → the newest run →
   `huevistaa-partner-apk`. It is a zip with the APK in it. Sign in as a painter, scan a board, swap
   points for a voucher, change the language, take a photo for the card, and delete a test account.
3. On your computer, with Node 22 and the newest code, open a terminal in the app's folder and install
   its packages. The next two commands can't read the app's settings without them.

   ```bash
   npm ci
   ```

   Make the Expo project, once. It asks you to sign in to Expo (a free account will do), and writes the
   project's id into `app.json`; commit that.

   ```bash
   npx eas-cli@latest init
   ```

4. Build the bundle for Google Play. Let EAS make the upload key, and keep a copy
   (`npx eas-cli@latest credentials`).

   ```bash
   npx eas-cli@latest build --profile production --platform android
   ```

5. Play Console → **Create app**: name as above, English (India), App, Free. Turn on Play App
   Signing and upload the `.aab` to **Internal testing**.
6. Fill in App content with the answers above, then the store listing and the pictures.
7. Uninstall the test APK of step 2 from the phone: it is signed with another key, and Google Play can't
   install over it. Then install the app from the internal test's link and try it again.
8. A personal account: open a **closed test** with 12 or more painters for 14 days, then apply for
   production. An organisation account: go straight to production.
9. Google reviews the app before anybody can install it. It says that can take up to seven days,
   sometimes longer, so send it at least a week before the day you want to be live. Watch the
   account's inbox and **Publishing overview** meanwhile: questions from Google come there.

The next version: raise `version` in `app.json` (1.0.0 → 1.0.1) and repeat steps 4 and 5. The number
Google compares goes up by itself.

## Where these rules come from

- [Kinds of developer account](https://support.google.com/googleplay/android-developer/answer/13634885?hl=en)
- [Testing for new personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)
- [How long a review takes](https://support.google.com/googleplay/android-developer/answer/9859751?hl=en)
- [Data safety form](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en)
- [Account deletion](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en)
- [Rewards and loyalty programmes](https://support.google.com/googleplay/android-developer/answer/9877032?hl=en)
- [Paying outside Google Play](https://support.google.com/googleplay/android-developer/answer/10281818?hl=en)
- [Exact location](https://support.google.com/googleplay/android-developer/answer/17033915?hl=en)
- [What ML Kit sends](https://developers.google.com/ml-kit/android-data-disclosure)
- [Which Android version to target](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en): Android 16, which this app does
- [16 KB memory pages](https://developer.android.com/guide/practices/page-sizes): all 27 native libraries
  in the APK are ready for them (checked on 22 December 2026)
