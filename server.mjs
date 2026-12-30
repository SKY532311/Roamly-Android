import { DatabaseSync } from "node:sqlite";
import { randomBytes, scrypt, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { createServer } from "node:http";
const env = process.env,
  db = new DatabaseSync(env.DB_PATH || "roamly.db");
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,login TEXT UNIQUE,salt TEXT,hash BLOB,profile TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY,sender INTEGER,target INTEGER,msg TEXT);
CREATE TABLE IF NOT EXISTS stars(uid INTEGER,target INTEGER,PRIMARY KEY(uid,target));
CREATE TABLE IF NOT EXISTS reviews(sender INTEGER,target INTEGER,score INTEGER,text TEXT,PRIMARY KEY(sender,target));
CREATE TABLE IF NOT EXISTS bookings(id INTEGER PRIMARY KEY,sender INTEGER,target INTEGER,data TEXT,start TEXT,finish TEXT,status TEXT,amount INTEGER,link TEXT,url TEXT);
CREATE INDEX IF NOT EXISTS slots ON bookings(target,status,start,finish);`);
const sql = (q) => db.prepare(q),
  secret = () => randomBytes(32).toString("hex"),
  digest = (t) => createHash("sha256").update(t).digest("hex");
function check(ok, message = "Invalid request") {
  if (!ok) throw new Error(message);
}
const configured = !!(env.RZP_ID && env.RZP_SECRET);
async function razor(path, body) {
  check(configured, "Payments are not configured");
  const r = await fetch("https://api.razorpay.com/v1/payment_links" + path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization:
        "Basic " +
        Buffer.from(env.RZP_ID + ":" + env.RZP_SECRET).toString("base64"),
      "Content-Type": "application/json",
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  check(
    r.ok,
    "Razorpay unavailable. Check merchant dashboard before retrying.",
  );
  return r.json();
}
const attempts = new Map();
setInterval(() => {
  attempts.clear();
  sql("DELETE FROM sessions WHERE expires<?").run(Date.now());
}, 60000).unref();
async function handle({ action, d = {}, to, key, status }, token, ip) {
  const str = (k, max = 160) => {
    check(typeof d[k] === "string" && d[k].trim() && d[k].length <= max);
    return d[k].trim();
  };
  if (["register", "login"].includes(action)) {
    let login = str("login", 40).toLowerCase();
    check(
      /^[a-z0-9_.-]{3,40}$/.test(login),
      "Use 3–40 letters, digits or . _ -",
    );
    check(
      typeof d.password === "string" &&
        d.password.length >= 10 &&
        d.password.length <= 128,
      "Use 10–128 characters",
    );
    for (let k of [login, "ip:" + ip]) {
      attempts.set(k, (attempts.get(k) || 0) + 1);
      check(attempts.get(k) <= 20, "Try again in one minute");
    }
    let u = sql("SELECT * FROM users WHERE login=?").get(login),
      salt = u?.salt || secret(),
      hash = await promisify(scrypt)(d.password, salt, 64);
    if (action === "register") {
      check(!u, "Username unavailable");
      const profile = [
        str("name", 60),
        str("city", 60),
        "Traveller",
        "lake",
        null,
        1,
        null,
        null,
        0,
      ];
      let result = sql(
        "INSERT OR IGNORE INTO users(login,salt,hash,profile) VALUES(?,?,?,?)",
      ).run(login, salt, hash, JSON.stringify(profile));
      check(result.changes, "Username unavailable");
      u = { id: result.lastInsertRowid };
    } else
      check(
        u && timingSafeEqual(hash, u.hash),
        "Incorrect username or password",
      );
    let t = secret();
    sql("INSERT INTO sessions VALUES(?,?,?)").run(
      digest(t),
      u.id,
      Date.now() + 604800000,
    );
    return { token: t };
  }
  let id = sql("SELECT uid FROM sessions WHERE token=? AND expires>?").get(
    digest(token),
    Date.now(),
  )?.uid;
  check(id, "Sign in again");
  if (action === "logout") {
    sql("DELETE FROM sessions WHERE token=?").run(digest(token));
    return {};
  }
  let people = sql("SELECT profile FROM users ORDER BY id")
    .all()
    .map((r) => JSON.parse(r.profile));
  id--;
  let m = people[id],
    p = people[to];
  if (["Chat", "Review", "star", "request"].includes(action))
    check(Number.isInteger(to) && to >= 0 && p && to !== id);
  switch (action) {
    case "state":
      break;
    case "Edit":
      m.splice(0, 3, str("name", 60), str("city", 60), str("bio"));
      break;
    case "Hosting":
      check(
        ["Host", "Restaurant", "Café"].includes(d.type) &&
          ["room", "home", "cabin", "house", "urban", "cafe"].includes(d.cover),
      );
      check(Number.isInteger(+d.cap) && +d.cap > 0 && +d.cap <= 20);
      check(Number.isInteger(+d.price) && +d.price >= 0 && +d.price <= 100000);
      check(
        !+d.price || configured,
        "Merchant setup required for paid listings",
      );
      m.splice(
        1,
        8,
        str("city", 60),
        str("bio"),
        d.cover,
        d.type,
        +d.cap,
        null,
        d.cover,
        +d.price,
      );
      break;
    case "Chat":
      sql("INSERT INTO messages(sender,target,msg) VALUES(?,?,?)").run(
        id,
        to,
        str("msg"),
      );
      break;
    case "star":
      if (
        !sql("DELETE FROM stars WHERE uid=? AND target=?").run(id, to).changes
      )
        sql("INSERT INTO stars VALUES(?,?)").run(id, to);
      break;
    case "Review":
      check(Number.isInteger(+d.score) && +d.score >= 1 && +d.score <= 5);
      sql("INSERT OR REPLACE INTO reviews VALUES(?,?,?,?)").run(
        id,
        to,
        +d.score,
        str("text"),
      );
      break;
    case "request": {
      check(
        p[4] &&
          Number.isInteger(+d.guests) &&
          +d.guests >= 1 &&
          +d.guests <= p[5],
      );
      const date = (k) => {
        let v = str(k);
        check(
          /^\d{4}-\d\d-\d\d$/.test(v) &&
            !isNaN(Date.parse(v)) &&
            new Date(v).toISOString().startsWith(v),
        );
        return v;
      };
      let start = date("date"),
        finish,
        data = { date: start, guests: +d.guests, note: str("note") };
      check(
        start >= new Date(Date.now() + 19800000).toISOString().slice(0, 10),
        "Choose a future date",
      );
      if (p[4] === "Host") {
        finish = data.end = date("end");
        check(finish > start);
      } else {
        let time = str("time");
        check(/^([01]\d|2[0-3]):[0-5]\d$/.test(time));
        start += "T" + time;
        check(Date.parse(start + "+05:30") > Date.now());
        finish = start + ":59";
        Object.assign(data, { time, handle: str("handle"), plan: str("plan") });
      }
      check(d.price === p[8], "Price changed. Review the listing again.");
      sql(
        "INSERT INTO bookings(sender,target,data,start,finish,status,amount) VALUES(?,?,?,?,?,'Pending',?)",
      ).run(id, to, JSON.stringify(data), start, finish, p[8] * 100);
      break;
    }
    case "decide": {
      const b = sql("SELECT * FROM bookings WHERE id=?").get(key);
      check(
        b?.status === "Pending" &&
          (status === "Cancelled"
            ? b.sender === id
            : b.target === id && ["Accepted", "Declined"].includes(status)),
      );
      if (status === "Accepted") {
        check(
          !sql(
            "SELECT id FROM bookings WHERE target=? AND status IN ('Accepted','Paid','Awaiting payment') AND start<? AND finish>?",
          ).get(id, b.finish, b.start),
          "Already booked for those dates",
        );
        if (b.amount) status = "Awaiting payment";
      }
      sql("UPDATE bookings SET status=? WHERE id=?").run(status, key);
      break;
    }
    case "pay":
    case "verify": {
      const b = sql("SELECT * FROM bookings WHERE id=?").get(key);
      check(b?.sender === id && b.status === "Awaiting payment");
      const ref = "roamly-" + key;
      if (!b.link) {
        check(action === "pay");
        const response = await razor("", {
          amount: b.amount,
          currency: "INR",
          reference_id: ref,
          description: "Roamly booking " + key,
          accept_partial: false,
        });
        check(response.id && response.short_url);
        sql("UPDATE bookings SET link=?,url=? WHERE id=?").run(
          response.id,
          response.short_url,
          key,
        );
        return { url: response.short_url };
      }
      const info = await razor("/" + encodeURIComponent(b.link));
      check(
        info.id === b.link &&
          info.reference_id === ref &&
          info.currency === "INR" &&
          info.amount === b.amount,
      );
      if (info.status === "paid" && info.amount_paid === b.amount)
        sql("UPDATE bookings SET status='Paid' WHERE id=?").run(key);
      else if (action === "pay") return { url: b.url };
      else check(false, "Payment has not cleared yet");
      break;
    }
    default:
      check(false);
  }
  if (["Hosting", "Edit"].includes(action))
    sql("UPDATE users SET profile=? WHERE id=?").run(JSON.stringify(m), id + 1);
  return {
    id,
    people,
    stars: Object.fromEntries(
      sql("SELECT target FROM stars WHERE uid=?")
        .all(id)
        .map((r) => [id + "-" + r.target, true]),
    ),
    messages: sql(
      "SELECT * FROM messages WHERE sender=? OR target=? ORDER BY id",
    )
      .all(id, id)
      .map((r) => [r.sender, r.target, r.msg]),
    reviews: sql(
      'SELECT sender AS "from",target AS "to",score,text FROM reviews',
    ).all(),
    requests: sql(
      'SELECT id AS key,sender AS "from",target AS "to",data,status,amount FROM bookings WHERE sender=? OR target=? ORDER BY id',
    )
      .all(id, id)
      .map((r) => ({ ...r, data: JSON.parse(r.data) })),
  };
}
createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "authorization,content-type");
  res.setHeader("Access-Control-Allow-Methods", "POST,OPTIONS");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json");
  if (req.method === "OPTIONS") return res.end();
  if (req.url === "/health") return res.end('{"ok":true}');
  try {
    check(req.method === "POST" && req.url === "/api");
    let raw = "";
    for await (const part of req) {
      raw += part;
      check(raw.length < 8192);
    }
    res.end(
      JSON.stringify(
        await handle(
          JSON.parse(raw),
          req.headers.authorization || "",
          req.socket.remoteAddress,
        ),
      ),
    );
  } catch (e) {
    res.statusCode = 400;
    res.end(
      JSON.stringify({
        error:
          e.constructor === Error && !e.code ? e.message : "Request failed",
      }),
    );
  }
}).listen(Number(env.PORT || 8080));
