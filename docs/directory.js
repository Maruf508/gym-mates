const Directory = (() => {
  let origin = { lat: 51.5074, lon: -0.1278 },
    radius = 5000,
    place = "London",
    cc = "GB",
    term = "",
    mode = "Split",
    order = "Nearest",
    filter = "",
    limit = 20,
    choices = [],
    queue = null,
    markers = {},
    map,
    selected = [],
    cached = samples.London.rows,
    status =
      document.documentElement.dataset.mode === "demo"
        ? "Offline preview · London, Manchester, Reading, M1 1AE and SW1A 1AA"
        : "London snapshot · Search for live results",
    working = false,
    only = "",
    tileUrl = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  let query = null,
    offset = 0,
    hasMore = false,
    warning = "",
    failure = false,
    seq = 0,
    timer,
    previous = null;
  const lookup = async (body) => {
    const r = await request("gyms/search", body);
    warning = r.usage?.warning
      ? " · " + r.usage.warning + "% of daily search budget used"
      : "";
    return r.items;
  };
  const miles = (d) =>
    cc === "GB"
      ? (d / 1609.344).toFixed(2) + " mi"
      : (d / 1000).toFixed(2) + " km";
  const label = "© OpenStreetMap contributors";
  const attribution =
    '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">' +
    label +
    '</a> · <a href="https://www.geoapify.com/" target="_blank" rel="noopener">Powered by Geoapify</a>';
  const command = (k, name, id = "") =>
    `<button type="button" data-dir="${k}" data-ref="${esc(id)}">${esc(name)}</button>`;
  const link = (url, text) =>
    /^https?:\/\//i.test(url || "")
      ? `<a target="_blank" rel="noopener noreferrer" href="${esc(url)}">${esc(text)} ↗</a>`
      : "";
  const storage = (k) => "gm-directory-" + state.actor + "-" + k;
  function recall(k) {
    try {
      return JSON.parse(localStorage.getItem(storage(k)) || "[]");
    } catch {
      return [];
    }
  }
  function remember(k, x) {
    try {
      localStorage.setItem(
        storage(k),
        JSON.stringify([...new Set([x, ...recall(k)])].slice(0, 8)),
      );
    } catch {}
  }
  function merged() {
    const list = state.gyms
      .filter((g) => !g.sample)
      .map((g) => ({ ...g, t: g.t || {} }));
    for (const x of cached) {
      const existing = list.find(
        (g) =>
          g.id === x.id ||
          g.id === x.legacy ||
          (x.geo && g.geo === x.geo) ||
          (Geo.normal(g.name) === Geo.normal(x.name) &&
            ((g.lat == null &&
              g.postcode &&
              Geo.normal(g.postcode) === Geo.normal(x.postcode)) ||
              (g.lat != null && Geo.dist(g, x) < 20))),
      );
      if (existing) {
        Object.assign(existing, {
          t: { ...x.t, ...existing.t },
          lat: existing.lat ?? x.lat,
          lon: existing.lon ?? x.lon,
          geo: x.geo,
          osm: x.legacy,
        });
        continue;
      }
      list.push({ ...x, osm: x.legacy });
    }
    return list.map((g) => ({
      ...g,
      distance: Geo.valid(g.lat, g.lon) ? Geo.dist(g, origin) : null,
    }));
  }
  const average = (g) =>
    g.reviews.length
      ? (
          g.reviews.reduce((n, v) => n + Number(v.rating), 0) / g.reviews.length
        ).toFixed(1)
      : "";
  function address(g) {
    const t = g.t;
    return (
      [
        ...new Set(
          [
            t["addr:housenumber"],
            t["addr:street"],
            t["addr:suburb"],
            g.city,
            g.postcode,
            g.country,
          ].filter(Boolean),
        ),
      ].join(", ") ||
      (g.lat != null
        ? [g.lat.toFixed(5), g.lon.toFixed(5)].join(", ")
        : "Address unavailable")
    );
  }
  function hours(g) {
    const raw = g.t.opening_hours;
    if (raw === "24/7") return "Open 24 hours";
    if (!raw) return "Hours unavailable";
    try {
      const zone = tzLookup(g.lat, g.lon),
        parts = Object.fromEntries(
          new Intl.DateTimeFormat("en-US", {
            timeZone: zone,
            weekday: "short",
            hour: "numeric",
            minute: "numeric",
            hourCycle: "h23",
          })
            .formatToParts(new Date())
            .map((x) => [x.type, x.value]),
        );
      const days = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"],
        day = days.indexOf(parts.weekday.slice(0, 2)),
        n = +parts.hour * 60 + +parts.minute;
      let open = false;
      for (const r of raw.split(";")) {
        const m = r
          .trim()
          .match(
            /^(?:(Mo|Tu|We|Th|Fr|Sa|Su)(?:-(Mo|Tu|We|Th|Fr|Sa|Su))? )?([0-9: ,\-]+)$/,
          );
        if (!m) return raw;
        const start = m[1] ? days.indexOf(m[1]) : 0,
          end = m[1] ? days.indexOf(m[2] || m[1]) : 6;
        const active = (d) => (d - start + 7) % 7 <= (end - start + 7) % 7;
        for (const rng of m[3].split(",")) {
          const a = rng.trim().match(/^(\d\d):([0-5]\d)-(\d\d):([0-5]\d)$/);
          if (!a || +a[1] > 23 || +a[3] > 24) return raw;
          const from = a[1] * 60 + +a[2],
            to = a[3] * 60 + +a[4];
          open ||=
            to > from
              ? active(day) && n >= from && n < to
              : (active(day) && n >= from) || (active(day - 1) && n < to);
        }
      }
      return (open ? "Open now" : "Closed") + " · " + raw;
    } catch {
      return raw;
    }
  }
  function matches() {
    const q = Geo.normal(term).replace("thegymgroup", "thegym");
    const a = merged().filter((g) => {
      const t = g.t;
      if (
        (only === "saved" && !me()?.savedGyms?.includes(g.id)) ||
        (only === "recent" && !recall("recent").includes(g.id))
      )
        return false;
      if (
        !only &&
        (g.distance != null
          ? g.distance > radius &&
            !(query?.area && cached.some((x) => x.geo === g.geo))
          : g.country !== cc ||
            !Geo.normal(address(g)).includes(Geo.normal(place)))
      )
        return false;
      if (
        q &&
        !Geo.normal(
          [
            g.name,
            t.brand,
            t.operator,
            t.alt_name,
            t.official_name,
            address(g),
          ].join(" "),
        ).includes(q)
      )
        return false;
      if (!filter) return true;
      if (filter === "Price listed") return !!t.charge;
      if (filter === "Fitness centre")
        return t.categories?.includes("fitness_centre");

      if (filter === "Open now") return hours(g).startsWith("Open");
      if (filter === "24 hours") return t.opening_hours === "24/7";
      if (filter === "Free")
        return t.fee === "no" || (t.access === "yes" && t.fee === "no");
      if (filter === "Registered") return !!g.author;
      if (filter === "Verified") return !!g.owner;
      if (filter === "Sports centre") return t.leisure === "sports_centre";
      if (filter === "Wi-Fi") return t.internet_access === "wlan";
      return ["yes", "designated", "customers", "only"].includes(
        t[filter.toLowerCase()],
      );
    });
    return a.sort((a, b) =>
      order === "Open first"
        ? Number(hours(b).startsWith("Open")) -
          Number(hours(a).startsWith("Open"))
        : order === "Relevance"
          ? Number(Geo.normal(b.name).startsWith(q)) -
            Number(Geo.normal(a.name).startsWith(q))
          : order === "Lowest price"
            ? (parseFloat(a.t.charge?.replace(/^[£$€]/, "")) || Infinity) -
              (parseFloat(b.t.charge?.replace(/^[£$€]/, "")) || Infinity)
            : order === "Name"
              ? a.name.localeCompare(b.name)
              : order === "Top rated"
                ? +average(b) - +average(a)
                : (a.distance ?? Infinity) - (b.distance ?? Infinity),
    );
  }
  const directions = (g) =>
    link(
      "https://www.google.com/maps/dir/?api=1&destination=" +
        encodeURIComponent(g.lat != null ? g.lat + "," + g.lon : address(g)),
      "Directions",
    );
  function card(g, detail = false) {
    const t = g.t,
      phone = t.phone || t["contact:phone"] || t.mobile,
      email = t.email || t["contact:email"];
    const rating = average(g);
    const tags = [
      "wheelchair",
      "shower",
      "lockers",
      "sauna",
      "parking",
      "toilets",
      "drinking_water",
      "internet_access",
    ]
      .filter((k) => t[k] && t[k] !== "no")
      .map((k) => k.replaceAll("_", " "))
      .join(" • ");
    const osm = g.osm || g.id;
    return `<article class="box venue" id="g-${g.id}"><small>${esc(g.owner ? "Verified owner" : g.geo ? "Geoapify" : g.osm ? "OpenStreetMap" : "Community listing")}${g.distance == null ? "" : " · " + miles(g.distance)}</small><h2>${esc(g.name)}</h2><p>${esc(address(g))}</p><small>${esc(hours(g))}</small><p>${esc(tags)}</p><b>${rating ? "★ " + rating + " · " + g.reviews.length + " reviews" : "No reviews yet"}</b>
 <div class="tools">${detail ? "" : command("view", "View details", g.id)}${command("save", me()?.savedGyms?.includes(g.id) ? "★ Saved" : "☆ Save", g.id)}${command("compare", selected.includes(g.id) ? "Remove comparison" : "Compare", g.id)}${!detail && g.lat != null ? command("locate", "Show on map", g.id) : ""}</div>
 <div class="row wrap">${directions(g)} ${link(t.website || t["contact:website"], "Website")} ${phone ? '<a href="tel:' + phone.replace(/[^0-9+]/g, "") + '">Call</a>' : ""}${email && /^[\w.+-]+@[\w.-]+$/.test(email) ? '<a href="mailto:' + esc(email) + '">Email</a>' : ""}</div>
 ${
   detail
     ? `<p>${esc(t.description || "")} </p><p>Membership · ${esc(t.charge || (t.fee === "no" ? "Free" : "Contact gym for prices"))}</p>
 <div class="tools">${command("copy", "Copy address", g.id)}${command("share", "Share", g.id)}${g.lat != null ? link("https://maps.apple.com/?daddr=" + g.lat + "," + g.lon, "Apple Maps") + link("https://www.openstreetmap.org/directions?to=" + g.lat + "," + g.lon, "OSM directions") + command("coords", "Copy GPS", g.id) : ""}</div>
 ${g.osm ? link("https://www.openstreetmap.org/" + osm.replace("-", "/"), "OpenStreetMap record") : ""}
 <details><summary>Facilities and source information</summary>${
   Object.entries(t)
     .map(
       ([k, v]) =>
         "<p><b>" + esc(k) + "</b> " + (link(v, v) || esc(v)) + "</p>",
     )
     .join("") || "<p>Information unavailable</p>"
 }</details>`
     : ""
 }</article>`;
  }
  const options = (items, active) =>
    items
      .map(
        (x) => `<option ${x === active ? "selected" : ""}>${esc(x)}</option>`,
      )
      .join("");
  const mapBox = () =>
    '<div class="box mapbox"><div id="venueMap"></div><div class="tools">' +
    command("area", "Search this area") +
    command("recenter", "Re-centre") +
    command("fit", "Fit results") +
    command("expand", "Expand") +
    "</div><small>" +
    attribution +
    " · Select a point to move the centre.</small></div>";
  function profile(g) {
    return (
      command("back", "← Results") +
      card(g, true) +
      (g.lat != null ? mapBox() : "") +
      groupBox(
        demo ? "Reviews on this device" : "Member reviews",
        g.reviews
          .map(
            (r) =>
              "<p><b>" +
              esc(member(r.author)?.name) +
              " · " +
              esc(r.rating) +
              "/5</b><br>" +
              esc(r.text) +
              " " +
              (r.author === state.actor
                ? command("remove", "Delete review", g.id)
                : demo
                  ? ""
                  : command("reportReview", "Report", r.author)) +
              "</p>",
          )
          .join("") +
          (me()
            ? formBox(
                "review",
                "Add or update your review",
                '<select name="rating" aria-label="Rating">' +
                  [5, 4, 3, 2, 1]
                    .map(
                      (x) => '<option value="' + x + '">' + x + " / 5</option>",
                    )
                    .join("") +
                  '</select><textarea name="text" required maxlength="300" placeholder="Your experience"></textarea>',
                "Save review",
                g.id,
              )
            : act("login", "", "Sign in to review")),
      ) +
      (demo
        ? ""
        : groupBox(
            "Listing management",
            command("queue", "Claim", g.id) +
              " · " +
              command("queue", "Correction", g.id) +
              " · " +
              command("queue", "Report", g.id),
          )) +
      groupBox("Training here", command("post", "+ Post here", g.id)) +
      state.posts
        .filter((p) => p.gym === g.id)
        .map((p) => windowCard(p))
        .join("")
    );
  }
  const groupBox = (title, h) =>
    '<section class="box"><h2>' + title + "</h2>" + h + "</section>";
  function html() {
    const g = merged().find((x) => x.id === gymID);
    if (g) return section("Gym profile", profile(g));
    const rows = matches();
    const comparison = merged().filter((x) => selected.includes(x.id));
    return section(
      "Find a gym",
      `<div class="box"><form id="finder" class="fitform"><label class="wide">Name or brand<input name="term" type="search" value="${esc(term)}" placeholder="Any gym or brand"></label><label>Country${countryList()
        .replace('value="' + country + '" selected', 'value="' + country + '"')
        .replaceAll(" selected", "")
        .replace(
          'value="' + cc + '"',
          'value="' + cc + '" selected',
        )}</label><label>Within<select name="radius">${[1609, 4828, 5000, 8047, 16093, 24140, 40234].map((x) => '<option value="' + x + '" ' + (radius === x ? "selected" : "") + ">" + (x === 5000 ? "5 km" : Math.round(x / 1609.344) + " mi") + "</option>").join("")}</select></label>
 <label class="wide">Location<input list="recentAreas" name="place" value="${esc(place)}" placeholder="City, postcode, address or latitude, longitude"><datalist id="recentAreas">${options(recall("places"), "")}</datalist></label>
 <button type="submit" class="primary">Search</button></form><div class="tools">${command("gps", "Find gyms near me")}${command("clear", "Clear")}${command("remember", "Remember area")}${command("forget", "Clear history")}</div><small>${demo ? "Bundled Geoapify results only. Run the server for live search." : "Geoapify searches town boundaries or the selected radius around a postcode or GPS point."}</small>
 <p role="status" id="findStatus">${esc(status + warning)}</p><div id="suggestions"></div>${choices.map((p, i) => command("choose", p.name, i)).join("<br>")}
 </div>${formBox("gym", "+ Recommend a gym", '<input required name="name" placeholder="Gym name" maxlength="60"><input required name="city" placeholder="Town or city" maxlength="50">' + locationFields(), "Add gym")}
 <div class="tools">${["Split", "Map", "List", "Grid"].map((v) => command("mode", v, v)).join("")}${command("saved", "Saved")}${command("recent", "Recent")}${!demo ? command("requests", "Requests") : ""}</div>
 ${queue ? groupBox("Listing requests", queue.items.map((x) => "<p>" + esc([x.venue, x.kind, x.notes, x.status].join(" · ")) + (queue.admin && x.status === "Pending" ? command("decide", "Approve", x.id) + command("decide", "Reject", x.id) : "") + "</p>").join("") || "<p>No requests</p>") : ""}
 <div class="row"><select aria-label="Filter gyms" id="gymFilter">${options(["All gyms", "Open now", "24 hours", "Free", "Wheelchair", "Parking", "Shower", "Lockers", "Sauna", "Wi-Fi", "Sports centre", "Registered", "Verified", "Price listed", "Fitness centre"], filter)}</select><select aria-label="Sort gyms" id="gymSort">${options(["Nearest", "Name", "Top rated", "Open first", "Relevance", "Lowest price"], order)}</select></div>
 <p>${rows.length} ${only} gyms · ${attribution}</p>
 ${comparison.length ? groupBox("Compare gyms", comparison.map((g) => '<div class="entry"><b>' + esc(g.name) + "</b> " + command("compare", "Remove", g.id) + "<p>" + esc([g.distance != null ? miles(g.distance) : "—", address(g), hours(g), g.t.charge || "Price unavailable", g.t.equipment || "Equipment unavailable", "Access " + (g.t.wheelchair || "unknown"), average(g) || "No reviews", g.t.phone || "Phone unavailable"].join(" · ")) + "</p></div>").join("")) : ""}
 ${mode === "Map" || mode === "Split" ? mapBox() : ""}
 ${
   mode === "Map"
     ? ""
     : '<div class="' +
       (mode === "Grid" ? "gymgrid" : "") +
       '">' +
       (rows
         .slice(0, limit)
         .map((g) => card(g))
         .join("") ||
         (failure
           ? command("search", "Retry search")
           : choices.length
             ? ""
             : '<div class="box">No matches in these results. Try a wider radius or clear filters.</div>')) +
       "</div>" +
       (rows.length > limit || hasMore ? command("more", "Load more") : "")
 }`,
    );
  }
  function mount() {
    if (map) {
      map.remove();
      map = null;
    }
    const div = $("venueMap");
    if (!div) return;
    const g = merged().find((x) => x.id === gymID);
    const centre = g || origin,
      rows = g ? [g] : matches().filter((x) => x.lat != null);
    map = L.map(div, {
      maxZoom: 19,
      scrollWheelZoom: false,
      zoomAnimation: false,
      fadeAnimation: false,
    }).setView(
      [centre.lat, centre.lon],
      g ? 16 : Math.round(14 - Math.log2(radius / 2000)),
    );
    map.attributionControl.setPrefix(
      '<a href="https://leafletjs.com">Leaflet</a>',
    );
    const active = map;
    const localLondon = Geo.dist(centre, { lat: 51.5074, lon: -0.1278 }) < 3200;
    function offlineMap() {
      if (active !== map || !localLondon) return;
      const renderer = L.canvas({ padding: 0.3 });
      londonBase.slice(0, 3).forEach((paths, i) => {
        const style = {
          renderer,
          interactive: false,
          weight: [1, 1, 2][i],
          color: ["#98a8cf", "#8793ab", "#7886a4"][i],
          fillOpacity: 0.35,
        };
        (i ? L.polyline : L.polygon)(paths, style).addTo(map);
      });
      map.attributionControl.addAttribution(
        "London street sketch · " + attribution,
      );
    }
    if (location.protocol === "file:" && localLondon) offlineMap();
    else
      L.tileLayer(tileUrl, { attribution, maxZoom: 19 })
        .once("tileerror", offlineMap)
        .addTo(map);
    markers = {};
    const layer = L.markerClusterGroup({
      maxClusterRadius: 32,
      showCoverageOnHover: false,
    });
    for (const x of rows) {
      const marker = L.marker([x.lat, x.lon], {
        title: x.name,
        icon: L.divIcon({ className: "pin", html: "●", iconSize: [24, 24] }),
      });
      marker.bindPopup(
        "<b>" +
          esc(x.name) +
          "</b><br>" +
          esc(address(x)) +
          "<br>" +
          esc(hours(x)) +
          "<br>" +
          command("view", "View details", x.id) +
          " " +
          directions(x),
      );
      markers[x.id] = () =>
        layer.zoomToShowLayer(marker, () => marker.openPopup());
      layer.addLayer(marker);
    }
    map.addLayer(layer);
    if (!g) {
      if (query?.area && rows.length)
        map.fitBounds(
          rows.map((x) => [x.lat, x.lon]),
          { animate: false, padding: [25, 25], maxZoom: 15 },
        );
      else
        L.circle([origin.lat, origin.lon], {
          radius,
          color: "#617cee",
          fillOpacity: 0.05,
          weight: 1,
        }).addTo(map);
      const point = L.circleMarker([origin.lat, origin.lon], {
        radius: 7,
        color: "#303968",
        fillColor: "#b1c3ff",
        fillOpacity: 1,
      }).addTo(map);
      map.on("click", (e) => {
        point.setLatLng(e.latlng);
        map.panTo(e.latlng);
      });
    }
  }
  async function nearby(p) {
    choices = [];
    only = "";
    limit = 20;
    offset = 0;
    hasMore = false;
    origin = { lat: p.lat, lon: p.lon };
    const area = ["city", "town", "village", "municipality"].includes(p.type)
      ? p.id
      : undefined;
    query = { ...origin, radius, term, area };
    previous = { p, place, cc };
    if (demo) {
      const sample = Object.values(samples).find((x) => x.a.id === p.id);
      cached = sample
        ? [...sample.rows, ...(sample.brands || [])]
        : Object.values(samples).flatMap((x) => x.rows);
      status = "Offline sample · " + (p.city || place);
    } else {
      cached = [];
      cached = await lookup(query);
      hasMore = cached.length === 20;
      status =
        (p.name || place) +
        " · " +
        (area ? "Town or nearby area" : "Within " + miles(radius));
    }
  }
  function readForm() {
    const f = $("finder");
    if (!f) return;
    const v = Object.fromEntries(new FormData(f));
    cc = v.country;
    term = v.term.trim();
    radius = +v.radius;
    place = v.place.trim();
    country = cc;
  }
  async function search() {
    readForm();
    cached = [];
    hasMore = false;
    query = null;
    only = "";
    choices = [];
    limit = 20;
    const pair = place.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    if (pair) {
      if (!Geo.valid(+pair[1], +pair[2])) throw Error("Invalid coordinates");
      return nearby({ lat: +pair[1], lon: +pair[2] });
    }
    const combined = term.match(
      /^(pure *gym|the gym group|jd gyms|david lloyd|anytime fitness) (?:in )?(.+)$/i,
    );
    if (combined) {
      place = combined[2];
      term = combined[1];
    }
    if (!place && previous) place = previous.place;
    if (!place) throw Error("Enter an area or choose Find gyms near me.");
    if (/near me/i.test(place)) {
      if (/24 hour/i.test(place)) filter = "24 hours";
      return action("gps");
    }
    place = place.replace(/^(?:fitness centres|gyms) (?:near|in) /i, "");
    const brand = place.match(
      /^(pure *gym|the gym group|jd gyms|david lloyd|anytime fitness)(?: (?:in )?(.+))?$/i,
    );
    if (brand) {
      term = brand[1];
      place = brand[2] || previous?.place || "London";
    }
    term = term
      .replace(/^pure gym$/i, "PureGym")
      .replace(/^the gym group$/i, "The Gym");
    if (previous?.place === place && previous.cc === cc)
      return nearby(previous.p);
    cached = [];
    hasMore = false;
    if (demo) {
      const key = Object.keys(samples).find(
        (k) => Geo.normal(k) === Geo.normal(place),
      );
      if (!key || cc !== "GB")
        throw Error(
          "Offline areas available · London, Manchester, Reading, M1 1AE and SW1A 1AA",
        );
      choices = [samples[key].a];
    } else choices = await lookup({ place, cc });
    if (choices.length === 1) return nearby(choices[0]);
    status = choices.length
      ? "Choose a location"
      : "Location not found. Try another postcode or city.";
  }
  async function ensure(g) {
    if (!me()) throw Error("Sign in to save changes.");
    if (!state.gyms.some((x) => x.id === g.id))
      await mutate({
        action: "directory",
        external: g.id,
        lat: g.lat,
        lon: g.lon,
        name: g.name,
        city: g.city,
        postcode: g.postcode,
        country: g.country,
      });
  }
  async function action(op, id, b) {
    const g = merged().find((x) => x.id === (gymID || id));
    switch (op) {
      case "search":
        await search();
        break;
      case "gps":
        readForm();
        const loc = await new Promise((ok, no) =>
          navigator.geolocation.getCurrentPosition(ok, no, { timeout: 10000 }),
        );
        place = "Current location";
        await nearby({ lat: loc.coords.latitude, lon: loc.coords.longitude });
        break;
      case "area":
        readForm();
        place =
          map.getCenter().lat.toFixed(5) +
          ", " +
          map.getCenter().lng.toFixed(5);
        await nearby({ lat: map.getCenter().lat, lon: map.getCenter().lng });
        gymID = "";
        break;
      case "choose":
        await nearby(choices[+id]);
        break;
      case "more":
        if (hasMore && matches().length <= limit) {
          const rows = await lookup({ ...query, offset: offset + 20 });
          offset += 20;
          cached.push(...rows);
          hasMore = rows.length === 20 && offset < 980;
        }
        limit += 20;
        break;
      case "mode":
        mode = id;
        only = "";
        break;
      case "saved":
      case "recent":
        only = only === op ? "" : op;
        break;
      case "fit":
      case "recenter":
        if (op === "fit" && Object.keys(markers).length)
          map.fitBounds(
            merged()
              .filter((x) => markers[x.id])
              .map((x) => [x.lat, x.lon]),
            { maxZoom: 16 },
          );
        else map.panTo([origin.lat, origin.lon]);
        return;
      case "expand":
        $("venueMap").parentElement.classList.toggle("fullmap");
        map.invalidateSize();
        return;
      case "clear":
        term = "";
        place = "";
        filter = "";
        only = "";
        choices = [];
        limit = 20;
        break;
      case "remember":
        readForm();
        if (place) remember("places", place);
        toast("Area saved on this device");
        break;
      case "forget":
        for (const k of ["places", "recent"])
          localStorage.removeItem(storage(k));
        break;
      case "view":
        if (g.geo && !demo) {
          try {
            const detail = (await lookup({ detail: g.geo }))[0];
            if (detail) {
              const x = cached.find((x) => x.geo === g.geo);
              if (x) x.t = { ...x.t, ...detail.t };
              else cached.push(detail);
            }
          } catch (e) {
            toast(e.message);
          }
        }
        remember("recent", id);
        return go("Gyms", id);
      case "locate":
        mode = "Split";
        render();
        $("venueMap").scrollIntoView({ block: "center" });
        markers[id]?.();
        return;
      case "back":
        return go("Gyms");
      case "compare":
        if (selected.includes(id)) selected = selected.filter((x) => x !== id);
        else if (selected.length < 3) selected.push(id);
        else throw Error("Choose up to three gyms.");
        break;
      case "save":
        await ensure(g);
        await mutate({ action: "saveGym", target: g.id });
        break;
      case "remove":
        await mutate({ action: "unreview", target: g.id });
        break;
      case "post":
        await ensure(g);
        return modal("post");
      case "copy":
      case "coords":
      case "share": {
        const value =
          op === "copy"
            ? address(g)
            : op === "coords"
              ? g.lat + ", " + g.lon
              : g.osm
                ? "https://www.openstreetmap.org/" + g.osm.replace("-", "/")
                : g.name + " " + address(g);
        if (op === "share" && navigator.share)
          await navigator.share({ text: value });
        else {
          await navigator.clipboard.writeText(value);
          toast("Copied");
        }
        return;
      }
      case "queue":
      case "reportReview": {
        const notes = prompt(
          "Describe your request. Do not include private documents.",
        );
        if (!notes) return;
        await ensure(g);
        queue = await request("gyms/queue", {
          venue: g.id,
          kind: op === "reportReview" ? "Review report" : b.textContent,
          notes: op === "reportReview" ? id + " " + notes : notes,
        });
        toast("Submitted for review");
        break;
      }
      case "requests":
        queue = queue ? null : await request("gyms/queue", {});
        break;
      case "decide":
        queue = await request("gyms/queue", {
          decision: b.textContent,
          id: +id,
        });
        await load();
        break;
      case "review":
        await ensure(g);
        await mutate({
          action: "review",
          target: g.id,
          ...Object.fromEntries(new FormData(b)),
        });
        break;
    }
    if (page === "Gyms") render();
  }
  async function run(op, id, b) {
    if (working) {
      toast("A search is running. Please wait.");
      return;
    }
    working = true;
    seq++;
    clearTimeout(timer);
    failure = false;
    const st = $("findStatus");
    const form = $("finder"),
      searching = ["search", "choose", "gps", "area", "more"].includes(op);
    if (st && searching) st.textContent = "Searching for gyms…";
    if (form && searching) {
      form.setAttribute("aria-busy", "true");
      form.querySelector("button").textContent = "Searching…";
    }
    try {
      await action(op, id, b);
    } catch (e) {
      status =
        op === "gps" && typeof e.code === "number"
          ? "Location unavailable. Type a city or postcode."
          : e.message;
      toast(status);
      if (["search", "choose", "area", "gps", "more"].includes(op)) {
        failure = true;
        render();
      }
    } finally {
      working = false;
      if (form?.isConnected && searching) {
        form.removeAttribute("aria-busy");
        form.querySelector("button").textContent = "Search";
      }
      if (searching && page === "Gyms" && $("findStatus")) {
        const result = $("findStatus");
        result.textContent =
          failure || choices.length || !cached.length
            ? status
            : matches().length + " matching gyms · " + status + warning;
        if (!failure && !choices.length && !matches().length && cached.length)
          result.textContent =
            "No matching gyms. Try a wider radius or clear the filters.";
        result.scrollIntoView({ block: "nearest" });
      }
    }
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-dir]");
    if (b) run(b.dataset.dir, b.dataset.ref, b);
  });
  document.addEventListener(
    "submit",
    (e) => {
      const f = e.target;
      if (f.id !== "finder" && f.dataset.kind !== "review") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      run(f.id === "finder" ? "search" : "review", gymID, f);
    },
    true,
  );
  document.addEventListener("change", (e) => {
    if (e.target.id === "gymFilter" || e.target.id === "gymSort") {
      readForm();
      filter = $("gymFilter").value === "All gyms" ? "" : $("gymFilter").value;
      order = $("gymSort").value;
      render();
    }
  });
  document.addEventListener("input", (e) => {
    if (demo || !e.target.matches("#finder [name=place]")) return;
    const ticket = ++seq,
      text = e.target.value.trim(),
      dest = $("suggestions");
    clearTimeout(timer);
    dest.replaceChildren();
    if (text.length < 4 || working) return;
    timer = setTimeout(async () => {
      try {
        const items = await lookup({
          place: text,
          cc: e.target.form.elements.country.value,
          suggest: true,
        });
        if (ticket !== seq || !dest.isConnected) return;
        for (const a of items) {
          const b = document.createElement("button");
          b.type = "button";
          b.textContent = a.name;
          b.onclick = () => {
            readForm();
            place = a.type === "postcode" ? a.postcode : a.city || a.name;
            choices = [a];
            run("choose", "0");
          };
          dest.append(b);
        }
      } catch {}
    }, 700);
  });
  return {
    html,
    mount,
    clear() {
      previous = query = null;
      hasMore = false;
      warning = "";
      selected = [];
      queue = null;
      choices = [];
      only = "";
      term = "";
      cc = "GB";
      place = "London";
      cached = samples.London.rows;
      origin = { lat: 51.5074, lon: -0.1278 };
    },
  };
})();
const windowCard = (p) => card(p);
