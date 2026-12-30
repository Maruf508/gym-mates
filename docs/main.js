const $ = (id) => document.getElementById(id);
const demo = document.documentElement.dataset.mode === "demo";
const { seed, change, categories } = Community;
const key = "gym-mates-portfolio-v3:" + location.pathname;
let state,
  page = "Feed",
  profile = "",
  q = "",
  category = "",
  oldest = false,
  openReplies = new Set(),
  timer;
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icons = {
  Feed: "M3 11l9-8 9 8v10h-6v-7H9v7H3z",
  Following:
    "M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2 M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M16 4q6 3 0 7 M18 14q4 1 4 7",
  Explore: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-2 6-6 2 2-6z",
  Saved: "M5 3h14v18l-7-5-7 5z",
  Profile: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21a8 7 0 0 1 16 0",
  like: "M12 21 3 12C-2 5 7 0 12 6 17 0 26 5 21 12Z",
  comment: "M21 11a9 9 0 0 1-12 9l-6 1 1-6a9 9 0 1 1 17-4Z",
  add: "M12 4v16M4 12h16",
  image: "M3 3h18v18H3zM3 17l5-5 4 4 3-3 6 6M16 8a1 1 0 1 1-2 0 1 1 0 1 1 2 0",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
  close: "M6 6l12 12M6 18 18 6",
  Gyms: "M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  Friends: "M3 3h18v14H9l-6 5zM7 8h10M7 12h6",
  Playlists:
    "M10 17V5l11-2v12M10 17a4 3 0 1 1-8 0 4 3 0 1 1 8 0M21 15a4 3 0 1 1-8 0 4 3 0 1 1 8 0",
  theme: "M21 14a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z",
  Train: "M3 8v8M6 6v12M18 6v12M21 8v8M6 12h12M1 12h2M21 12h2",
  More: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  refresh: "M3 11a9 9 0 1 1 2 7M3 4v7h7",
};
const icon = (k) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[k]}"/></svg>`;
$("searchBox").insertAdjacentHTML("afterbegin", icon("search"));
const member = (id) => state.members.find((m) => m.id === id);
const me = () => member(state.actor);
function toast(t) {
  $("toast").textContent = t;
  $("toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").hidden = true), 3500);
}
async function request(path, body) {
  const form = body instanceof FormData;
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: {
            "X-Gym": "1",
            ...(!form && { "Content-Type": "application/json" }),
          },
          body: form ? body : JSON.stringify(body),
        }
      : {},
  );
  const result = await r.json().catch(() => ({}));
  if (!r.ok)
    throw Error(
      result.error ||
        (r.status === 429
          ? "Too many requests. Try later."
          : "Request failed. Refresh and sign in again."),
    );
  return result;
}
function fresh() {
  const s = seed();
  s.actor = "alex";
  s.members.push({
    id: "alex",
    name: "Alex Morgan",
    bio: "Training for my first 10K",
    following: ["jaycole", "ninalee"],
    saved: [],
  });
  s.friends.push({ from: "alex", to: "ninalee" });
  s.invites.push({ from: "samreed", to: "alex" });
  s.messages.push({
    from: "ninalee",
    to: "alex",
    time: Date.now() - 1500000,
    text: "Canal loop at eight on Saturday? I’ll bring the coffee.",
  });
  return s;
}
async function load() {
  if (!demo) {
    state = await request("state");
    return;
  }
  try {
    state = JSON.parse(localStorage.getItem(key)) || fresh();
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    state = fresh();
    toast("Storage unavailable. Changes may only last this session.");
  }
}
async function mutate(data, file) {
  if (demo) {
    const copy = structuredClone(state);
    change(
      copy,
      state.actor,
      data,
      crypto.randomUUID(),
      file ? await thumbnail(file) : "",
    );
    try {
      localStorage.setItem(key, JSON.stringify(copy));
    } catch {
      throw Error(
        "Browser storage full or unavailable. Remove a photo or enable storage.",
      );
    }
    state = copy;
  } else {
    const body = new FormData();
    for (const [k, v] of Object.entries(data)) body.append(k, v);
    if (file) body.append("image", file);
    await request("change", body);
    await load();
  }
}
function validate(file) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 5242880
  )
    throw Error("Choose a JPEG, PNG or WebP up to 5 MB.");
}
async function thumbnail(file) {
  const bmp = await createImageBitmap(file);
  if (bmp.width * bmp.height > 16000000) {
    bmp.close();
    throw Error("Choose a smaller photo.");
  }
  const canvas = document.createElement("canvas"),
    scale = Math.min(1, 960 / Math.max(bmp.width, bmp.height));
  canvas.width = bmp.width * scale;
  canvas.height = bmp.height * scale;
  canvas.getContext("2d").drawImage(bmp, 0, 0);
  bmp.close();
  return canvas.toDataURL("image/webp", 0.78);
}
function avatar(m) {
  const initials = m.name
    .split(/\s+/)
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
  return `<span class="avatar tone${state.members.indexOf(m) % 5}">${esc(initials.toUpperCase())}</span>`;
}
function age(t) {
  const min = Math.floor((Date.now() - t) / 60000);
  return min < 1
    ? "Just now"
    : min < 60
      ? min + " min ago"
      : min < 1440
        ? Math.floor(min / 60) + " hr ago"
        : new Date(t).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
          });
}
function person(m, sub) {
  return `<button class="person" data-user="${m.id}">${avatar(m)}<span><b>${esc(m.name)}</b><small>${esc(sub || "@" + m.id)}</small></span></button>`;
}
const follow = (m) =>
  m === me()
    ? ""
    : `<button class="follow" data-act="follow" data-id="${m.id}">${me()?.following.includes(m.id) ? "Following" : "+ Follow"}</button>`;
const row = (m) => `<div class="row">${person(m)}${follow(m)}</div>`;
function card(p) {
  const m = member(p.author),
    mine = m === me(),
    liked = p.likes.includes(state.actor),
    saved = me()?.saved.includes(p.id);
  const action = (a, label, html, on = false) =>
    `<button aria-label="${label}" data-act="${a}" data-id="${p.id}" class="${on ? "on" : ""}">${html}</button>`;
  return `<article class="box" id="p-${p.id}">
 <div class="row">${person(m, "@" + m.id + " · " + age(p.time))}<span class="pill">${esc(p.category)}</span>
 ${mine ? action("edit", "Edit post", "Edit") + action("delete", "Delete post", "Delete") : ""}</div>
 <p class="body">${esc(p.text)}</p>
 ${p.tags ? `<div class="tags">${esc(p.tags)}</div>` : ""}
 ${p.image ? `<img class="photo" src="${esc(p.image)}" alt="${esc(p.category)} workout shared by ${esc(m.name)}">` : ""}
 <div class="actions">${action("like", liked ? "Unlike" : "Like", icon("like") + p.likes.length, liked)}${action("replies", "Comments", icon("comment") + p.comments.length)}${action("save", saved ? "Unsave" : "Save", icon("Saved"), saved)}</div>
 ${
   openReplies.has(p.id)
     ? `<section class="comments">${p.comments.map((c) => `<p><b>${esc(member(c.author).name)}</b> ${esc(c.text)} ${c.author === state.actor ? `<button data-act="removeComment" data-id="${p.id}" data-comment="${c.id}">Remove</button>` : ""}</p>`).join("")}
 <form data-kind="comment" data-id="${p.id}" class="row"><input aria-label="Comment" name="text" required maxlength="300" placeholder="Add a comment…"><button>Send</button></form></section>`
     : ""
 }</article>`;
}
const quotes = [
  "Build a week you can repeat.",
  "A quiet walk still moves you forward.",
  "You can start again on a Wednesday.",
  "Give the easy days as much care as the hard ones.",
  "The first five minutes belong to you.",
  "Finish with enough energy to come back tomorrow.",
  "A shorter session is still a session.",
  "Find a pace that leaves room for conversation.",
  "Put the shoes by the door tonight.",
  "Let the first set be practice.",
  "Keep one small promise to yourself today.",
  "Invite a friend. Share the miles.",
  "Measure progress in weeks, not minutes.",
  "Celebrate the days nobody saw.",
  "Some finish lines are just the front door.",
  "Your own pace is a good place to begin.",
  "Write down the little wins.",
  "A good day to take the scenic route.",
  "Rest belongs in the plan.",
  "Try one thing that felt difficult last month.",
  "The next rep starts with showing up.",
  "Some days the win is getting out the door.",
  "Make room for rest in the plan.",
  "A short run still counts.",
];
let quote = Math.floor(Date.now() / 86400000) % quotes.length;
function render() {
  const user = me();
  $("account").innerHTML =
    `<button data-act="theme" aria-label="Toggle dark theme">${icon("theme")}</button>` +
    (demo ? '<span class="demo">Demo</span>' : "") +
    (user
      ? `<button data-user="${user.id}" aria-label="My profile">${avatar(user)}</button>`
      : '<button class="primary" data-act="login">Sign in</button>');
  const tab = (k) =>
    `<button class="${page === k ? "active" : ""}" data-page="${k}">${icon(k)}${k === "Feed" ? "Home" : k}</button>`;
  $("nav").innerHTML =
    tab("Feed") +
    tab("Train") +
    `<button aria-label="New post" class="primary" data-act="post">${icon("add")}<span>New post</span></button>` +
    tab("Friends") +
    tab("More");
  $("note").innerHTML =
    `<div class="quick">${tab("Gyms")}${tab("Saved")}</div><div class="signoff">Made with ♥ in Bangladesh<br><a target="_blank" rel="noopener" href="https://github.com/Maruf508">Maruf508 ↗</a></div>`;
  const suggested = state.members
    .filter((m) => m !== user && !user?.following.includes(m.id))
    .slice(0, 3);
  $("rail").innerHTML =
    `<div class="box quote"><div class="row"><b>DAILY MOTIVATION</b><button data-act="quote" aria-label="Next quote">${icon("refresh")}</button></div><strong id="words">${quoteHtml()}</strong>${keyControl()}</div>
 ${suggested.length ? `<div class="box"><h2>People to follow</h2>${suggested.map(row).join("")}</div>` : ""}
 <div class="box"><h2>Workout tags</h2><div class="chips">${[
   ...new Set(state.posts.flatMap((p) => p.tags.match(/#[\w]+/g) || [])),
 ]
   .slice(0, 6)
   .map((t) => `<button data-tag="${t}">${t}</button>`)
   .join("")}</div></div>`;
  if (page === "More") {
    $("main").innerHTML = section(
      "More",
      `<div class="box menu"><h2>Community</h2>${["Explore", "Gyms", "Playlists", "Following", "Saved"].map(tab).join("")}</div><div class="box menu"><h2>Account</h2>${tab("Profile")}${demo ? '<div class="demo-note"><span><b>Demo</b> · Local only</span><button data-act="reset">Reset</button></div>' : user ? act("logout", "", "Sign out") : act("register", "", "Create account")}</div>`,
    );
    return;
  }
  if (page === "Train") {
    Training.open();
    return;
  }
  if (["Gyms", "Friends", "Playlists"].includes(page)) {
    $("main").innerHTML =
      page === "Gyms"
        ? Directory.html()
        : page === "Friends"
          ? friendsPage()
          : playlistsPage();
    if (page === "Gyms") Directory.mount();
    bottom();
    return;
  }
  const owner = member(profile);
  const matches = (s) => s.toLowerCase().includes(q.toLowerCase());
  let posts = state.posts.filter(
    (p) =>
      (!category || category === p.category) &&
      matches(
        [p.text, p.tags, p.category, p.author, member(p.author).name].join(" "),
      ),
  );
  if (page === "Following")
    posts = posts.filter((p) => user.following.includes(p.author));
  if (page === "Saved") posts = posts.filter((p) => user.saved.includes(p.id));
  if (page === "Profile") posts = posts.filter((p) => p.author === profile);
  if (oldest) posts.reverse();
  const people =
    page === "Explore"
      ? state.members.filter((m) => matches(m.name + " " + m.id + " @" + m.id))
      : page === "Following"
        ? state.members.filter((m) => user.following.includes(m.id))
        : [];
  $("main").innerHTML =
    `<div class="row title"><h1>${page === "Feed" ? "Community feed" : page}</h1><button data-act="sort">${oldest ? "Oldest" : "Latest"} ↕</button></div>
 ${page === "Profile" ? `<div class="box"><div class="row">${person(owner)}${owner === user ? '<button data-act="profile">Edit profile</button>' : follow(owner)}</div><p>${esc(owner.bio)}</p>${owner !== user ? '<div class="row">' + connect(owner) + "</div>" : ""}<small>${posts.length} posts · ${state.members.filter((m) => m.following.includes(profile)).length} followers · ${owner.following.length} following</small></div>` : ""}
 ${page === "Feed" ? `<button class="box composer" data-act="post">${user ? avatar(user) : icon("add")} Share your workout… ${icon("image")}</button>` : ""}
 ${people.length ? `<details class="box" ${page === "Explore" ? "open" : ""}><summary>People (${people.length})</summary>${people.map(row).join("")}</details>` : ""}
 <div class="filters">${["", ...categories].map((k) => `<button class="${category === k ? "selected" : ""}" data-category="${k}">${k || "All"}</button>`).join("")}</div>
 ${posts.map(card).join("") || '<div class="box">No posts here yet. <button data-page="Explore">Explore the community</button></div>'}`;
}
function go(next, id = "") {
  if (
    ["Friends", "Following", "Saved", "Profile"].includes(next) &&
    !me() &&
    !id
  )
    return modal("login");
  if (next === "Train" && !me()) return modal("login");
  if (next === "Train") Training.home();
  if (next === "Gyms" && !id) gymID = "";
  if (next === "Gyms") gymID = id;
  if (next === "Friends") peer = id;
  page = next;
  profile = id || state.actor;
  q = $("search").value = category = "";
  oldest = false;
  render();
  window.scrollTo(0, 0);
}
function modal(kind, target) {
  const auth = ["login", "register"].includes(kind),
    login = kind === "login";
  const p = state.posts.find((p) => p.id === target);
  const title = {
    login: "Sign in",
    register: "Create account",
    profile: "Edit profile",
    edit: "Edit post",
    post: "New post",
  }[kind];
  $("modal").innerHTML =
    `<div class="row"><h2>${title}</h2><button data-act="close" aria-label="Close">${icon("close")}</button></div>
 <form data-kind="${kind}" data-id="${target || ""}">
 ${
   auth
     ? `<label>Username<input name="handle" autocomplete="username" required pattern="[a-z0-9_]{3,24}" placeholder="3–24 lowercase letters, numbers or _"></label><label>Password<input name="password" type="password" minlength="12" maxlength="128" required autocomplete="${login ? "current" : "new"}-password" placeholder="12 characters or more"></label><button type="button" data-act="${login ? "register" : "login"}">${login ? "Create account" : "Already registered? Sign in"}</button>`
     : kind === "profile"
       ? `<label>Display name<input name="name" maxlength="40" required value="${esc(me().name)}"></label><label>Bio<textarea name="bio" maxlength="120">${esc(me().bio)}</textarea></label>`
       : `
 ${gymOptions(p)}<label>Workout<select name="category">${categories.map((k) => `<option ${p?.category === k ? "selected" : ""}>${k}</option>`).join("")}</select></label>
 <label>Your update<textarea name="text" maxlength="800" placeholder="What did you train today?" required>${esc(p?.text)}</textarea></label>
 <label>Tags<input name="tags" maxlength="100" placeholder="#strength #legday" value="${esc(p?.tags)}"></label>
 ${p ? "" : '<label>Photo (optional) · JPEG, PNG or WebP up to 5 MB<input type="file" name="image" accept="image/jpeg,image/png,image/webp"></label>'}`
 }
 <p role="alert"></p><button class="primary">${auth ? title : kind === "post" ? "Share post" : "Save changes"}</button></form>`;
  $("modal").showModal();
}
$("search").oninput = (e) => {
  q = e.target.value.trim();
  page = q ? "Explore" : "Feed";
  category = "";
  render();
  window.scrollTo(0, 0);
};
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button");
  if (!b) return;
  const { page: next, user, act, id, comment, category: cat, tag } = b.dataset;
  if (next) return go(next);
  if (user) return go("Profile", user);
  if (tag) {
    $("search").value = tag;
    $("search").dispatchEvent(new Event("input"));
    return;
  }
  if (cat !== undefined) {
    category = cat;
    return render();
  }
  if (!act) return;
  try {
    if (act === "theme") return theme();
    if (act === "venue") return go("Gyms", id);
    if (act === "chat") return go("Friends", id);
    if (act === "reload") {
      await load();
      return go("Friends");
    }
    if (act === "clear") {
      postcode = "";
      return render();
    }
    if (act === "unfriend" && !confirm("Remove this friend?")) return;
    if (act === "close") return $("modal").close();
    if (act === "sort") {
      oldest = !oldest;
      return render();
    }
    if (act === "quote") {
      return motivation("random");
    }
    if (act === "reset") {
      if (confirm("Remove your local changes and restore the example posts?")) {
        localStorage.removeItem(key);
        await load();
        openReplies.clear();
        go("Feed");
      }
      return;
    }
    if (act === "logout") {
      Training.reset();
      Directory.clear();
      await request("logout", {});
      await load();
      return go("Feed");
    }
    if (act === "replies") {
      if (openReplies.has(id)) openReplies.delete(id);
      else openReplies.add(id);
      return render();
    }
    if (["login", "register"].includes(act)) return modal(act);
    if (!me()) return modal("login");
    if (["post", "edit", "profile"].includes(act)) return modal(act, id);
    if (act === "delete" && !confirm("Delete this post and its comments?"))
      return;
    b.disabled = true;
    await mutate({ action: act, target: id, ...(comment && { comment }) });
    render();
  } catch (err) {
    toast(err.message);
  } finally {
    b.disabled = false;
  }
});
document.addEventListener("submit", async (e) => {
  e.preventDefault();
  const f = e.target,
    { kind, id } = f.dataset;
  const { image, ...values } = Object.fromEntries(new FormData(f));
  const submit = f.querySelector("button:not([type=button])");
  if (submit.disabled) return;
  submit.disabled = true;
  try {
    if (kind === "lookup") {
      country = values.country;
      postcode = values.postcode.trim().toUpperCase();
      return render();
    }
    if (!me() && !["register", "login"].includes(kind)) return modal("login");
    if (["login", "register"].includes(kind)) {
      await request("auth", { action: kind, ...values });
      await load();
    } else {
      const file = image?.size ? image : null;
      if (file) validate(file);
      await mutate({ action: kind, target: id, ...values }, file);
    }
    if (kind === "gym") {
      country = values.country;
      postcode = values.postcode;
      gymID = state.gyms[0].id;
    }
    $("modal").close();
    if (["post", "register", "login"].includes(kind)) go("Feed");
    else render();
    if (kind === "message")
      document.querySelector("[aria-label=Message]")?.focus();
    if (kind === "post") toast(demo ? "Saved in this browser" : "Post shared");
  } catch (err) {
    if (f.querySelector("[role=alert]"))
      f.querySelector("[role=alert]").textContent = err.message;
    else toast(err.message);
  } finally {
    submit.disabled = false;
  }
});
load()
  .then(() => {
    render();
    motivation("daily");
    if (location.hash.startsWith("#exercise=") && me()) go("Train");
  })
  .catch(() => toast("Could not load the feed. Refresh to try again."));
