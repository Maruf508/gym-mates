let gymID = "",
  country = "GB",
  postcode = "",
  peer = "",
  liveQuote = null,
  quoteRun = 0;
const section = (title, body) =>
  '<div class="row title"><h1>' + title + "</h1></div>" + body;
const act = (action, id, text) =>
  `<button data-act="${action}" data-id="${id}">${text}</button>`;
const countryList = () =>
  `<select name="country" aria-label="Country">${Object.entries(countries)
    .map(
      ([code, name]) =>
        `<option value="${code}" ${country === code ? "selected" : ""}>${esc(name)}</option>`,
    )
    .join("")}</select>`;
const locationFields = () =>
  countryList() +
  `<input name="postcode" aria-label="Postcode" placeholder="Postcode" value="${esc(postcode)}" maxlength="14" required>`;
const gymName = (id) => state.gyms.find((g) => g.id === id)?.name;
function gymOptions(p) {
  if ((!p && page === "Gyms" && gymID) || p?.gym)
    return (
      '<input type="hidden" name="gym" value="' + esc(p ? p.gym : gymID) + '">'
    );
  return "";
}
function formBox(kind, title, fields, button, id = "") {
  return `<details class="box"><summary>${title}</summary><form class="stack" data-kind="${kind}" data-id="${id}">${fields}<button class="primary">${button}</button></form></details>`;
}
function relationship(m) {
  const pair = (x) =>
    (x.from === state.actor && x.to === m.id) ||
    (x.from === m.id && x.to === state.actor);
  if (state.friends.some(pair)) return "friend";
  const inv = state.invites.find(pair);
  return inv ? (inv.to === state.actor ? "incoming" : "pending") : "new";
}
function connect(m) {
  const id = m.id;
  switch (relationship(m)) {
    case "friend":
      return act("chat", id, "Chat") + act("unfriend", id, "Remove");
    case "incoming":
      return act("accept", id, "Accept") + act("decline", id, "Decline");
    case "pending":
      return act("decline", id, "Cancel request");
    default:
      return act("invite", id, "Add friend");
  }
}
function stream() {
  return (
    state.messages
      .filter(
        (x) =>
          [x.from, x.to].includes(peer) && [x.from, x.to].includes(state.actor),
      )
      .map(
        (x) =>
          `<div class="bubble ${x.from === state.actor ? "mine" : ""}">${esc(x.text)}<small>${age(x.time)}</small></div>`,
      )
      .join("") || "<p>Start your conversation.</p>"
  );
}
function friendsPage() {
  if (peer && member(peer) && relationship(member(peer)) === "friend") {
    return section(
      "Messages",
      `<div class="box">${act("chat", "", "← Friends")}<div class="row">${person(member(peer))}</div>
<div id="stream">${stream()}</div><form data-kind="message" data-id="${peer}" class="row"><input name="text" aria-label="Message" placeholder="Write a message…" maxlength="600" required><button class="primary">Send</button></form>
${demo ? "<p>Demo conversation. Messages stay on this device.</p>" : ""}</div>`,
    );
  }
  return section(
    "Friends",
    `<div class="box">${demo ? "Try a conversation with Nina or accept Sam’s request. Demo users do not reply." : "Accept a request to start a private chat."} ${act("reload", "", "Refresh")}</div>` +
      [
        ["incoming", "Friend requests"],
        ["friend", "My friends"],
        ["pending", "Sent requests"],
        ["new", "Meet people"],
      ]
        .map(([k, label]) => {
          const people = state.members.filter(
            (m) => m !== me() && relationship(m) === k,
          );
          return people.length
            ? `<div class="box"><h2>${label}</h2>${people.map((m) => `<div class="row friend">${person(m)}${connect(m)}</div>`).join("")}</div>`
            : "";
        })
        .join(""),
  );
}
function playlistsPage() {
  return section(
    "Workout playlists",
    formBox(
      "playlist",
      "+ Share a playlist",
      '<input name="title" required maxlength="60" placeholder="Playlist name"><input name="style" required maxlength="48" placeholder="Genre or workout"><input name="url" type="url" required maxlength="500" placeholder="Spotify, YouTube or Apple Music playlist URL">',
      "Share playlist",
    ) +
      state.lists
        .map(
          (l, i) =>
            `<div class="box row mix"><div class="cover tone${i % 5}">♫</div><div><h2>${esc(l.title)}</h2><small>${esc(l.style)} · @${esc(l.author)}</small><div class="row wrap"><a href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${l.sample ? "Find playlists on Spotify" : "Open playlist"} ↗</a>${act("fan", l.id, (l.fans.includes(state.actor) ? "♥" : "♡") + " " + l.fans.length)}${state.actor === l.author ? act("unlist", l.id, "Remove") : ""}</div></div></div>`,
        )
        .join(""),
  );
}
function quoteHtml() {
  return (
    esc(liveQuote?.text || quotes[quote]) +
    "<small>" +
    esc(liveQuote ? "— " + liveQuote.author : "Gym Mates") +
    "</small>"
  );
}
function keyControl() {
  return "";
}
async function motivation(kind) {
  const run = ++quoteRun;
  let item;
  if (!demo) {
    try {
      item = (await request("quotes/" + kind)).quote;
      if (!item && kind === "daily")
        item = (await request("quotes/browse")).quote;
    } catch {}
  }
  if (run !== quoteRun) return;
  if (kind === "random" && item?.text === liveQuote?.text) item = null;
  liveQuote = item;
  if (!item)
    quote =
      kind === "daily"
        ? Math.floor(Date.now() / 86400000) % quotes.length
        : (quote + 1) % quotes.length;
  if ($("words")) $("words").innerHTML = quoteHtml();
}
let day = Math.floor(Date.now() / 86400000);
setInterval(() => {
  const d = Math.floor(Date.now() / 86400000);
  if (d !== day) {
    day = d;
    motivation("daily");
  }
}, 60000);
function theme() {
  const dark = document.documentElement.classList.toggle("dark");
  try {
    localStorage.setItem("gm-dark", String(dark));
  } catch {}
}
try {
  if (localStorage.getItem("gm-dark") !== "false")
    document.documentElement.classList.add("dark");
} catch {}
function bottom() {
  const el = $("stream");
  if (el) el.scrollTop = el.scrollHeight;
}
let checking = false;
setInterval(async () => {
  if (demo || checking || page !== "Friends" || !peer || document.hidden)
    return;
  checking = true;
  try {
    const id = peer,
      actor = state.actor;
    const next = await request("state");
    if (page !== "Friends" || peer !== id || state.actor !== actor) return;
    if (next.actor !== actor) {
      state = next;
      peer = "";
      go("Feed");
      return;
    }
    const prior = stream();
    state = next;
    if (relationship(member(peer)) !== "friend") {
      peer = "";
      render();
      return;
    }
    if ($("stream") && prior !== stream()) {
      $("stream").innerHTML = stream();
      bottom();
    }
  } catch {
  } finally {
    checking = false;
  }
}, 4000);
// Location goes to the map provider only after an explicit user action.
