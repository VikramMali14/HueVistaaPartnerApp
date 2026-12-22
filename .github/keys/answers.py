"""Temporary. Has the stand-in server answer as the real one does to a wrong code, wherever a code is typed."""
p = ".github/look/server.mjs"
s = open(p, encoding="utf8").read()

old = "const routes = [\n"
assert s.count(old) == 1
s = s.replace(old, '''const WRONG = { $status: 400, status: 400, error: "Bad Request", message: "Incorrect code. 4 attempts left." };
const SHOP_IN = () => ({ accessToken: "shop-access", refreshToken: "shop-refresh", tokenType: "Bearer", expiresIn: 900, user: SHOP_USER, deviceToken: "device-1" });
const routes = [
  // 000000 is wrong everywhere. 90000 00002 is a shop's, on a phone that hasn't had its emailed code.
  ["POST", /^\\/api\\/auth\\/phone\\/verify$/, (m, q, body) => body.code === "000000" ? WRONG : /9000000002$/.test(body.phone) ? { emailCodeRequired: true, challengeToken: "challenge-1", emailHint: "s***p@example.com" } : /9000000001$/.test(body.phone) ? { shopSignupRequired: true, signupTicket: "ticket-1" } : { accessToken: "fake-access", refreshToken: "fake-refresh", tokenType: "Bearer", expiresIn: 900, user: user() }],
  ["POST", /^\\/api\\/auth\\/login\\/email-code$/, (m, q, body) => (body.code === "000000" ? WRONG : SHOP_IN())],
  ["POST", /^\\/api\\/auth\\/verify\\/phone\\/send$/, () => ({ channel: "PHONE", destination: "+91 91234 56780", expiresInSeconds: 600, cooldownSeconds: 30 })],
  ["POST", /^\\/api\\/auth\\/verify\\/phone\\/confirm$/, (m, q, body) => (body.code === "000000" ? WRONG : user())],
''')

# A code is looked up in a moment, not at once.
old = '''          res.writeHead(out === null ? 204 : (out.$status ?? 200), { ...cors, "content-type": "application/json" });
          return res.end(out === null ? "" : JSON.stringify(out));
'''
assert s.count(old) == 1
s = s.replace(old, '''          const answerNow = () => {
            res.writeHead(out === null ? 204 : (out.$status ?? 200), { ...cors, "content-type": "application/json" });
            res.end(out === null ? "" : JSON.stringify(out));
          };
          return void setTimeout(answerNow, /^\\/api\\/auth\\/(phone|login|verify)/.test(url.pathname) ? 700 : 0);
''')
open(p, "w", encoding="utf8").write(s)
