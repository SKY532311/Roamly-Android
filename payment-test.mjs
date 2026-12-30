import assert from "node:assert/strict";
Object.assign(process.env, {
  DB_PATH: ":memory:",
  ADMIN_LOGIN: "third",
  ADMIN_USER_ID: "3",
  PORT: "8191",
  RZP_ID: "mock",
  RZP_SECRET: "mock",
});
const request = fetch;
let amount = 10,
  sub,
  paid = 10;
globalThis.fetch = async (url, opts) => {
  assert(url.startsWith("https://api.razorpay.com/v1/payment_links"));
  if (opts.body && JSON.parse(opts.body).reference_id.startsWith("sub-")) {
    sub = {
      ...JSON.parse(opts.body),
      id: "plink_sub",
      short_url: "https://rzp.io/test",
    };
    return Response.json(sub);
  }
  if (url.endsWith("/plink_sub"))
    return Response.json({ ...sub, status: "paid", amount_paid: paid });
  if (opts.body) assert.equal(JSON.parse(opts.body).amount, 30000);
  return Response.json({
    id: "plink_mock",
    short_url: "https://rzp.io/mock",
    amount,
    amount_paid: amount,
    status: "paid",
    currency: "INR",
    reference_id: "roamly-1",
  });
};
await import("./server.mjs");
async function call(token, action, props = {}, fail = false) {
  const res = await request("http://127.0.0.1:8191/api", {
    method: "POST",
    headers: { Authorization: token },
    body: JSON.stringify({ action, ...props }),
  });
  const r = await res.json();
  assert.equal(res.ok, !fail, JSON.stringify(r));
  return r;
}
const user = async (name) =>
  (
    await call("", "register", {
      d: { login: name, password: "strong-test-only", name, city: "Delhi" },
    })
  ).token;
const a = await user("Host"),
  b = await user("Guest"),
  c = await user("Third");
const pin = {
  lat: "28.61",
  lng: "77.21",
  address: "Delhi Central",
  publish: "yes",
};
const offer = {
  d: {
    ...pin,
    city: "Delhi",
    type: "Host",
    cap: 2,
    price: 300,
    bio: "Room",
    cover: "home",
  },
};
const property = { d: { kind: "Property" } },
  restaurant = { d: { kind: "Restaurant" } };
await call(a, "Hosting", offer, true);
await call(a, "subscribe", property, true);
await call(a, "apply");
assert.equal((await call(c, "state")).pending.length, 1);
await call(b, "reviewProfile", { to: 0, status: "Approved" }, true);
await call(c, "reviewProfile", { to: 0, status: "Approved" });
await call(a, "Hosting", offer, true);
await call(a, "subscribe", property);
assert.equal(sub.amount, 9900);
await call(a, "checkPlan", property, true);
paid = 9900;
const now = Date.now();
const info = await call(a, "checkPlan", property);
assert(Math.abs(info.plans.Property - now - 2592000000) < 5000);
await call(a, "checkPlan", property, true);
await call(a, "Hosting", { d: { ...offer.d, type: "Restaurant" } }, true);
await call(a, "subscribe", restaurant, true);
await call(a, "Hosting", { d: { ...offer.d, publish: "no" } }, true);
await call(a, "Hosting", offer);
const credentials = {
  login: "owner",
  password: "strong-test-only",
  name: "Owner",
  city: "Delhi",
  owner: true,
};
const o = (await call("", "register", { d: credentials })).token;
await call("", "login", { d: { ...credentials, owner: false } }, true);
await call("", "login", { d: credentials });
for (const action of [
  "Chat",
  "request",
  "Hosting",
  "Review",
  "apply",
  "reviewProfile",
  "publishRestaurant",
])
  await call(o, action, { to: 0, d: offer.d }, true);
const entry = {
  ...pin,
  restaurant: "Lotus",
  cuisine: "Indian",
  sponsorship: "Dinner",
  deliverables: "Reel",
  exclusions: "Drinks",
  followers: "500",
  cap: "2",
  cover: "dine",
  city: "Delhi",
  area: "Central",
  bio: "Family restaurant",
};
await call(o, "submitRestaurant", { d: { ...entry, lat: "100" } }, true);
await call(o, "submitRestaurant", { d: entry });
await call(o, "subscribe", restaurant, true);
assert.equal((await call(b, "state")).people[3][13], undefined);
await call(c, "reviewProfile", { to: 3, status: "Approved" });
await call(o, "subscribe", property, true);
await call(o, "publishRestaurant", {}, true);
await call(o, "subscribe", restaurant);
assert.equal(sub.amount, 29900);
paid = 29900;
await call(o, "checkPlan", restaurant);
await call(o, "publishRestaurant");
const publicEntry = (await call(b, "state")).people[3];
assert.equal(publicEntry[0], "Lotus");
assert.equal(publicEntry[12].lat, 28.61);
assert.equal(Object.keys((await call(o, "state")).people).length, 1);
const collab = {
  to: 3,
  d: {
    date: "2039-03-01",
    time: "13:00",
    guests: 1,
    note: "hello",
    price: 0,
    handle: "@abc",
    followers: 499,
    plan: "reel",
  },
};
await call(b, "request", collab, true);
const booking = {
  to: 0,
  d: {
    date: "2039-01-01",
    end: "2039-01-04",
    guests: 1,
    note: "Hello",
    price: 300,
  },
};
await call(b, "request", booking);
await call(b, "Chat", { to: 0, d: { msg: "private" } });
let third = await call(c, "state");
assert.equal(third.messages.length + third.requests.length, 0);
const accept = { key: 1, status: "Accepted" };
await call(c, "decide", accept, true);
await call(a, "decide", accept);
await call(c, "request", booking);
await call(a, "decide", { ...accept, key: 2 }, true);
await call(c, "pay", { key: 1 }, true);
await call(b, "pay", { key: 1 });
await call(b, "verify", { key: 1 }, true);
assert.equal((await call(b, "state")).requests[0].status, "Awaiting payment");
amount = 30000;
assert.equal((await call(b, "verify", { key: 1 })).requests[0].status, "Paid");
collab.d.followers = 500;
await call(b, "request", collab);
const inbox = (await call(c, "state")).collaborations;
assert.equal(inbox.length, 1);
await call(c, "decide", { key: inbox[0].key, status: "Accepted" });
await call(o, "submitRestaurant", { d: entry });
assert.equal((await call(b, "state")).people[3][4], null);
await call(a, "unpublish");
assert.equal((await call(b, "state")).people[0][12], null);
await call(a, "Hosting", offer);
const clock = Date.now;
Date.now = () => clock() + 31 * 86400000;
const login = async (name) =>
  (
    await call("", "login", {
      d: { login: name, password: "strong-test-only" },
    })
  ).token;
const again = await login("Guest");
assert.equal((await call(again, "state")).people[0][4], null);
await call(again, "request", booking, true);
await call(await login("Host"), "Hosting", offer, true);
console.log(
  "PASS approvals, pricing, expiry,  isolated messages, permissions, conflicts and simulated payment verification",
);
process.exit(0);
