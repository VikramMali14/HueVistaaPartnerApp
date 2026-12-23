/**
 * The server writes its refusals in English, for people, and the app shows them as they come. These are
 * the ones a painter can meet here, in Hindi: codes and the mobile number, colour boards and referral
 * links, vouchers, the card and its PIN, deleting the account. One that isn't here, or that the server has
 * reworded since, is still shown as it came. `$1` is the first number in it.
 */
const SAID: readonly (readonly [RegExp, string])[] = [
  // A code that was texted or emailed.
  [/^Incorrect code\. 0 attempts left\.$/, "कोड ग़लत है। अब नया कोड मँगाएँ।"],
  [/^Incorrect code\. 1 attempt left\.$/, "कोड ग़लत है। अब सिर्फ़ एक मौक़ा और है।"],
  [/^Incorrect code\. (\d+) attempts left\.$/, "कोड ग़लत है। $1 बार और कोशिश कर सकते हैं।"],
  [/^Too many incorrect attempts\. (?:Ask for|Request) a new code\.$/, "कई बार ग़लत कोड डाला गया। नया कोड मँगाएँ।"],
  [/^Too many incorrect attempts — sign in again to get a new (?:code|one)\.$/, "कई बार ग़लत कोड डाला गया। नए कोड के लिए फिर से साइन इन करें।"],
  [/^That code has expired\. (?:Ask for|Request) a new one\.$/, "इस कोड का समय ख़त्म हो गया। नया कोड मँगाएँ।"],
  [/^This code has expired — sign in again to get a new one\.$/, "इस कोड का समय ख़त्म हो गया। नए कोड के लिए फिर से साइन इन करें।"],
  [/^This sign-in has expired — please sign in again\.$/, "साइन इन का समय ख़त्म हो गया। फिर से साइन इन करें।"],
  [/^(?:Ask for|Request) a code first\.$/, "पहले कोड मँगाएँ।"],
  [/^Please wait (\d+) ?s(?:econds)? before (?:asking for|requesting) another code\.$/, "नया कोड मँगाने से पहले $1 सेकंड रुकें।"],
  [/^We've sent this code a few times already — sign in again to start over\.$/, "यह कोड कई बार भेजा जा चुका है। फिर से साइन इन करें।"],
  [/^You've asked for too many codes for this number\. Try again in an hour\.$/, "इस नंबर पर बहुत बार कोड मँगाया गया। एक घंटे बाद फिर से कोशिश करें।"],
  [
    /^This number has had its codes for today\. Try again tomorrow, or sign in with your email\.$/,
    "इस नंबर पर आज के सारे कोड भेजे जा चुके हैं। कल फिर से कोशिश करें, या ईमेल से साइन इन करें।",
  ],
  [/^Too many codes have been requested from your network\. Try again in an hour\.$/, "आपके इंटरनेट से बहुत बार कोड मँगाया गया। एक घंटे बाद फिर से कोशिश करें।"],
  [/^Too many codes have been requested from your network today\. Try again tomorrow\.$/, "आज आपके इंटरनेट से बहुत बार कोड मँगाया गया। कल फिर से कोशिश करें।"],
  [
    /^We can't send sign-in codes at the moment\. Please sign in with your email, or try again later\.$/,
    "अभी हम साइन इन का कोड नहीं भेज पा रहे हैं। ईमेल से साइन इन करें, या थोड़ी देर बाद फिर से कोशिश करें।",
  ],

  // Signing in, and asking for something too often.
  [/^Signing in with a mobile number isn't available\.$/, "अभी मोबाइल नंबर से साइन इन नहीं हो सकता। ईमेल से साइन इन करें।"],
  [/^Too many failed attempts\. Try again in about (\d+) minutes?\.$/, "कई बार ग़लत पासवर्ड डाला गया। लगभग $1 मिनट बाद फिर से कोशिश करें।"],
  [/^Too many attempts from your network\. Please wait a while and try again\.$/, "आपके इंटरनेट से बहुत ज़्यादा कोशिशें हो गईं। थोड़ी देर रुकें और फिर से कोशिश करें।"],
  [/^Too many of these from your account\. Please wait a while and try again\.$/, "आपके अकाउंट से बहुत ज़्यादा कोशिशें हो गईं। थोड़ी देर रुकें और फिर से कोशिश करें।"],
  [/^That account is closed\. Please sign up again\.$/, "यह अकाउंट बंद हो चुका है। नया अकाउंट बनाएँ।"],

  // The mobile number.
  [/^This mobile number is already verified\.$/, "यह मोबाइल नंबर पहले से कन्फ़र्म है।"],
  [
    /^That mobile number is already in use on another account\. Sign in with it, or use a different number\.$/,
    "यह मोबाइल नंबर किसी और अकाउंट पर है। उसी से साइन इन करें, या कोई दूसरा नंबर इस्तेमाल करें।",
  ],
  [
    /^That mobile number already signs in to a separate customer account\. If it's yours, .+$/,
    "यह मोबाइल नंबर एक अलग ग्राहक अकाउंट पर है। वह आपका है, तो उसे यहाँ ले आएँ। फिर इसी नंबर से आप यहाँ साइन इन करेंगे।",
  ],

  // A colour board that pays nothing.
  [/^That code isn't one of ours\.$/, "यह कोड HueVistaa का नहीं है।"],
  [/^This board came from a free library room, so there are no points on it\.$/, "यह बोर्ड मुफ़्त लाइब्रेरी वाले कमरे का है, इसलिए इस पर पॉइंट्स नहीं हैं।"],
  [/^This room was bought with points, not money, so its board carries no points\.$/, "यह कमरा पैसों से नहीं, पॉइंट्स से लिया गया था, इसलिए इसके बोर्ड पर पॉइंट्स नहीं हैं।"],
  [
    /^This room came with the shop's plan rather than being bought, so its board carries no points\.$/,
    "यह कमरा ख़रीदा नहीं गया, दुकान के प्लान में मिला था, इसलिए इसके बोर्ड पर पॉइंट्स नहीं हैं।",
  ],
  [/^This room wasn't bought, so its board carries no points\.$/, "यह कमरा ख़रीदा नहीं गया था, इसलिए इसके बोर्ड पर पॉइंट्स नहीं हैं।"],
  [/^This code opens your review of the finished room\. There is nothing on it to claim\.$/, "इस कोड से आप पूरे हुए कमरे का रिव्यू लिख सकते हैं। इस पर लेने के लिए पॉइंट्स नहीं हैं।"],
  [/^This room's payment was refunded, so its board carries no points\.$/, "इस कमरे के पैसे वापस हो गए थे, इसलिए इसके बोर्ड पर पॉइंट्स नहीं हैं।"],
  [
    /^This room came free with a shop's redeem code rather than being bought by the customer, so its board carries no points\.$/,
    "यह कमरा ग्राहक ने ख़रीदा नहीं, दुकान के कोड से मुफ़्त मिला था, इसलिए इसके बोर्ड पर पॉइंट्स नहीं हैं।",
  ],
  [/^This board is more than (\d+) days old, so its reward has closed\.$/, "यह बोर्ड $1 दिन से ज़्यादा पुराना है, इसलिए अब इस पर पॉइंट्स नहीं मिलेंगे।"],
  [/^This is your own room, so its board doesn't pay a painter's points to you\.$/, "यह आपका अपना कमरा है, इसलिए इसके बोर्ड के पॉइंट्स आपको नहीं मिलते।"],
  [
    /^This job isn't finished yet: no colour board has been handed over from this room\. Scan the board once it has been downloaded\.$/,
    "यह काम अभी पूरा नहीं हुआ है: इस कमरे का कलर बोर्ड अभी किसी को दिया नहीं गया है। बोर्ड डाउनलोड होने के बाद इसे स्कैन करें।",
  ],
  [
    /^Board rewards aren't switched on yet\. Nothing has been used up — scan again once they are\.$/,
    "बोर्ड के पॉइंट्स अभी चालू नहीं हुए हैं। यह बोर्ड बेकार नहीं गया: चालू होने पर इसे फिर से स्कैन करें।",
  ],
  [
    /^Somebody scanned this board a moment before you, .+$/,
    "आपसे पल भर पहले किसी और ने यह बोर्ड स्कैन कर लिया, इसलिए इसके पॉइंट्स उन्हें मिल गए। एक बोर्ड के पॉइंट्स एक ही बार मिलते हैं।",
  ],

  // A referral link.
  [/^These points have already been taken\.$/, "ये पॉइंट्स पहले ही लिए जा चुके हैं।"],
  [/^No such referral link\.$/, "यह रेफ़रल लिंक हमें नहीं मिला।"],

  // A voucher.
  [/^Not enough points \((\d+) left, (\d+) needed\)\..*$/, "पॉइंट्स कम हैं: आपके पास $1 हैं, और $2 चाहिए।"],
  [/^".+" has just gone out of stock\. Nothing has been taken off your balance\.$/, "यह वाउचर अभी-अभी ख़त्म हो गया। आपके पॉइंट्स नहीं कटे हैं।"],
  [
    /^Confirm your mobile number .+ Nothing has been taken off your balance\.$/,
    "पहले अपना मोबाइल नंबर कन्फ़र्म करें। वाउचर भेजने के लिए हमारी टीम इसी नंबर पर आपसे संपर्क करती है। आपके पॉइंट्स नहीं कटे हैं।",
  ],
  [/^Couldn't mint a voucher code just now\. Try again in a moment\.$/, "अभी वाउचर नहीं बन पाया। थोड़ी देर में फिर से कोशिश करें।"],

  // The card, its photo and its PIN.
  [/^Write your area and town, so customers know where you are\.$/, "अपना इलाक़ा और शहर लिखें, ताकि ग्राहकों को पता रहे कि आप कहाँ हैं।"],
  [/^Enter the PIN code you work in first, so customers near you can find you\.$/, "पहले उस इलाक़े का पिन कोड डालें जहाँ आप काम करते हैं, ताकि पास के ग्राहक आपको ढूँढ सकें।"],
  [/^We couldn't find that PIN code\. Check the six digits and try again\.$/, "यह पिन कोड हमें नहीं मिला। छह अंक जाँचकर फिर से डालें।"],
  [/^That isn't a PIN code\. A PIN has six digits, like (\d{6})\.$/, "पिन कोड में छह अंक होते हैं, जैसे $1।"],
  [/^Couldn't read that photo\.$/, "यह फ़ोटो पढ़ी नहीं जा सकी। कोई दूसरी फ़ोटो चुनें।"],
  [/^File size exceeds the maximum allowed limit of (\d+)MB\.$/, "यह फ़ोटो $1 MB से बड़ी है। छोटी फ़ोटो चुनें।"],

  // The painter's own books, which the team opens painter by painter.
  [/^This isn't available yet\.$/, "यह अभी चालू नहीं हुआ है।"],
  [
    /^Your team, estimates and site books aren't switched on for you yet\. HueVistaa is opening them to painters a few at a time\.$/,
    "टीम, एस्टीमेट और साइट का हिसाब अभी आपके लिए चालू नहीं हुआ है। HueVistaa इसे धीरे-धीरे सभी पेंटरों के लिए चालू कर रहा है।",
  ],

  // Deleting an account that still has a shop.
  [
    /^(?:This account owns an organization|One of your shops or your distributor account is still open), so .+$/,
    "आपकी दुकान अभी खुली है, इसलिए यह अकाउंट यहाँ से डिलीट नहीं हो सकता। पहले दुकान बंद करने या किसी और के नाम करने के लिए HueVistaa को लिखें।",
  ],
];

/** The server's sentence in Hindi, or as it came when it isn't one of these. */
export function serverHindi(message: string): string {
  const known = SAID.find(([said]) => said.test(message));
  return known ? message.replace(known[0], known[1]) : message;
}
