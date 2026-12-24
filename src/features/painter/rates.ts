/**
 * What the server pays a painter, as it is set there (HueVista application.properties:
 * `app.project-reward.points` and `.claim-days`, `app.room-referral.points`,
 * `app.painter-referral.points`). The app can't read these before a board is scanned, so a change
 * there is a change here, in the painter website's words, and in the terms (HueVistaFrontEnd
 * src/app/legal/terms, "painter-points"). What a board pays is always read from the server and shown
 * before it is taken; these only say the rate.
 */
export const BOARD_POINTS = 100;
/** How long the QR on a finished board can be scanned, from the day the board was made. */
export const BOARD_DAYS = 90;
/** A customer bought a room, or the Colour Combination Book, with a certified painter's mobile number. */
export const ROOM_REFERRAL_POINTS = 100;
export const BOOK_REFERRAL_POINTS = 50;
/** How long points last, until the wallet says so itself. */
export const POINTS_DAYS = 365;
