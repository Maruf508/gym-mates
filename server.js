import { service } from "./geoapify.js";
import { fitness } from "./fitness.js";
import { quoteService } from "./quotes.js";
import express from "express";
import helmet from "helmet";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import sharp from "sharp";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  createHash,
  scrypt,
  timingSafeEqual,
  randomUUID,
} from "node:crypto";
import { promisify } from "node:util";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import "./docs/community.js";
const { seed, change, check } = globalThis.Community;
const root = fileURLToPath(new URL("./docs/", import.meta.url));
const digest = (t) => createHash("sha256").update(t).digest("hex");
const derive = (password, salt) =>
  promisify(scrypt)(password, salt, 64, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 192 * 1024 * 1024,
  });
const week = 604800000;
const uploads = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: 5242880, fields: 8, fieldSize: 4096 },
}).single("image");
export async function sanitise(file) {
  const img = sharp(file.buffer, {
    limitInputPixels: 16000000,
    failOn: "warning",
  });
  try {
    const info = await img.metadata();
    check(
      ["jpeg", "png", "webp"].includes(info.format) &&
        file.mimetype === "image/" + info.format &&
        !(info.pages > 1),
    );
    return await img
      .rotate()
      .resize({
        width: 1600,
        height: 1600,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 84 })
      .toBuffer();
  } catch {
    check(
      false,
      "Choose a valid, still JPEG, PNG or WebP up to 16 megapixels.",
    );
  }
}
export function createApp(file = "data/gym.sqlite", examples = true) {
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS accounts(handle TEXT PRIMARY KEY,salt TEXT,hash BLOB);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,handle TEXT,expires INTEGER);
 CREATE TABLE IF NOT EXISTS community(id INTEGER PRIMARY KEY,body TEXT);
 CREATE TABLE IF NOT EXISTS images(id TEXT PRIMARY KEY,photo BLOB);`);
  db.prepare("INSERT OR IGNORE INTO community VALUES (1,?)").run(
    JSON.stringify(examples ? seed() : { members: [], posts: [] }),
  );
  const read = () =>
    JSON.parse(db.prepare("SELECT body FROM community WHERE id=1").get().body);
  // Single-process portfolio app. Keep state and photo changes in the same transaction.
  function write(fn) {
    db.exec("BEGIN IMMEDIATE");
    try {
      const state = read();
      fn(state);
      db.prepare("UPDATE community SET body=? WHERE id=1").run(
        JSON.stringify(state),
      );
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  const app = express();
  app.locals.db = db;
  app.use(
    helmet({
      referrerPolicy: { policy: "strict-origin-when-cross-origin" },
      contentSecurityPolicy: {
        directives: {
          "upgrade-insecure-requests": null,
          "connect-src": ["'self'", "https://api.openai.com"],
          "img-src": [
            "'self'",
            "data:",
            "blob:",
            "https://tile.openstreetmap.org",
          ],
        },
      },
    }),
  );
  const html = readFileSync(root + "index.html", "utf8").replace(
    'data-mode="demo"',
    'data-mode="server"',
  );
  app.get(["/", "/index.html"], (req, res) => res.type("html").send(html));
  app.use(express.static(root, { index: false }));
  const cookie = {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  };
  app.use("/api/fit/save", express.json({ limit: "3mb" }));
  app.use(
    "/api",
    (req, res, next) => {
      res.set("Cache-Control", "no-store");
      if (req.method !== "GET" && req.get("X-Gym") !== "1")
        return res.sendStatus(403);
      req.key = digest(
        req.headers.cookie?.match(/(?:^|; *)gym=([a-f0-9]{64})(?:;|$)/)?.[1] ||
          "",
      );
      req.actor = db
        .prepare("SELECT handle FROM sessions WHERE token=? AND expires>?")
        .get(req.key, Date.now())?.handle;
      next();
    },
    express.json({ limit: "10kb" }),
  );
  const mapService = service(process.env, db);
  app.post(
    "/api/gyms/search",
    rateLimit({ limit: 18, windowMs: 60000 }),
    async (req, res) => {
      try {
        res
          .set("Cache-Control", "no-store")
          .json(await mapService(req.body || {}));
      } catch (e) {
        res
          .status(e.public ? e.status : 503)
          .json({
            error: e.public ? e.message : "Gym search unavailable. Try again.",
          });
      }
    },
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS gym_queue (id INTEGER PRIMARY KEY,handle TEXT,venue TEXT,kind TEXT,notes TEXT,status TEXT DEFAULT 'Pending')",
  );
  app.post(
    "/api/gyms/queue",
    rateLimit({ limit: 10, windowMs: 60000 }),
    (req, res) => {
      const a = req.actor,
        b = req.body || {};
      if (!a) return res.sendStatus(401);
      const admin = process.env.ADMIN_HANDLE === a;
      if (b.kind) {
        check(
          ["Claim", "Report", "Correction", "Review report"].includes(b.kind) &&
            typeof b.notes === "string" &&
            b.notes.length > 2 &&
            b.notes.length <= 500 &&
            typeof b.venue === "string" &&
            b.venue.length <= 304,
        );
        db.prepare(
          "INSERT INTO gym_queue (handle,venue,kind,notes) VALUES(?,?,?,?)",
        ).run(a, b.venue, b.kind, b.notes);
      }
      if (admin && b.decision) {
        check(["Approve", "Reject"].includes(b.decision));
        const item = db.prepare("SELECT * FROM gym_queue WHERE id=?").get(b.id);
        check(item);
        if (b.decision === "Approve")
          write((s) => {
            const g = s.gyms.find((x) => x.id === item.venue);
            check(g);
            if (item.kind === "Claim") g.owner = item.handle;
            if (item.kind === "Review report")
              g.reviews = g.reviews.filter(
                (r) => r.author !== item.notes.split(" ")[0],
              );
          });
        db.prepare("UPDATE gym_queue SET status=? WHERE id=?").run(
          b.decision,
          b.id,
        );
      }
      res.json({
        admin,
        items: admin
          ? db
              .prepare("SELECT * FROM gym_queue ORDER BY id DESC LIMIT 100")
              .all()
          : db.prepare("SELECT * FROM gym_queue WHERE handle=?").all(a),
      });
    },
  );
  fitness(app, db);
  const quotes = quoteService(process.env.API_NINJAS_KEY);
  app.get(
    "/api/quotes/:kind",
    rateLimit({ windowMs: 60000, limit: 30 }),
    async (req, res) => res.json({ quote: await quotes(req.params.kind) }),
  );
  app.get("/api/state", (req, res) => {
    const state = read();
    res.json(globalThis.Community.privateView(state, req.actor));
  });
  let busy = 0;
  app.post(
    "/api/auth",
    rateLimit({ windowMs: 600000, limit: 15 }),
    async (req, res) => {
      const { handle, password, action } = req.body || {};
      check(
        typeof handle === "string" && /^[a-z0-9_]{3,24}$/.test(handle),
        "Use 3–24 lowercase letters, numbers or underscores.",
      );
      check(
        typeof password === "string" &&
          password.length >= 12 &&
          password.length <= 128,
        "Use 12–128 characters for your password.",
      );
      check(["login", "register"].includes(action));
      if (busy >= 2)
        return res.status(503).json({ error: "Please retry in a moment." });
      const row = db
        .prepare("SELECT * FROM accounts WHERE handle=?")
        .get(handle);
      const salt =
        action === "login" && row ? row.salt : randomBytes(16).toString("hex");
      let hash;
      busy++;
      try {
        hash = await derive(password, salt);
      } finally {
        busy--;
      }
      if (action === "register") {
        check(handle !== process.env.ADMIN_HANDLE, "Reserved username.");
        write((s) => {
          check(
            !s.members.some((m) => m.id === handle),
            "That username is taken.",
          );
          db.prepare("INSERT INTO accounts VALUES(?,?,?)").run(
            handle,
            salt,
            hash,
          );
          s.members.push({
            id: handle,
            name: handle,
            bio: "",
            following: [],
            saved: [],
          });
        });
      } else if (!row || !timingSafeEqual(hash, row.hash))
        return res
          .status(401)
          .json({ error: "Incorrect username or password." });
      const token = randomBytes(32).toString("hex");
      db.prepare("DELETE FROM sessions WHERE token=? OR expires<=?").run(
        req.key,
        Date.now(),
      );
      db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
        digest(token),
        handle,
        Date.now() + week,
      );
      res.cookie("gym", token, { ...cookie, maxAge: week }).json({ ok: true });
    },
  );
  app.post("/api/logout", (req, res) => {
    db.prepare("DELETE FROM sessions WHERE token=?").run(req.key);
    res.clearCookie("gym", cookie).json({ ok: true });
  });
  app.get("/api/photos/:id", (req, res) => {
    const row = db
      .prepare("SELECT photo FROM images WHERE id=?")
      .get(req.params.id);
    if (!row) return res.sendStatus(404);
    res.type("image/webp").send(Buffer.from(row.photo));
  });
  app.post(
    "/api/change",
    (req, res, next) => (req.actor ? next() : res.sendStatus(401)),
    rateLimit({ windowMs: 60000, limit: 60 }),
    uploads,
    async (req, res) => {
      const id = randomUUID();
      check(!req.file || req.body.action === "post");
      const photo = req.file ? await sanitise(req.file) : null;
      write((s) => {
        change(
          s,
          req.actor,
          req.body || {},
          id,
          photo ? "/api/photos/" + id : "",
        );
        if (photo) db.prepare("INSERT INTO images VALUES(?,?)").run(id, photo);
        if (req.body.action === "delete")
          db.prepare("DELETE FROM images WHERE id=?").run(req.body.target);
      });
      res.json({ ok: true });
    },
  );
  app.use((e, req, res, next) => {
    if (e instanceof multer.MulterError)
      return res.status(400).json({ error: "Choose one image up to 5 MB." });
    const code = e.status === 400 || e.status === 413 ? e.status : 500;
    res.status(code).json({
      error:
        code === 400 && !e.type
          ? e.message
          : "Request failed. Check your input and try again.",
    });
  });
  return app;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  mkdirSync("data", { recursive: true });
  const port = Number(process.env.PORT || 8080);
  createApp("data/gym.sqlite", process.env.SEED !== "0").listen(
    port,
    process.env.HOST || "127.0.0.1",
    () => console.log("Gym Mates listening on port " + port),
  );
}
