// A stand-in for the HueVista backend, for looking at the partner app's painter screens in a browser.
// Not part of the app. Run: node fake-api.mjs [port]
import { readFileSync } from "node:fs";
import http from "node:http";

const PORT = Number(process.argv[2] ?? 8099);
const PHOTO = readFileSync(new URL("./photo.png", import.meta.url));
const day = (offset = 0) => new Date(Date.now() + 330 * 60_000 + offset * 86_400_000).toISOString().slice(0, 10);
const at = (offsetDays = 0, time = "10:30:00") => `${day(offsetDays)}T${time}`;
const month = day().slice(0, 7);

const state = {
  certified: process.env.CERTIFIED !== "0",
  empty: process.env.EMPTY === "1",
  books: process.env.BOOKS !== "0",
  photo: false,
  listed: true,
  // For the store's pictures: a number nobody can have, only what the app offers, nothing about to run out.
  store: false,
};
/** What the painter has changed since this started. */
const mine = { name: "Ramesh Kumar", address: "Vaishali Nagar, Jaipur", photoVersion: null };

const user = () => ({
  id: "u-painter-1",
  name: mine.name,
  email: "ramesh@example.com",
  provider: "LOCAL",
  role: "PAINTER",
  emailVerified: true,
  phoneNumber: state.store ? "+915000012345" : "+919876543210",
  phoneVerified: true,
  hasPassword: true,
  namePending: false,
  customerProfileEnabled: true,
  commissionShops: state.empty || state.launch ? 0 : 2,
  workBooksEnabled: state.books,
  sides: [
    { id: "side-p", kind: "PAINTER", name: "Ramesh Kumar", current: true },
    { id: "side-c", kind: "CUSTOMER", name: "Ramesh Kumar", current: false },
    ...(state.sides ? [{ id: "side-s", kind: "SHOP", role: "RETAILER", label: "Sharma Paints", current: false, main: true, needsCode: true }] : []),
  ],
  createdAt: "2026-03-02T10:00:00",
});

const wallet = () =>
  state.empty
    ? { balance: 0, lifetimeEarned: 0, canRedeem: true, validityDays: 365, expiryWarningDays: 10, pendingRedemptions: 0, lots: [], recentActivity: [] }
    : {
        balance: 1250,
        lifetimeEarned: 3400,
        canRedeem: true,
        validityDays: 365,
        expiryWarningDays: 10,
        nextExpiringPoints: 100,
        nextExpiryAt: at(state.store ? 64 : 5),
        pendingRedemptions: 1,
        lots: [
          { id: "l1", pointsRemaining: 100, expiresAt: at(state.store ? 64 : 5) },
          { id: "l2", pointsRemaining: 450, expiresAt: at(96) },
          { id: "l3", pointsRemaining: 700, expiresAt: at(240) },
        ],
        recentActivity: [
          { id: "a1", points: 100, type: "PROJECT_QR_EARNED", label: "Board scanned", createdAt: at(0, "09:12:00") },
          { id: "a2", points: -500, type: "SPENT_ON_PAINTER_REWARD", label: "Redeemed", createdAt: at(-3, "18:40:00") },
          { id: "a3", points: 100, type: "PROJECT_QR_EARNED", label: "Board scanned", createdAt: at(-9, "12:05:00") },
          ...(state.store ? [] : [{ id: "b1", points: 100, type: "ROOM_REFERRAL_EARNED", label: "Room referral", createdAt: at(-12, "10:15:00") }, { id: "b2", points: 50, type: "PAINTER_REFERRAL_EARNED", label: "Combination Book", createdAt: at(-14, "19:20:00") }, { id: "b3", points: -100, type: "ROOM_REFERRAL_REVERSED", label: "Room referral refunded", createdAt: at(-15, "11:00:00") }]),
          { id: "a4", points: 100, type: "PROJECT_QR_EARNED", label: "Board scanned", createdAt: at(-21, "16:22:00") },
          ...(state.store
            ? [{ id: "a5", points: 50, type: "PAINTER_REFERRAL_EARNED", label: "Combination Book", createdAt: at(-27, "11:30:00") }, { id: "a6", points: 100, type: "PROJECT_QR_EARNED", label: "Board scanned", createdAt: at(-34, "17:05:00") }]
            : [{ id: "a5", points: -50, type: "EXPIRED", label: "Expired", createdAt: at(-40, "00:00:00") }]),
        ],
      };

const referral = (token) => ({ id: "ref-1", product: "SHADE_BOOK", referrerKind: "PAINTER", shopName: null, status: "CLAIMABLE", points: 50, amountPaise: 7900, buyerName: "Meena", soldAt: at(-2), claimBy: at(28), claimedAt: null, claimUrl: `https://huevistaa.com/rf/${token}`, claimable: true, refusal: null });

const catalogue = () => {
  const bal = wallet().balance;
  return [
    { code: "VOUCHER_500", title: "₹500 cash voucher", description: "A five-hundred-rupee cash voucher, sent to your mobile by the HueVistaa team.", category: "VOUCHER", pointsCost: 500, stock: null },
    { code: "VOUCHER_2000", title: "₹2,000 cash voucher", description: "A two-thousand-rupee cash voucher, sent to your mobile by the HueVistaa team.", category: "VOUCHER", pointsCost: 1900, stock: null },
    { code: "ROLLER_KIT", title: "Roller kit, 9 inch", description: "Two microfibre sleeves, a tray and an extension pole.", category: "TOOLS", pointsCost: 700, stock: 4 },
    { code: "SAFETY_SET", title: "Mask and goggles set", description: "Reusable mask with filters, and anti-fog goggles.", category: "SAFETY", pointsCost: 350, stock: 20 },
    { code: "SPRAY_GUN", title: "Electric spray gun", description: "700 W HVLP spray gun with two nozzles.", category: "TOOLS", pointsCost: 4500, stock: 0 },
  ].map((i) => ({ ...i, inStock: i.stock !== 0, affordable: i.stock !== 0 && bal >= i.pointsCost, pointsShort: Math.max(0, i.pointsCost - bal) }));
};

const redemptions = () =>
  state.empty
    ? []
    : state.store
    ? [
        { id: "r1", itemCode: "VOUCHER_500", itemTitle: "₹500 cash voucher", category: "VOUCHER", pointsSpent: 500, voucherCode: "HV-7K2M-9QXD", status: "PENDING", requestedAt: at(-3, "18:40:00") },
        { id: "r2", itemCode: "VOUCHER_2000", itemTitle: "₹2,000 cash voucher", category: "VOUCHER", pointsSpent: 1900, voucherCode: "HV-3F8P-2LRT", status: "FULFILLED", requestedAt: at(-60), handledAt: at(-58) },
        { id: "r3", itemCode: "VOUCHER_500", itemTitle: "₹500 cash voucher", category: "VOUCHER", pointsSpent: 500, voucherCode: "HV-9W4N-5BCJ", status: "FULFILLED", requestedAt: at(-121), handledAt: at(-120) },
      ]
    : [
        { id: "r1", itemCode: "VOUCHER_500", itemTitle: "₹500 cash voucher", category: "VOUCHER", pointsSpent: 500, voucherCode: "HV-7K2M-9QXD", status: "PENDING", requestedAt: at(-3, "18:40:00") },
        { id: "r2", itemCode: "SAFETY_SET", itemTitle: "Mask and goggles set", category: "SAFETY", pointsSpent: 350, voucherCode: "HV-3F8P-2LRT", status: "FULFILLED", requestedAt: at(-60), handledAt: at(-52) },
        { id: "r3", itemCode: "SPRAY_GUN", itemTitle: "Electric spray gun", category: "TOOLS", pointsSpent: 4500, voucherCode: "HV-9W4N-5BCJ", status: "REJECTED", requestedAt: at(-90), handledAt: at(-88), rejectionReason: "Out of stock with our supplier. Your points are back." },
      ];

const painter = () => ({
  userId: "u-painter-1",
  name: mine.name,
  email: "ramesh@example.com",
  phone: state.store ? "+915000012345" : "+919876543210",
  phoneVerified: true,
  serviceAreas: ["Vaishali Nagar", "Mansarovar", "C-Scheme"],
  specialties: ["Texture", "Royale", "Waterproofing"],
  yearsExperience: 12,
  dayRateInr: 900,
  rating: 4.7,
  ratingCount: 23,
  jobsCompleted: 41,
  active: true,
  listedForCustomers: state.listed,
  address: state.store && mine.address === "Vaishali Nagar, Jaipur" ? "Gandhi Path" : mine.address,
  photoVersion: mine.photoVersion ?? (state.photo ? "1766300000000" : null),
  latitude: 26.91,
  longitude: 75.74,
  locationUpdatedAt: at(-12),
  pincode: "302021",
  locationCity: "Jaipur",
  locationName: "Vaishali Nagar, Jaipur, Rajasthan",
  locationState: "RJ",
  locationPlace: "Jaipur, Rajasthan",
  workAreas: ["RJ-JAIPUR", "RJ-AJMER"],
  certified: state.certified,
  certifiedUntil: state.certified ? at(140) : null,
});

const TEAM = [
  { memberId: "m1", name: "Raju Meena", role: "PAINTER", phone: "+919812345678", payType: "DAY", payPaise: 800_00, dayRatePaise: 800_00, weekOff: "SUNDAY", startedOn: "2026-08-01", current: true },
  { memberId: "m2", name: "Sonu Saini", role: "HELPER", phone: null, payType: "DAY", payPaise: 500_00, dayRatePaise: 500_00, weekOff: "SUNDAY", startedOn: "2026-09-10", current: true },
  { memberId: "m3", name: "Kallu Ram", role: "PAINTER", phone: "+919900112233", payType: "MONTH", payPaise: 21_000_00, dayRatePaise: 700_00, weekOff: null, startedOn: "2026-05-20", current: true },
  { memberId: "m4", name: "Imran Khan", role: "HELPER", phone: null, payType: "DAY", payPaise: 550_00, dayRatePaise: 550_00, weekOff: "FRIDAY", startedOn: "2026-10-02", current: true },
];
const marks = { m2: "PRESENT", m3: "HALF_DAY" };
const register = (date = day()) => {
  const members = TEAM.map((m) => ({ memberId: m.memberId, name: m.name, role: m.role, date, status: marks[m.memberId] ?? null, auto: false, siteName: marks[m.memberId] ? "Gupta flat" : null }));
  const counts = {};
  members.forEach((m) => m.status && (counts[m.status] = (counts[m.status] ?? 0) + 1));
  return { date, today: date === day(), unmarkedPresent: false, members, counts, notMarked: members.filter((m) => !m.status).length };
};
const wages = () => ({
  month,
  members: [
    { memberId: "m1", name: "Raju Meena", current: true, month, present: 17, halfDays: 1, absent: 1, paidDays: 17.5, earnedPaise: 14_000_00, advancePaise: 3_000_00, paidPaise: 0, balancePaise: 11_000_00 },
    { memberId: "m2", name: "Sonu Saini", current: true, month, present: 18, halfDays: 0, absent: 0, paidDays: 18, earnedPaise: 9_000_00, advancePaise: 0, paidPaise: 4_000_00, balancePaise: 5_000_00 },
    { memberId: "m3", name: "Kallu Ram", current: true, month, present: 15, halfDays: 2, absent: 2, paidDays: 16, earnedPaise: 11_200_00, advancePaise: 12_000_00, paidPaise: 0, balancePaise: -800_00 },
    { memberId: "m4", name: "Imran Khan", current: true, month, present: 12, halfDays: 0, absent: 3, paidDays: 12, earnedPaise: 6_600_00, advancePaise: 1_000_00, paidPaise: 5_600_00, balancePaise: 0 },
  ],
  totalDuePaise: 16_000_00,
});

const ESTIMATES = [
  { id: "e3", estimateNo: 12, customerName: "Anita Sharma", siteAddress: "12, Civil Lines, Jaipur", status: "OPEN", totalPaise: 62_400_00, createdAt: at(-1) },
  { id: "e2", estimateNo: 11, customerName: "Mr Gupta", siteAddress: "Flat 402, Vaishali Nagar", status: "ACCEPTED", totalPaise: 45_000_00, siteId: "s1", createdAt: at(-20) },
  { id: "e1", estimateNo: 9, customerName: "Mehta Villa", siteAddress: "Malviya Nagar", status: "DECLINED", totalPaise: 1_28_000_00, createdAt: at(-46) },
];
const estimate = (id) => {
  const s = ESTIMATES.find((e) => e.id === id) ?? ESTIMATES[0];
  return {
    ...s,
    customerPhone: "9876501234",
    note: "50% advance before starting. Two coats included.",
    subtotalPaise: s.totalPaise + 2_000_00,
    discountPaise: 2_000_00,
    rooms: [
      { id: "rm1", name: "Hall", lengthFt: 16, widthFt: 12, heightFt: 10, wallsSqFt: 527, ceilingSqFt: 192 },
      { id: "rm2", name: "Bedroom", lengthFt: 12, widthFt: 11, heightFt: 10, wallsSqFt: 427, ceilingSqFt: 132 },
    ],
    lines: [
      { id: "ln1", name: "Putty, 2 coats", unit: "SQ_FT", qty: 954, ratePaise: 14_00, withMaterial: true, amountPaise: 13_356_00 },
      { id: "ln2", name: "Primer", unit: "SQ_FT", qty: 954, ratePaise: 6_00, withMaterial: true, amountPaise: 5_724_00 },
      { id: "ln3", name: "Royale emulsion, 2 coats", unit: "SQ_FT", qty: 954, ratePaise: 28_00, withMaterial: true, amountPaise: 26_712_00 },
      { id: "ln4", name: "Ceiling, distemper", unit: "SQ_FT", qty: 324, ratePaise: 12_00, withMaterial: true, amountPaise: 3_888_00 },
    ],
    shareToken: "tok-demo-1",
    customerAnsweredAt: s.status === "OPEN" ? null : at(-18),
    customerNote: s.status === "ACCEPTED" ? "Please start on Monday." : null,
    receivedPaise: 0,
  };
};

const SITES = [
  { id: "s1", name: "Gupta flat", customerName: "Mr Gupta", address: "Flat 402, Vaishali Nagar", status: "ACTIVE", startedOn: day(-14), estimateId: "e2", estimateNo: 11, teamDays: 38, agreedPaise: 45_000_00, receivedPaise: 20_000_00, spentPaise: 9_400_00, labourPaise: 18_600_00, profitPaise: 17_000_00, dueFromCustomerPaise: 25_000_00 },
  { id: "s2", name: "Civil Lines bungalow", customerName: "Dr Verma", address: "Civil Lines", status: "ACTIVE", startedOn: day(-3), teamDays: 6, agreedPaise: null, receivedPaise: 10_000_00, spentPaise: 2_100_00, labourPaise: 3_600_00, profitPaise: null, dueFromCustomerPaise: null },
  { id: "s0", name: "Mansarovar shop", customerName: "Jain Traders", address: "Mansarovar", status: "FINISHED", startedOn: day(-80), finishedOn: day(-52), teamDays: 61, agreedPaise: 78_000_00, receivedPaise: 78_000_00, spentPaise: 21_000_00, labourPaise: 34_000_00, profitPaise: 23_000_00, dueFromCustomerPaise: 0 },
];
const siteBook = (id) => {
  const s = SITES.find((x) => x.id === id) ?? SITES[0];
  return {
    site: s,
    team: [
      { memberId: "m1", name: "Raju Meena", days: 13, labourPaise: 10_400_00 },
      { memberId: "m2", name: "Sonu Saini", days: 12.5, labourPaise: 6_250_00 },
    ],
    teamDays: s.teamDays,
    labourPaise: s.labourPaise,
    money: {
      agreedPaise: s.agreedPaise,
      estimatePaise: s.agreedPaise,
      receivedPaise: s.receivedPaise,
      spentPaise: s.spentPaise,
      labourPaise: s.labourPaise,
      profitPaise: s.profitPaise,
      dueFromCustomerPaise: s.dueFromCustomerPaise,
      entries: [
        { id: "mn3", kind: "SPENT", category: "MATERIAL", amountPaise: 6_200_00, paidOn: day(-2), mode: "UPI", note: "Putty and primer, Sharma Paints" },
        { id: "mn2", kind: "RECEIVED", category: "PART", amountPaise: 10_000_00, paidOn: day(-6), mode: "UPI", note: null },
        { id: "mn1", kind: "RECEIVED", category: "ADVANCE", amountPaise: 10_000_00, paidOn: day(-14), mode: "CASH", note: "Given by Mr Gupta" },
      ],
    },
    items: [
      { itemKey: "k1", name: "Asian Paints Royale", detail: "4 L", came: 6, went: 1, used: 5, unit: "PIECE" },
      { itemKey: "k2", name: "Birla White putty", detail: "40 kg", came: 8, went: 0, used: 8, unit: "BAG" },
    ],
    entries: [],
  };
};

const SHOPS = [
  { linkId: "k1", shopName: "Sharma Paints", place: "Vaishali Nagar, Jaipur", shopPhone: "+911412345678", status: "ACTIVE", commissionType: "PERCENT_OF_BILL", percentBp: 300, terms: "3% of the bill", balancePaise: 4_850_00, pendingClaims: 1, paymentsWaiting: 1, owedSince: day(-34) },
  { linkId: "k2", shopName: "Balaji Hardware & Paints", place: "Mansarovar, Jaipur", shopPhone: "+911419876543", status: "ACTIVE", commissionType: "PRODUCT_WISE", terms: "By product", balancePaise: 0, pendingClaims: 0, paymentsWaiting: 0, owedSince: null },
];
const khata = (id) => ({
  shop: SHOPS.find((s) => s.linkId === id) ?? SHOPS[0],
  balancePaise: (SHOPS.find((s) => s.linkId === id) ?? SHOPS[0]).balancePaise,
  entries: [
    { id: "ce1", source: "PAINTER_CLAIM", status: "PENDING", billNo: "SP-2210", billDate: day(-2), claimedPaise: 620_00, createdAt: at(-2) },
    { id: "ce2", source: "SHOP_ENTRY", status: "APPROVED", billNo: "SP-2154", billDate: day(-16), claimedPaise: 1_850_00, approvedPaise: 1_850_00, createdAt: at(-16) },
    { id: "ce3", source: "PAINTER_CLAIM", status: "PARTLY_APPROVED", billNo: "SP-2098", billDate: day(-34), claimedPaise: 3_400_00, approvedPaise: 3_000_00, shopNote: "Putty is not counted", createdAt: at(-34) },
  ],
  payments: [
    { id: "cp1", amountPaise: 2_000_00, mode: "UPI", reference: "4412 8890 1123", paidOn: day(-1), painterStatus: "WAITING", notes: [] },
    { id: "cp2", amountPaise: 1_500_00, mode: "CASH", paidOn: day(-30), painterStatus: "RECEIVED", notes: [] },
  ],
});

const workAreas = {
  anywhere: "IN",
  states: [
    {
      code: "RJ",
      name: "Rajasthan",
      nameHi: "राजस्थान",
      divisions: [
        ["RJ-AJMER", "Ajmer", "अजमेर", "Bhilwara, Nagaur, Tonk, Beawar", "भीलवाड़ा, नागौर, टोंक, ब्यावर"],
        ["RJ-JAIPUR", "Jaipur", "जयपुर", "Sikar, Alwar, Jhunjhunu", "सीकर, अलवर, झुंझुनूं"],
        ["RJ-JODHPUR", "Jodhpur", "जोधपुर", "Pali, Barmer, Jaisalmer", "पाली, बाड़मेर, जैसलमेर"],
        ["RJ-UDAIPUR", "Udaipur", "उदयपुर", "Chittorgarh, Rajsamand", "चित्तौड़गढ़, राजसमंद"],
      ].map(([code, name, nameHi, hint, hintHi]) => ({ code, name, nameHi, hint, hintHi })),
    },
  ],
};

const certification = () => ({
  price: 299_00,
  certified: state.certified,
  certifiedUntil: state.certified ? at(140) : null,
  status: state.certified ? "APPROVED" : "NONE",
});

// A shop's owner, for the other side of the app: whoever signs in as shop@example.com.
const SHOP_USER = { id: "u-shop-1", name: "Ramesh Sharma", email: "shop@example.com", provider: "LOCAL", role: "RETAILER", emailVerified: true, phoneNumber: "+919800011122", phoneVerified: true, hasPassword: true, sides: [], createdAt: "2026-01-02T10:00:00" };
const waiting = (by, item) => ({ by, item, at: at(0, "11:20:00") });
const shopAlerts = () => ({ total: state.empty ? 0 : 7, shops: [{ orgId: "o1", shopName: "Sharma Paints", role: "OWNER", openRequests: state.empty ? 0 : 2, newestRequest: waiting("Suresh", "Royale Glitz 1 L"), staffSalesWaiting: state.empty ? 0 : 1, painterClaimsWaiting: state.empty ? 0 : 1, materialListsWaiting: 0, paymentsNotReceived: state.empty ? 0 : 1, duesAsked: 0, godownEntries: 0, leaveRequestsWaiting: state.empty ? 0 : 1, newestLeaveRequest: waiting("Mohan", null), correctionsWaiting: state.empty ? 0 : 1 }] });
const staffDay = (id, name, extra = {}) => ({ staffId: id, staffName: name, date: day(), status: null, auto: false, ...extra });
const shopRegister = () => ({
  shopId: "o1", shopName: "Sharma Paints", date: day(), today: true, unmarkedPresent: false, shiftStart: "10:00", shiftEnd: "20:00", lateGraceMinutes: 10, features: ["PLACE_KINDS", "TRENDS"],
  places: [{ id: "pl1", name: "Shop", radiusMetres: 100, setByName: "Ramesh", updatedAt: at(-30), latitude: 26.45, longitude: 74.64 }],
  staff: [
    staffDay("s1", "Suresh", { status: "PRESENT", markedBy: "STAFF", checkedInAt: at(0, "10:05:00"), location: "AT_PLACE", placeName: "Shop", late: true, lateMinutes: 5 }),
    staffDay("s2", "Mohan"),
    staffDay("s3", "Kavita", { status: "HALF_DAY", markedBy: "SHOP", updatedByName: "Ramesh" }),
  ],
  counts: { PRESENT: 1, HALF_DAY: 1, NOT_MARKED: 1 },
});
const priceList = () => ({ shopId: "o1", shopName: "Sharma Paints", access: "OWNER", viewerName: "Ramesh", seesLowest: true, hasGodown: true, items: state.empty ? [] : [
  { id: "i1", name: "Apex Ultima", brand: "Asian Paints", category: "Exterior", packs: [{ id: "p1", label: "10 L", mrp: 4400, sellingPrice: 4150, lowestPrice: 3950, godownQty: 6 }, { id: "p2", label: "20 L", mrp: 8600, sellingPrice: 8200, lowestPrice: 7800, godownQty: 2 }] },
  { id: "i2", name: "Tractor Emulsion", brand: "Asian Paints", category: "Interior", packs: [{ id: "p3", label: "20 L", sellingPrice: 3100, lowestPrice: 2950 }] },
  { id: "i3", name: "Birla White Putty", brand: "Birla White", category: "Putty", note: "Two bags or more: ask", packs: [{ id: "p4", label: "40 kg", mrp: 1050, sellingPrice: 920, lowestPrice: 880, godownQty: 41 }] },
] });
const shopRoutes = [
  ["GET", /^\/api\/auth\/profile$/, () => SHOP_USER],
  ["GET", /^\/api\/organizations\/mine$/, () => [{ id: "o1", name: "Sharma Paints", type: "RETAILER", city: "Ajmer" }]],
  ["GET", /^\/api\/shop-alerts$/, shopAlerts],
  ["GET", /^\/api\/organizations\/o1\/attendance$/, shopRegister],
  ["GET", /^\/api\/organizations\/o1\/attendance\/leave$/, () => (state.empty ? [] : [{ id: "l1", orgId: "o1", staffId: "s2", staffName: "Mohan", fromDay: day(3), toDay: day(5), days: 3, reason: "Sister's wedding", status: "OPEN", createdAt: at(-1) }])],
  ["GET", /^\/api\/organizations\/o1\/attendance\/corrections$/, () => (state.empty ? [] : [{ id: "c1", orgId: "o1", staffId: "s1", staffName: "Suresh", kind: "CORRECTION", day: day(-1), inTime: "10:00", outTime: "20:00", reason: "Phone was off", status: "OPEN", createdAt: at(-1) }])],
  ["GET", /^\/api\/organizations\/o1\/attendance\/overtime$/, () => []],
  ["GET", /^\/api\/organizations\/o1\/attendance\/trends$/, () => ({ months: [month], staff: [], shop: [] })],
  ["GET", /^\/api\/organizations\/o1\/piece-work$/, () => []],
  ["GET", /^\/api\/organizations\/o1\/staff$/, () => []],
  ["GET", /^\/api\/organizations\/o1\/price-list$/, priceList],
  ["GET", /^\/api\/organizations\/o1\/price-requests$/, () => (state.empty ? [] : [
    { id: "r1", itemText: "Royale Glitz 1 L", note: "Customer waiting", status: "OPEN", requestedByName: "Suresh", mine: false, createdAt: at(0, "11:20:00") },
    { id: "r2", itemText: "Apcolite enamel, white, 4 L", status: "OPEN", requestedByName: "Kavita", mine: false, createdAt: at(0, "10:50:00") },
  ])],
];

const routes = [
  // Refusals, for what the pages say about them: a password that begins with "wrong", and with refuse=1 every change.
  ["POST", /^\/api\/auth\/login$/, (m, q, body) =>
    /wron|rong/.test(body.password ?? "") ? { $status: 401, status: 401, error: "Unauthorized", message: "Bad credentials" } :
    /^shop@/.test(body.email ?? "")
      ? { accessToken: "shop-access", refreshToken: "shop-refresh", tokenType: "Bearer", expiresIn: 900, user: SHOP_USER }
      : { accessToken: "fake-access", refreshToken: "fake-refresh", tokenType: "Bearer", expiresIn: 900, user: user() }],
  // Nobody has an account with 90000 00000: a sign-in page is told so, and no code goes out.
  ["POST", /^\/api\/auth\/phone\/start$/, (m, q, body) =>
    body.purpose === "signin" && /9000000000$/.test(body.phone)
      ? { $status: 404, status: 404, error: "Not Found", message: "This mobile number isn't registered with HueVistaa yet. Create your account first, then sign in.", code: "PHONE_NOT_REGISTERED" }
      : { phone: "*********3210", expiresInSeconds: 600, resendAfterSeconds: 30 }],
  // 90000 00001 is a homeowner's.
  ["POST", /^\/api\/auth\/phone\/verify$/, (m, q, body) => /9000000001$/.test(body.phone) ? { shopSignupRequired: true, signupTicket: "ticket-1" } : ({ accessToken: "fake-access", refreshToken: "fake-refresh", tokenType: "Bearer", expiresIn: 900, user: user() })],
  ["POST", /^\/api\/auth\/refresh$/, () => ({ accessToken: "fake-access", refreshToken: "fake-refresh", tokenType: "Bearer", expiresIn: 900 })],
  ["POST", /^\/api\/auth\/logout$/, () => null],
  ["POST", /^\/api\/auth\/profiles\/switch$/, () => ({ emailCodeRequired: true, challengeToken: "challenge-1", emailHint: "s***p@example.com" })],
  ["GET", /^\/api\/auth\/profile$/, user],
  ["GET", /^\/api\/painter\/points$/, wallet],
  ["GET", /^\/api\/painter\/rewards$/, catalogue],
  ["GET", /^\/api\/painter\/redemptions$/, redemptions],
  ["POST", /^\/api\/painter\/rewards\/redeem$/, () => redemptions()[0] ?? { id: "rn", itemCode: "VOUCHER_500", itemTitle: "₹500 cash voucher", category: "VOUCHER", pointsSpent: 500, voucherCode: "HV-7K2M-9QXD", status: "PENDING", requestedAt: at(0) }],
  ["GET", /^\/api\/rewards\/([^/]+)$/, (m) => /^(sold|mine|back)/.test(m[1]) ? ({ token: m[1], projectId: "pr-9", role: "PAINTER", points: 100, claimable: false, paidAtSale: true, retailerClaimed: false, painterClaimed: !m[1].startsWith("back"), reason: m[1].startsWith("back") ? "This room's payment was refunded, so its board carries no points." : "The server's own sentence.", claimedBy: m[1].startsWith("back") ? null : { role: "PAINTER", name: m[1].startsWith("mine") ? "Ramesh Kumar" : "Suresh Verma", person: null, points: 100, claimedAt: at(-6), yours: m[1].startsWith("mine") }, expiresAt: at(60) }) : ({ token: m[1], projectId: "pr-9", role: "PAINTER", points: 100, claimable: !m[1].startsWith("taken"), reason: null, retailerClaimed: m[1].startsWith("taken"), painterClaimed: false, claimedBy: m[1].startsWith("taken") ? { role: "RETAILER", name: "Sharma Paints", person: "Imran", points: 100, claimedAt: at(-2), yours: false } : null, expiresAt: at(60) })],
  ["GET", /^\/api\/painter\/referrals$/, () => (state.empty || state.store ? [] : [referral("REFERRALaaaaaaaaaaaaaaaaaaa"), { ...referral("REFERRALbbbbbbbbbbbbbbbbbbb"), id: "ref-2", product: "ROOM", status: "CLAIMED", claimable: false, claimUrl: null }])],
  ["GET", /^\/api\/referrals\/([^/]+)$/, (m) => (m[1].startsWith("other") ? { ...referral(m[1]), buyerName: null, claimUrl: null, claimable: false, refusal: "This link is for the painter whose number the customer used. Sign in with that painter account to take the points." } : referral(m[1]))],
  ["POST", /^\/api\/referrals\/([^/]+)\/claim$/, () => ({ referralId: "ref-1", pointsAwarded: 50, balance: 1300, claimedAt: at(0) })],
  ["POST", /^\/api\/rewards\/([^/]+)\/claim$/, () => ({ projectId: "pr-9", role: "PAINTER", pointsAwarded: 100, balance: 1350, claimedAt: at(0) })],
  ["GET", /^\/api\/painters\/me$/, painter],
  ["PUT", /^\/api\/painters\/me$/, (m, q, body) => { if ("address" in body) mine.address = body.address; return painter(); }],
  ["POST", /^\/api\/painters\/me\/photo$/, () => { mine.photoVersion = String(Date.now()); return painter(); }],
  ["GET", /^\/api\/painters\/me\/reviews$/, () => ({ averageRating: 4.7, published: 3, waiting: 1, items: [
    { id: "rv1", rating: 5, body: "Clean work, on time, and swept up after.", displayName: "Anita S.", createdAt: at(-20) },
    { id: "rv2", rating: 5, body: "Good finish on the texture wall.", displayName: "Mr Gupta", createdAt: at(-60) },
    { id: "rv3", rating: 4, body: null, displayName: "Vikas", createdAt: at(-90) },
  ] })],
  ["DELETE", /^\/api\/auth\/account$/, () => null],
  ["PATCH", /^\/api\/auth\/profile$/, (m, q, body) => { if (body.name) mine.name = body.name; return user(); }],
  ["PUT", /^\/api\/painters\/me\/listing$/, painter],
  ["GET", /^\/api\/painters\/me\/certification$/, certification],
  ["GET", /^\/api\/nearby\/work-areas$/, () => workAreas],
  ["GET", /^\/api\/nearby\/places$/, (m, q) => (/^9/.test(q.get("q") ?? "") ? [] : [{ name: q.get("q"), region: "Rajasthan", pincode: q.get("q"), city: "Jaipur", latitude: 26.91, longitude: 75.74, state: "RJ", division: "RJ-JAIPUR" }])],
  ["GET", /^\/api\/nearby\/where$/, () => ({ name: "Vaishali Nagar, Jaipur, Rajasthan", place: "Jaipur, Rajasthan", state: "RJ", division: "RJ-JAIPUR" })],
  ["GET", /^\/api\/painter\/crew\/days$/, (m, q) => register(q.get("date") ?? day())],
  ["PUT", /^\/api\/painter\/crew\/days\/([^/]+)\/([^/]+)$/, (m, q, body) => { marks[m[2]] = body.status || null; return { ...register(m[1]).members.find((x) => x.memberId === m[2]) }; }],
  ["POST", /^\/api\/painter\/crew\/days\/([^/]+)$/, (m, q, body) => { TEAM.forEach((t) => (marks[t.memberId] ??= body.status)); return register(m[1]); }],
  ["GET", /^\/api\/painter\/crew\/wages$/, wages],
  ["GET", /^\/api\/painter\/crew$/, () => ({ members: TEAM })],
  ["GET", /^\/api\/painter\/estimates$/, () => ({ estimates: state.empty ? [] : ESTIMATES, hasRates: true })],
  ["GET", /^\/api\/painter\/estimates\/([^/]+)$/, (m) => estimate(m[1])],
  ["PUT", /^\/api\/painter\/estimates\/([^/]+)\/status$/, (m, q, body) => ({ ...estimate(m[1]), status: body.status })],
  ["GET", /^\/api\/painter\/sites$/, () => ({ sites: state.empty ? [] : SITES })],
  ["GET", /^\/api\/painter\/sites\/([^/]+)$/, (m) => siteBook(m[1])],
  ["POST", /^\/api\/painter\/sites\/([^/]+)\/money$/, (m, q, body) => ({ id: `mn${Date.now()}`, kind: ["ADVANCE", "PART", "FINAL"].includes(body.category) ? "RECEIVED" : "SPENT", ...body, paidOn: body.paidOn ?? day() })],
  ["GET", /^\/api\/painter\/commission$/, () => ({ upiId: "ramesh@upi", pendingRequests: 0, duePaise: state.empty ? 0 : 4_850_00, shops: state.empty ? [] : SHOPS })],
  ["GET", /^\/api\/painter\/commission\/shops\/([^/]+)$/, (m) => khata(m[1])],
  ["POST", /^\/api\/painter\/commission\/payments\/([^/]+)\/(received|not-received|notes)$/, (m) => ({ ...khata("k1").payments[0], painterStatus: m[2] === "received" ? "RECEIVED" : "NOT_RECEIVED" })],
  ["POST", /^\/api\/painter\/commission\/shops\/([^/]+)\/remind$/, () => ({ ...SHOPS[0], duesRemindedAt: at(0) })],
];

const seen = [];
/** The one file in an upload: its own headers, its size, and a JPEG's width and height. */
function partOf(bytes) {
  const start = bytes.indexOf("\r\n\r\n");
  const head = bytes.subarray(0, start).toString("utf8");
  const edge = head.split("\r\n")[0];
  const data = bytes.subarray(start + 4, bytes.lastIndexOf(`\r\n${edge}--`));
  let size = null;
  for (let at = 2; at < data.length - 9 && data[at] === 0xff; at += 2 + data.readUInt16BE(at + 2)) {
    const kind = data[at + 1];
    if (kind >= 0xc0 && kind <= 0xc3) {
      size = `${data.readUInt16BE(at + 7)}x${data.readUInt16BE(at + 5)}`;
      break;
    }
  }
  return { data, about: { head: head.split("\r\n").slice(1).join(" | "), bytes: data.length, jpeg: data[0] === 0xff && data[1] === 0xd8, size, exif: data.includes("Exif") } };
}

http
  .createServer((req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const cors = {
      "access-control-allow-origin": req.headers.origin ?? "*",
      "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*",
      "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
      "access-control-allow-credentials": "true",
    };
    if (req.method === "OPTIONS") return res.writeHead(204, cors).end();
    const parts = [];
    req.on("data", (c) => parts.push(c));
    req.on("end", () => {
      const bytes = Buffer.concat(parts);
      const raw = bytes.toString("utf8");
      // What the app has asked to change, for the emulator script to check.
      if (url.pathname === "/__seen") {
        res.writeHead(200, { ...cors, "content-type": "application/json" });
        return res.end(JSON.stringify(seen));
      }
      if (req.method !== "GET" && url.pathname.startsWith("/api/")) {
        const upload = (req.headers["content-type"] ?? "").startsWith("multipart/form-data") ? partOf(bytes) : null;
        if (upload) mine.photo = upload.data;
        seen.push(upload ? { what: `${req.method} ${url.pathname}`, ...upload.about } : { what: `${req.method} ${url.pathname}`, body: raw.slice(0, 300) });
      }
      // The screenshot script sets what kind of painter this is: /__set?empty=1&certified=0&books=0
      if (url.pathname === "/__set") {
        for (const [k, v] of url.searchParams) state[k] = v === "1";
        return res.writeHead(200, cors).end("ok");
      }
      if (req.method === "GET" && /^\/api\/painters\/[^/]+\/photo$/.test(url.pathname)) {
        // A drawn face, standing in for the painter's photo.
        res.writeHead(200, { ...cors, "content-type": mine.photo ? "image/jpeg" : "image/png" });
        return res.end(mine.photo ?? PHOTO);
      }
      // A weak signal: an answer that begins and never ends, or one lost on its way back.
      if (state.stall && req.method === "GET" && url.pathname.startsWith("/api/")) {
        res.writeHead(200, { ...cors, "content-type": "application/json" });
        return void res.write('{"balance":');
      }
      if (state.hang && req.method === "POST" && url.pathname.endsWith("/claim")) return;
      if (state.cut && req.method === "POST" && url.pathname === "/api/painter/rewards/redeem") {
        res.writeHead(200, { ...cors, "content-type": "application/json", "content-length": 400 });
        res.flushHeaders();
        return void setTimeout(() => req.socket.destroy(), 400);
      }
      let body = {};
      try {
        body = raw ? JSON.parse(raw) : {};
      } catch {
        /* an upload: not read */
      }
      // As production is before TeamVistaa is connected: its addresses answer "off", and the bell is empty.
      if (state.launch) {
        const TV = [/^\/api\/organizations\/[^/]+\/(staff|attendance|salary|piece-work|price-list|price-requests|product-setup|catalogue-requests|godown|trade|commission|painter-sales)(\/.*)?$/, /^\/api\/(attendance|piece-work)(\/.*)?$/, /^\/api\/painter\/(commission|rates|estimates|sites|crew)(\/.*)?$/];
        if (TV.some((r) => r.test(url.pathname))) {
          res.writeHead(404, { ...cors, "content-type": "application/json" });
          return res.end(JSON.stringify({ status: 404, error: "Not Found", message: "This isn't available yet.", code: "TEAMVISTAA_OFF" }));
        }
        if (url.pathname === "/api/shop-alerts") {
          res.writeHead(200, { ...cors, "content-type": "application/json" });
          return res.end(JSON.stringify({ total: 0, shops: [] }));
        }
      }
      if (state.refuse && req.method !== "GET" && !url.pathname.startsWith("/api/auth")) {
        res.writeHead(500, { ...cors, "content-type": "application/json" });
        return res.end(JSON.stringify({ status: 500, error: "Internal Server Error", message: "Oops" }));
      }
      const asShop = req.headers.authorization === "Bearer shop-access";
      for (const [method, pattern, answer] of asShop ? [...shopRoutes, ...routes] : routes) {
        const m = url.pathname.match(pattern);
        if (m && method === req.method) {
          const out = answer(m, url.searchParams, body);
          res.writeHead(out === null ? 204 : (out.$status ?? 200), { ...cors, "content-type": "application/json" });
          return res.end(out === null ? "" : JSON.stringify(out));
        }
      }
      console.log("404", req.method, url.pathname);
      res.writeHead(404, { ...cors, "content-type": "application/json" });
      res.end(JSON.stringify({ message: "Not here." }));
    });
  })
  .listen(PORT, () => console.log(`fake api on ${PORT}`));
