// Shared by the browser sandbox and the server. The server supplies the authenticated handle.
(function () {
  const categories = [
    "Strength",
    "Running",
    "Mobility",
    "Cycling",
    "Recovery",
    "Other",
  ];
  function setup(s) {
    for (const key of ["gyms", "invites", "friends", "messages", "lists"])
      s[key] ??= [];
    return s;
  }
  function examples(members, posts) {
    const s = setup({ members, posts });
    s.lists = [
      ["jaycole", "Heavy sets", "Hip hop • Strength", "powerlifting hip hop"],
      ["ninalee", "Steady miles", "House • Running", "running house 170 bpm"],
      ["ayla", "Sunday reset", "Ambient • Mobility", "ambient cooldown"],
    ].map(([author, title, style, term], i) => ({
      author,
      title,
      style,
      id: "mix" + i,
      url:
        "https://open.spotify.com/search/" +
        encodeURIComponent(term) +
        "/playlists",
      fans: [],
      sample: true,
    }));
    return s;
  }
  function privateView(s, actor) {
    setup(s);
    for (const m of s.members)
      if (m.id !== actor) {
        delete m.saved;
        delete m.savedGyms;
      }
    for (const k of ["friends", "invites", "messages"])
      s[k] = s[k].filter((x) => actor && (x.from === actor || x.to === actor));
    return { ...s, actor: actor || null };
  }
  function extra(s, actor, d, id) {
    if (d.action === "directory") {
      check(
        /^(?:(node|way|relation)-[0-9]+|geo-[A-Za-z0-9_-]{10,300})$/.test(
          d.external,
        ),
      );
      if (!s.gyms.some((g) => g.id === d.external)) {
        check(Geo.valid(+d.lat, +d.lon));
        s.gyms.push({
          id: d.external,
          geo: d.external.startsWith("geo-") ? d.external.slice(4) : null,
          provider: d.external.startsWith("geo-") ? "geoapify" : "legacy",
          lat: +d.lat,
          lon: +d.lon,
          name: field(d.name, 180, true),
          city: field(d.city, 100),
          postcode: field(d.postcode, 30),
          country: field(d.country, 10),
          reviews: [],
          author: actor,
        });
      }
      return;
    }
    if (d.action === "unreview") {
      const g = s.gyms.find((x) => x.id === d.target);
      check(g);
      g.reviews = g.reviews.filter((x) => x.author !== actor);
      return;
    }
    if (d.action === "saveGym") {
      const m = s.members.find((x) => x.id === actor);
      check(s.gyms.some((x) => x.id === d.target));
      toggle((m.savedGyms ??= []), d.target);
      return;
    }
    const { action, target } = d;
    const short = (v, n) => field(v, n, true);
    if (action === "gym") {
      const name = short(d.name, 60),
        country = short(d.country, 2),
        postcode = short(d.postcode, 14).toUpperCase(),
        city = short(d.city, 50);
      check(
        /^[A-Z]{2}$/.test(country) && /^[A-Z0-9 -]+$/.test(postcode),
        "Check country and postcode.",
      );
      check(
        !s.gyms.some(
          (g) =>
            g.name.toLowerCase() === name.toLowerCase() &&
            g.country === country &&
            g.postcode.replace(/\s/g, "") === postcode.replace(/\s/g, ""),
        ),
        "Gym already listed.",
      );
      s.gyms.unshift({
        id,
        name,
        country,
        postcode,
        city,
        author: actor,
        reviews: [],
      });
    } else if (action === "review") {
      const g = s.gyms.find((g) => g.id === target);
      check(g && /^[1-5]$/.test(d.rating));
      const r = {
        author: actor,
        rating: Number(d.rating),
        text: short(d.text, 300),
      };
      g.reviews = [r, ...g.reviews.filter((x) => x.author !== actor)];
    } else if (action === "playlist") {
      const url = short(d.url, 500);
      check(
        /^https:\/\/(open\.spotify\.com\/playlist\/|music\.apple\.com\/(?:[a-z]{2}\/)?playlist\/|(?:www\.|music\.)?youtube\.com\/playlist\?list=)[^\s]+$/i.test(
          url,
        ),
        "Paste a Spotify, Apple Music or YouTube playlist link.",
      );
      s.lists.unshift({
        id,
        title: short(d.title, 60),
        style: short(d.style, 48),
        author: actor,
        url,
        fans: [],
      });
    } else if (action === "fan" || action === "unlist") {
      const item = s.lists.find((l) => l.id === target);
      check(item);
      if (action === "fan") toggle(item.fans, actor);
      else {
        check(item.author === actor);
        s.lists = s.lists.filter((x) => x !== item);
      }
    } else {
      check(actor !== target && s.members.some((m) => m.id === target));
      const pair = (x) =>
        (x.from === actor && x.to === target) ||
        (x.from === target && x.to === actor);
      const invite = s.invites.find(pair),
        friend = s.friends.find(pair),
        edge = { from: actor, to: target };
      if (action === "invite") {
        check(!invite && !friend);
        s.invites.push(edge);
      } else if (action === "accept" || action === "decline") {
        check(invite && (action === "decline" || invite.to === actor));
        if (action === "accept") s.friends.push(edge);
        s.invites = s.invites.filter((x) => !pair(x));
      } else if (action === "unfriend") {
        check(friend);
        s.friends = s.friends.filter((x) => !pair(x));
      } else if (action === "message") {
        check(friend, "Only friends can message each other.");
        s.messages.push({
          ...edge,
          id,
          time: Date.now(),
          text: short(d.text, 600),
        });
      } else check(false);
    }
  }
  function seed(now = Date.now()) {
    const members = [
      ["jaycole", "Jay Cole", "Strength training • London"],
      ["ninalee", "Nina Lee", "Running the south canal"],
      ["samreed", "Sam Reed", "Cycling and weekend hikes"],
      ["ayla", "Ayla Khan", "Mobility and yoga"],
      ["theo", "Theo Park", "Here for the long runs"],
      ["mia", "Mia Allen", "New to lifting"],
    ].map(([id, name, bio]) => ({ id, name, bio, following: [], saved: [] }));
    const posts = [
      [
        "jaycole",
        "Strength",
        "Finally pulled 140 kg for three clean reps. Slowing down the first inch off the floor made all the difference.",
        "#deadlift #pullDay",
        "images/lift.webp",
        18,
        ["ninalee", "mia", "samreed", "theo"],
        [
          ["mia", "That third rep! How long did you rest between sets?"],
          ["jaycole", "About three minutes for the heavy ones."],
        ],
      ],
      [
        "ninalee",
        "Running",
        "An easy 8 km before breakfast. Left the watch on the pace screen for about two minutes, then decided the view was better.",
        "#morningrun #canal",
        "images/run.webp",
        74,
        ["jaycole", "ayla", "theo"],
        [["theo", "Saving this route for Sunday."]],
      ],
      [
        "ayla",
        "Mobility",
        "My desk break today was two rounds of hip switches, thoracic rotations and a deep squat hold. Ten minutes well spent.",
        "#mobility",
        "images/stretch.webp",
        153,
        ["jaycole", "mia"],
        [],
      ],
      [
        "samreed",
        "Cycling",
        "First 40 km ride with the club. Got dropped on the hill but caught everyone at the café.",
        "#weekendride",
        "images/ride.webp",
        405,
        ["ayla", "theo"],
        [],
      ],
      [
        "mia",
        "Strength",
        "First session in the free weights area on my own. Three sets of kettlebell squats and a little more confidence.",
        "#firsts",
        "images/squat.webp",
        933,
        ["jaycole", "ayla", "ninalee"],
        [["ayla", "Such a good feeling!"]],
      ],
      [
        "theo",
        "Recovery",
        "Laced up for a gentle walk instead of intervals. Keeping the rest day on the calendar next week too.",
        "#restday",
        "images/shoes.webp",
        1800,
        ["samreed"],
        [],
      ],
    ].map(([author, category, text, tags, image, mins, likes, replies], i) => ({
      id: "workout" + i,
      author,
      category,
      text,
      tags,
      image,
      time: now - mins * 60000,
      likes,
      comments: replies.map(([author, text], j) => ({
        id: "reply" + i + j,
        author,
        text,
      })),
    }));
    return examples(members, posts);
  }
  function check(ok, msg = "Invalid request") {
    if (!ok) throw Object.assign(new Error(msg), { status: 400 });
  }
  function field(s, n, required = false) {
    check(
      typeof s === "string" && s.length <= n && (!required || s.trim()),
      "Check the length of your entry.",
    );
    return s.trim();
  }
  function toggle(a, id) {
    const i = a.indexOf(id);
    if (i < 0) a.push(id);
    else a.splice(i, 1);
  }
  function change(state, actor, data, id, image = "") {
    const user = state.members.find((x) => x.id === actor);
    check(user, "Sign in to continue.");
    setup(state);
    const { action, target } = data;
    if (
      [
        "invite",
        "accept",
        "decline",
        "message",
        "unfriend",
        "gym",
        "directory",
        "unreview",
        "saveGym",
        "review",
        "playlist",
        "fan",
        "unlist",
      ].includes(action)
    )
      return extra(state, actor, data, id);
    if (action === "profile") {
      const name = field(data.name, 40, true),
        bio = field(data.bio, 120);
      Object.assign(user, { name, bio });
      return;
    }
    if (action === "follow") {
      check(target !== actor && state.members.some((x) => x.id === target));
      toggle(user.following, target);
      return;
    }
    if (action === "post" || action === "edit") {
      const values = {
        text: field(data.text, 800, true),
        tags: field(data.tags, 100),
        category: data.category,
        gym: data.gym || "",
      };
      check(
        categories.includes(values.category) &&
          (!values.gym || state.gyms.some((g) => g.id === values.gym)),
      );
      if (action === "post") {
        state.posts.unshift({
          ...values,
          id,
          author: actor,
          time: Date.now(),
          image,
          likes: [],
          comments: [],
        });
        return;
      }
      const p = state.posts.find((x) => x.id === target);
      check(p?.author === actor, "Only the author can edit this post.");
      Object.assign(p, values);
      return;
    }
    const p = state.posts.find((x) => x.id === target);
    check(p, "Post unavailable.");
    switch (action) {
      case "like":
        toggle(p.likes, actor);
        break;
      case "save":
        toggle(user.saved, target);
        break;
      case "comment":
        p.comments.push({
          id,
          author: actor,
          text: field(data.text, 300, true),
        });
        break;
      case "removeComment":
        check(
          p.comments.some((c) => c.id === data.comment && c.author === actor),
        );
        p.comments = p.comments.filter((c) => c.id !== data.comment);
        break;
      case "delete":
        check(p.author === actor, "Only the author can delete this post.");
        state.posts = state.posts.filter((x) => x !== p);
        for (const m of state.members)
          m.saved = m.saved.filter((x) => x !== target);
        break;
      default:
        check(false);
    }
  }
  globalThis.Community = {
    seed,
    change,
    categories,
    check,
    field,
    privateView,
  };
})();
