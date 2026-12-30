// Training lives outside the public social snapshot. Keep provider records in memory only.
const Training = (() => {
  const starter = [
    [
      "Squat",
      "Legs",
      "Keep both feet planted and lower as far as feels comfortable. Stand smoothly.",
    ],
    [
      "Wall push-up",
      "Chest",
      "Place hands on the wall at chest height. Bend the elbows, then press away.",
    ],
    [
      "Glute bridge",
      "Legs",
      "Lie on your back with knees bent. Lift the hips without arching, then lower.",
    ],
    [
      "Bird dog",
      "Core",
      "From hands and knees, reach opposite limbs out slowly. Switch sides.",
    ],
    [
      "Standing calf raise",
      "Legs",
      "Use a stable support. Rise onto the balls of your feet and lower gently.",
    ],
    [
      "Shoulder circles",
      "Shoulders",
      "Stand tall and draw small, comfortable circles in both directions.",
    ],
    [
      "March in place",
      "Legs",
      "Alternate comfortable knee lifts at an easy conversational pace.",
    ],
    [
      "Wall slide",
      "Back",
      "Face the wall and slide both forearms upward within a comfortable range.",
    ],
    [
      "Dumbbell floor press",
      "Chest",
      "Lie down with light dumbbells. Press above your chest and lower with control.",
      "Dumbbell",
    ],
    [
      "Dumbbell row",
      "Back",
      "Hinge from the hips and draw a light weight toward your side. Lower slowly.",
      "Dumbbell",
    ],
    [
      "Dumbbell curl",
      "Arms",
      "Keep elbows close to your torso and curl the weights without swinging.",
      "Dumbbell",
    ],
    [
      "Chair sit-to-stand",
      "Legs",
      "Use a firm stationary chair. Stand up evenly and sit down under control.",
      "Chair",
    ],
    [
      "Prisoner squat",
      "Legs",
      "Rest your fingertips behind your ears and squat without pulling on your neck.",
    ],
  ].map(([name, bodyPart, description, equipment = "Bodyweight"], i) => ({
    name,
    bodyPart,
    equipment,
    description,
    id: "local-" + i,
    difficulty: "Beginner",
  }));
  const base = () => ({
    profile: {},
    logs: [],
    meals: [],
    weights: [],
    plan: [],
    favs: [],
    recent: [],
    history: [],
    chat: [],
    done: [],
  });
  let draft = null,
    computed = null,
    libraryError = "",
    loading = false;
  let personal = "",
    selectedRegion = "",
    compare = [],
    heat = new Map(),
    data = base(),
    config = {},
    owner = "",
    view = "Overview",
    pool = [],
    current = null,
    filters = {},
    offset = 0,
    results = null,
    group = {},
    replace = -1,
    reply = "",
    cards = [],
    suggestTimer,
    sequence = 0,
    local = false,
    adminInfo;
  const storage = "gym-mates-training-" + location.pathname;
  const day = (date = new Date()) =>
    new Date(+date - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  const recent = (a, n) =>
    a.filter((x) => x.day >= day(new Date(Date.now() - (n - 1) * 86400000)));
  const sum = (a, fn) => a.reduce((s, x) => s + Number(fn(x) || 0), 0);
  const profile = () => data.profile;
  const latest = () => data.history.at(-1) || {};
  const btn = (op, label, arg = "", cl = "") =>
    `<button type="button" class="${cl}" data-fit="${op}" data-arg="${esc(arg)}">${esc(label)}</button>`;
  const groupBox = (title, html) =>
    `<section class="box"><h2>${esc(title)}</h2>${html}</section>`;
  const input = (k, label, value = "", type = "text", attrs = "") =>
    `<label>${esc(label)}<input type="${type}" name="${k}" value="${esc(value)}" ${attrs}></label>`;
  const num = (k, label, value, min = 0, max = 1000, extra = "") =>
    input(
      k,
      label,
      value,
      "number",
      `step="any" min="${min}" max="${max}" ${extra}`,
    );
  const select = (k, label, options, val) =>
    `<label>${label}<select name="${k}">${options.map((x) => `<option value="${esc(x)}" ${x === val ? "selected" : ""}>${esc(x || "Any")}</option>`).join("")}</select></label>`;
  const form = (type, html, button) =>
    `<form data-training="${type}" class="fitform" ${type === "calc" ? "novalidate" : ""}>${html}<button class="primary">${button}</button></form>`;
  const tick = (k, label, value = false, req = false) =>
    `<label class="wide"><input type="checkbox" name="${k}" ${value ? "checked" : ""} ${req ? "required" : ""}> ${esc(label)}</label>`;
  const api = (path, params = {}) => request("fit/gym", { path, params });
  const live = () => config.gym && !local;
  const pick = (x) => ({ id: x.id, name: x.name });
  const find = (id) =>
    [
      ...starter,
      ...pool,
      ...cards,
      current,
      ...data.plan,
      ...data.favs,
      ...data.recent,
    ].find((x) => x?.id === id);
  const save = async () => {
    if (!owner || owner !== state.actor) throw Error("Reload to sign in.");
    if (demo) {
      try {
        localStorage.setItem(storage, JSON.stringify(data));
      } catch {
        toast("Storage unavailable. Updates last until this page closes.");
      }
      return;
    }
    const r = await request("fit/save", { owner, data, rev: config.rev });
    config.rev = r.rev;
  };
  function reset() {
    draft = computed = null;
    libraryError = "";
    loading = false;
    personal = "";
    compare = [];
    selectedRegion = "";
    heat.clear();
    data = base();
    config = {};
    owner = "";
    filters = {};
    pool = [];
    current = null;
    results = null;
    reply = "";
    cards = [];
    adminInfo = null;
    view = "Overview";
    replace = -1;
    local = false;
    slot = 0;
    logging = null;
    muscle = null;
    muscleResults = [];
    offset = 0;
    sequence++;
  }
  async function open() {
    if (owner !== state.actor) {
      reset();
      const who = state.actor;
      $("main").textContent = "Opening your training space…";
      try {
        const c = demo
          ? {
              data: (() => {
                try {
                  return JSON.parse(localStorage.getItem(storage) || "{}");
                } catch {
                  return {};
                }
              })(),
            }
          : await request("fit");
        if (state.actor !== who) return;
        config = c;
        owner = who;
        data = { ...base(), ...c.data };
      } catch (e) {
        $("main").textContent = e.message;
        return;
      }
    }
    draw();
    if (location.hash.startsWith("#exercise=")) {
      const id = location.hash.slice(10);
      if (
        /^[a-z0-9-]+$/.test(id) &&
        (!demo || starter.some((e) => e.id === id))
      )
        run(() => command("detail", id));
    }
  }
  function metrics(items) {
    return (
      '<div class="metrics">' +
      items
        .map(([k, v]) => `<div><small>${esc(k)}</small><b>${esc(v)}</b></div>`)
        .join("") +
      "</div>"
    );
  }
  const workouts = () =>
    new Set([...data.logs, ...data.done].map((x) => x.day));
  const schedule = () =>
    [
      [],
      [0],
      [0, 3],
      [0, 2, 4],
      [0, 1, 3, 5],
      [0, 1, 2, 4, 5],
      [0, 1, 2, 3, 4, 5],
    ][Math.round(+profile().days || 3)] || [0, 2, 4];
  function overview() {
    const p = profile(),
      today = (new Date().getDay() + 6) % 7;
    return (
      `<div class="box hero"><small>TRAINING JOURNAL</small><h2>${data.plan.length ? (schedule().includes(today) ? "Today’s session" : "Recovery day") : "Start with a plan"}</h2><p>${esc(p.goal || "Choose a goal, check your equipment and build a routine.")} · ${esc(p.minutes || 25)} min</p>${btn("tab", data.plan.length ? "Open workout" : "Set up training", data.plan.length ? "Workout" : "Settings", "primary")}</div>` +
      groupBox(
        "This week",
        '<div class="week">' +
          ["M", "T", "W", "T", "F", "S", "S"]
            .map(
              (l, i) =>
                `<span class="${i === today ? "today" : ""}">${l}<b>${workouts().has(day(new Date(Date.now() + (i - today) * 86400000))) ? "✓" : schedule().includes(i) ? "●" : "–"}</b></span>`,
            )
            .join("") +
          "</div><small>● Training &nbsp; – Recovery &nbsp; ✓ Logged</small>" +
          metrics([
            [
              "Last 7 days",
              new Set(recent(data.logs, 7).map((x) => x.day)).size + " days",
            ],
            ["Meal total", sum(recent(data.meals, 1), (x) => x.kcal) + " kcal"],
            ["Maintenance", latest().tdee || "—"],
          ]),
      ) +
      groupBox(
        "Quick actions",
        '<div class="tools">' +
          [
            ["Library", "Find an exercise"],
            ["Workout", "Plan a workout"],
            ["Coach", "Ask the coach"],
            ["Calculators", "Body metrics"],
            ["Nutrition", "Log a meal"],
            ["Progress", "Review progress"],
          ]
            .map(([v, t]) => btn("tab", t, v))
            .join("") +
          "</div>",
      ) +
      groupBox(
        "Recent activity",
        data.logs
          .slice(-4)
          .reverse()
          .map(
            (x) =>
              `<p>${esc(x.day)} · ${esc(x.name)} · ${esc(x.sets)} × ${esc(x.reps)}</p>`,
          )
          .join("") || "<p>Log a set to start your history.</p>",
      )
    );
  }
  const consent = () =>
    tick(
      "consent",
      "I agree to save these details privately in this app.",
      false,
      true,
    );
  function settings() {
    const p = profile();
    return (
      groupBox(
        "Training preferences",
        "<p>Use the demo with sample details. This device retains local data. The full app saves it to your account.</p>" +
          form(
            "settings",
            select(
              "goal",
              "Goal",
              [
                "General fitness",
                "Strength",
                "Muscle building",
                "Endurance",
                "Mobility",
                "Flexibility",
                "Bodyweight training",
                "Calisthenics",
                "Beginner fitness",
                "Fat loss",
              ],
              p.goal,
            ) +
              select(
                "level",
                "Experience",
                ["Beginner", "Intermediate", "Advanced"],
                p.level,
              ) +
              select("place", "Setting", ["Home", "Gym"], p.place) +
              select(
                "split",
                "Programme",
                ["Full body", "Upper / lower", "Push / pull / legs"],
                p.split,
              ) +
              select(
                "days",
                "Days per week",
                ["1", "2", "3", "4", "5", "6"],
                p.days || "3",
              ) +
              select(
                "minutes",
                "Minutes",
                ["15", "25", "40", "60"],
                p.minutes || "25",
              ) +
              input(
                "gear",
                "Equipment, comma separated",
                p.gear || "Bodyweight",
              ) +
              input("likes", "Preferred exercises", p.likes) +
              input("avoid", "Avoid (comma separated)", p.avoid) +
              input("limits", "Physical limitations", p.limits) +
              input("diet", "Dietary preferences", p.diet) +
              input("language", "Coach language", p.language || "English") +
              select("units", "Units", ["Metric", "Imperial"], p.units) +
              input(
                "target",
                "Goal weight (kg or lb)",
                p.target,
                "number",
                'min="1" step="any"',
              ) +
              select(
                "weeks",
                "Plan length (weeks)",
                ["1", "2", "3", "4"],
                p.weeks,
              ) +
              tick(
                "adult",
                "I am 18+ and have no injury, pregnancy, nursing or medical constraints requiring professional guidance.",
                p.adult,
              ) +
              tick(
                "ai",
                "Allow sending my training preferences and recent chat to OpenAI for coach responses.",
                p.ai,
              ) +
              consent(),
            "Save preferences",
          ),
      ) +
      groupBox(
        "Your data",
        "<p>Export or erase the private training journal, including your settings, logs and conversations. Social posts are separate.</p>" +
          btn("export", "Export JSON") +
          " · " +
          btn("erase", "Erase training data") +
          " · " +
          btn("theme", "Switch theme"),
      )
    );
  }
  const gear = () => [
    ...new Set([
      "Bodyweight",
      ...(profile().gear || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
    ]),
  ];
  function eligible(e) {
    const p = profile(),
      list = ["Beginner", "Intermediate", "Advanced"];
    const allowed = gear().map((x) => x.toLowerCase());
    return (
      (!e.equipment ||
        [e.equipment, ...(e.equipments || []).map((v) => v.equipment)].every(
          (v) => allowed.includes(v.toLowerCase()),
        )) &&
      (!e.difficulty ||
        list.indexOf(e.difficulty) <= list.indexOf(p.level || "Beginner")) &&
      !(p.avoid || "")
        .toLowerCase()
        .split(",")
        .some((x) => x.trim() && e.name.toLowerCase().includes(x.trim()))
    );
  }
  const safety = () => {
    if (!profile().adult || profile().limits?.trim())
      throw Error(
        "Check Settings first. For limitations or medical concerns, seek qualified guidance before planning.",
      );
  };
  const offline = (e) => e.id.startsWith("local-");
  const thumb = (e) =>
    offline(e)
      ? Guides.guide(e.id, true)
      : '<span class="muscleIcon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 9v6m3-9v12M6 12h12m0-6v12m3-9v6"/></svg></span>';
  const compareButton = (e) =>
    btn("compare", compare.includes(e.id) ? "Unselect" : "Compare", e.id);
  const exCard = (e) =>
    `<div class="movement">${thumb(e)}<div>${btn("detail", e.name, e.id)}<small>${esc([e.bodyPart, e.equipment, e.difficulty, e.score != null ? Math.round(e.score * 100) + "% match" : ""].filter(Boolean).join(" · "))}</small>${e.reasons ? "<small>" + esc(e.reasons.join(" · ")) + "</small>" : ""}</div>${compareButton(e)}${btn("fav", data.favs.some((x) => x.id === e.id) ? "★" : "☆", e.id)}${btn("add", replace >= 0 ? "Swap" : "+ Add", e.id)}</div>`;
  const exercises = (items) =>
    items.map(exCard).join("") || "<p>No matches. Try fewer filters.</p>";
  async function search(append = false) {
    clearTimeout(suggestTimer);
    libraryError = "";
    const prior = offset;
    offset = append ? offset + 24 : 0;
    loading = true;
    if (!append) {
      results = null;
      pool = [];
    }
    draw();
    try {
      const run = ++sequence;
      let r;
      if (live())
        r = await api("exercises/search", {
          include: "all",
          sort: "popularity",
          ...filters,
          limit: 24,
          offset,
        });
      else {
        const words = (filters.query || "")
          .toLowerCase()
          .replace(/no equipment/g, "bodyweight")
          .replace(/prison(er)? /g, "prisoner ")
          .replace(/glutes/g, "gluteal")
          .replace(/squats?|sqaut|sqat/g, "squat")
          .replace(/exercises?|beginner|home/g, "")
          .split(/\s+/);
        const list = starter.filter(
          (e) =>
            words.every((w) =>
              [
                e.name,
                e.bodyPart,
                e.equipment,
                ...Guides.info(e.id).primary,
                ...Guides.info(e.id).secondary,
              ]
                .join(" ")
                .toLowerCase()
                .includes(w),
            ) &&
            ["bodyPart", "equipment", "difficulty"].every(
              (k) => !filters[k] || filters[k] === e[k],
            ),
        );
        r = { total: list.length, results: list.slice(offset, offset + 24) };
      }
      if (run !== sequence) return;
      if (!Array.isArray(r.results) || !Number.isFinite(r.total))
        throw Error("Invalid exercise response.");
      results = r;
      pool = append ? [...pool, ...r.results] : r.results;
    } catch (e) {
      offset = append ? prior : 0;
      libraryError = e.message;
    } finally {
      loading = false;
      draw();
      const dest = document.querySelector(
        append
          ? "#catalogue .movement:nth-child(" + (prior + 25) + ")"
          : "#catalogueStatus",
      );
      if (dest && view === "Library") dest.scrollIntoView({ block: "nearest" });
    }
  }
  function library() {
    const f = { sort: "popularity", include: "all", ...filters };
    const filter = (k, label, opts) => select(k, label, ["", ...opts], f[k]);
    return (
      groupBox(
        live() ? "GymFit exercise finder" : "Exercise library",
        '<details class="explorer" ' +
          (selectedRegion ? "open" : "") +
          "><summary>Explore by muscle</summary>" +
          Guides.diagram(
            selectedRegion ? [selectedRegion] : [],
            [],
            false,
            true,
          ) +
          "<p>" +
          esc(
            selectedRegion
              ? Guides.pretty(selectedRegion)
              : "Choose a highlighted region or select a muscle below.",
          ) +
          '</p><div class="tools">' +
          [
            "chest",
            "biceps",
            "triceps",
            "quadriceps",
            "gluteal",
            "calves",
            "abs",
            "upper-back",
            "hamstring",
            "front-deltoids",
          ]
            .map((k) => btn("region", Guides.pretty(k), k))
            .join("") +
          "</div></details>" +
          btn("clearSearch", "Clear filters") +
          " " +
          (compare.length
            ? btn("comparison", "Compare (" + compare.length + ")")
            : "") +
          (replace >= 0
            ? "<p>Choose a replacement for " +
              esc(data.plan[replace]?.name) +
              ". " +
              btn("cancel", "Cancel") +
              "</p>"
            : "") +
          form(
            "search",
            input(
              "query",
              "Search exercises",
              f.query,
              "search",
              'list="options" autocomplete="off"',
            ) +
              '<datalist id="options"></datalist>' +
              `<details class="wide" id="filters"><summary>Filters &amp; sorting</summary><div class="fitform">${filter("bodyPart", "Body part", ["Legs", "Back", "Chest", "Shoulders", "Arms", "Core", "Neck"]) + filter("equipment", "Equipment", group.equipment || ["Bodyweight", "Dumbbell", "Chair", "Barbell", "Machine", "Cable"]) + filter("difficulty", "Difficulty", ["Beginner", "Intermediate", "Advanced"]) + (live() ? input("muscle", "Muscle", f.muscle) + filter("muscleRole", "Role", ["target", "synergist", "any"]) + filter("muscleGroup", "Muscle group", group["muscle-groups"] || []) + filter("family", "Family", group.families || []) + filter("category", "Category", group.categories || []) + filter("purpose", "Purpose", ["Strength", "Calisthenics", "Weightlifting", "Strongman", "Plyometrics", "Cardio", "Aerobics", "Stretching", "Mobility", "Yoga", "Pilates", "Rehab", "WarmUp"]) + filter("type", "Type", ["Compound", "Isolation"]) + filter("force", "Force", ["Push", "Pull", "Static"]) + filter("laterality", "Sides", ["Unilateral", "Bilateral", "Alternating"]) + filter("tier", "Tier", ["Standard", "Variant", "Niche"]) + filter("sort", "Sort", ["relevance", "name", "popularity", "difficulty"]) + filter("include", "Catalogue", ["all"]) + filter("group", "Group variations", ["true", "false"]) : "")}</div></details>`,
            "Search",
          ) +
          (live()
            ? btn("options", "Load GymFit filter values") +
              " · " +
              btn("tab", "Browse muscles", "Muscles")
            : "<small>Local guides · For the full library, configure GYMFIT_API_KEY on the Node server, restart and sign in.</small>") +
          (config.gym
            ? " · " + btn("source", local ? "Use GymFit" : "Use starter set")
            : "") +
          '<div id="catalogueStatus" role="status">' +
          (loading
            ? "Loading exercises…"
            : libraryError
              ? esc(libraryError) +
                " " +
                btn(results ? "next" : "clearSearch", "Retry")
              : results
                ? "Showing " +
                  pool.length +
                  " of " +
                  results.total.toLocaleString("en-GB") +
                  " exercises"
                : "") +
          "</div>" +
          (results
            ? '<div id="catalogue">' +
              exercises(pool) +
              "</div>" +
              (offset + 24 < results.total && !loading && !libraryError
                ? offset + 24 <= 1000
                  ? btn("next", "Load more", "", "primary")
                  : "<p>Refine your search to continue beyond the provider’s offset limit.</p>"
                : "")
            : live()
              ? ""
              : exercises(starter)),
      ) +
      (data.favs.length ? groupBox("Favourites", exercises(data.favs)) : "") +
      (data.recent.length
        ? groupBox("Recently viewed", exercises(data.recent))
        : "")
    );
  }
  const muscleButton = (m) => btn("muscle", m.name, m.id);
  function detail() {
    const e = current,
      liveItem = !e.id.startsWith("local-");
    const lines = (label, items) =>
      items?.length
        ? "<h3>" +
          label +
          "</h3><ol>" +
          items
            .map((v) => "<li>" + esc(v.description || v) + "</li>")
            .join("") +
          "</ol>"
        : "";
    return groupBox(
      e.name,
      btn("tab", "← Library", "Library") +
        "<p>" +
        esc(e.description) +
        "</p>" +
        exCard(e) +
        (liveItem
          ? '<div id="map"><img class="anatomy" alt="Front and back muscle map" data-heat="' +
            esc(e.id) +
            '"></div><p class="legend"><b>Primary</b> · <b>Secondary</b></p>'
          : Guides.guide(e.id) +
            (["local-0", "local-12"].includes(e.id)
              ? Guides.squat(e.id === "local-12")
              : "")) +
        (e.aliases?.length
          ? "<p>Also known as " + esc(e.aliases.join(", ")) + "</p>"
          : "") +
        '<div class="tools">' +
        btn("zoom", "Enlarge diagram") +
        btn("shareMove", "Copy exercise link", e.id) +
        "</div>" +
        "<p>" +
        esc(
          [
            e.category,
            e.family?.label,
            e.force,
            e.type,
            e.laterality,
            e.trackingType,
            e.tier,
            e.purposes?.join(", "),
          ]
            .filter(Boolean)
            .join(" · "),
        ) +
        "</p>" +
        ["targetMuscles", "secondaryMuscles"]
          .map((k) =>
            e[k]?.length
              ? "<p>" +
                (k === "targetMuscles" ? "Primary" : "Secondary") +
                " · " +
                e[k].map(muscleButton).join(" · ") +
                "</p>"
              : "",
          )
          .join("") +
        (e.equipments
          ? "<p>Equipment · " +
            esc(e.equipments.map((x) => x.equipment).join(", ")) +
            "</p>"
          : "") +
        lines("Steps", e.instructions) +
        lines("Technique", e.tips) +
        lines("Watch for", e.mistakes) +
        '<div class="tools">' +
        btn("alternatives", "Alternatives", e.id) +
        btn("ask", "Ask coach", e.name) +
        btn("log", "Log exercise", e.id) +
        "</div>" +
        (liveItem
          ? form(
              "map",
              select("view", "View", ["both", "front", "back"]) +
                ["target", "secondary", "base", "body", "outline"]
                  .map((k, i) =>
                    input(
                      k,
                      k,
                      ["#A78BFA", "#F59E0B", "#64748B", "#E2E8F0", "#334155"][
                        i
                      ],
                      "color",
                    ),
                  )
                  .join(""),
              "Show muscle map",
            )
          : "") +
        ["easier", "harder", "variations", "alternatives"]
          .map((k) =>
            e[k]?.length
              ? "<h3>" +
                k +
                "</h3>" +
                e[k].map((v) => btn("detail", v.name, v.id)).join(" · ")
              : "",
          )
          .join(""),
    );
  }
  let muscleResults = [],
    muscle = null;
  function muscles() {
    return groupBox(
      "Muscle explorer",
      form("muscles", input("query", "Name or alias"), "Search") +
        muscleResults.map(muscleButton).join(" · ") +
        (muscle
          ? "<h3>" +
            esc(muscle.name) +
            "</h3>" +
            Object.entries(muscle)
              .filter(([k, v]) => v && k !== "id")
              .map(
                ([k, v]) =>
                  "<p>" +
                  esc(k) +
                  " · " +
                  esc(
                    Array.isArray(v)
                      ? v.map((x) => x.name || x).join(", ")
                      : typeof v === "object"
                        ? JSON.stringify(v)
                        : v,
                  ) +
                  "</p>",
              )
              .join("") +
            btn("target", "Find exercises", muscle.id)
          : ""),
    );
  }
  let logging,
    slot = 0;
  const split = () =>
    profile().split === "Upper / lower"
      ? ["Upper", "Lower"]
      : profile().split === "Push / pull / legs"
        ? ["Push", "Pull", "Legs"]
        : ["Full body"];
  const duration = () => +profile().minutes || 25;
  const capacity = () => Math.max(1, Math.floor((duration() - 8) / 4));
  const itemFor = (e, part) => ({
    ...pick(e),
    part,
    timed:
      /time|duration/i.test(e.trackingType || "") ||
      /plank|march|circle|stretch|hold/i.test(e.name),
  });
  function region(e) {
    return e.bodyPart === "Legs"
      ? "Legs"
      : e.force === "Pull" || /Back|Arms/.test(e.bodyPart)
        ? "Pull"
        : "Push";
  }
  function matchesPart(e, part) {
    return (
      part === "Full body" ||
      (part === "Upper"
        ? region(e) !== "Legs"
        : part === "Lower"
          ? region(e) === "Legs"
          : region(e) === part)
    );
  }
  async function generate() {
    safety();
    const profileData = profile();
    const goal = profileData.goal;
    const purpose = ["Flexibility", "Mobility", "Endurance"].includes(goal)
      ? {
          Flexibility: "Stretching",
          Mobility: "Mobility",
          Endurance: "Cardio",
        }[goal]
      : "Strength";
    let choices = starter;
    if (live()) {
      const params = {
        equipment: gear().join(","),
        limit: 50,
        sort: "popularity",
        purpose,
      };
      if (profileData.level === "Beginner") params.difficulty = "Beginner";
      choices = (await api("exercises/search", params)).results;
    }
    const pref = (profileData.likes || "")
      .toLowerCase()
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    const rank = (x) =>
      Number(pref.some((v) => x.name.toLowerCase().includes(v))) * 4 +
      Number(
        !["Bodyweight", "Calisthenics"].includes(goal) &&
          profileData.place === "Gym" &&
          x.equipment !== "Bodyweight",
      ) +
      Number(
        !live() && purpose !== "Strength" && /March|circle|slide/i.test(x.name),
      ) *
        2;
    choices = choices
      .filter(eligible)
      .filter(
        (e) =>
          !["Bodyweight", "Calisthenics"].includes(goal) ||
          e.equipment === "Bodyweight",
      )
      .sort((a, b) => rank(b) - rank(a));
    let plan = [];
    for (const part of split()) {
      const candidates = choices.filter((x) => matchesPart(x, part)),
        used = new Set();
      for (const e of candidates) {
        if (
          used.has(e.bodyPart) &&
          used.size <
            Math.min(3, new Set(candidates.map((v) => v.bodyPart)).size)
        )
          continue;
        const full = live() ? await api("exercises/{id}", { id: e.id }) : e;
        if (!eligible(full)) continue;
        plan.push(itemFor(full, part));
        used.add(e.bodyPart);
        if (
          plan.filter((x) => x.part === part).length >= Math.min(6, capacity())
        )
          break;
      }
      if (!plan.some((x) => x.part === part))
        throw Error(
          "No matching " +
            part +
            " exercises. Check equipment, exclusions or split.",
        );
    }
    data.plan = plan;
    slot = 0;
    data.started = day();
    view = "Workout";
    await save();
  }
  function workout() {
    const p = profile(),
      parts = split();
    const active = parts[slot] || parts[0];
    return (
      groupBox(
        "Your programme",
        !p.adult
          ? "<p>Before building a plan, set your goal, choose equipment and confirm your age in Settings.</p>" +
              btn("tab", "Set up my workout", "Settings", "primary")
          : `<p>${esc(p.goal || "Set your goal")} · ${duration()} min · ${esc(gear().join(", "))}</p>${btn("generate", "Build my plan", "", "primary")} ${btn("tab", "Preferences", "Settings")}`,
      ) +
      (data.plan.length
        ? groupBox(
            "Weekly rotation",
            Array.from(
              { length: +p.weeks || 1 },
              (_, w) =>
                "<p>Week " +
                (w + 1) +
                " · " +
                schedule()
                  .map(
                    (d, i) =>
                      ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][d] +
                      " " +
                      parts[(w * schedule().length + i) % parts.length],
                  )
                  .join(" · ") +
                "</p>",
            ).join("") +
              "<small>Rest or recover between scheduled sessions. Start gently and stop if you feel pain.</small>",
          ) +
          groupBox(
            "Workout",
            parts
              .map((k, i) => btn("slot", k, i, i === slot ? "primary" : ""))
              .join(" ") +
              "<p>Warm up with 5 minutes of easy movement. Keep the effort comfortable.</p>" +
              data.plan
                .map((e, i) =>
                  e.part !== active
                    ? ""
                    : `<div class="entry"><div class="row">${thumb(e)}<div>${btn("detail", e.name, e.id)}<small>${offline(e) ? esc(Guides.info(e.id).primary.map(Guides.pretty).join(" · ")) : "View technique & muscles"}</small><small>${esc(e.sets || 2)} sets × ${esc(e.reps || (e.timed ? 20 : p.goal === "Strength" ? 6 : 8))} ${e.timed ? "seconds" : "reps"} · ${esc(e.rest || 60)} s rest</small></div></div>
 <details><summary>Customise session</summary>${form("adjust", num("sets", "Sets", e.sets || 2, 1, 100) + num("reps", "Reps or seconds", e.reps || (e.timed ? 20 : p.goal === "Strength" ? 6 : 8), 1, 3600) + num("rest", "Rest · sec", e.rest || 60, 0, 600) + input("notes", "Notes", e.notes), "Apply").replace("<form ", '<form data-index="' + i + '" ')}${btn("up", "Move up", i)} · ${btn("down", "Move down", i)}</details><div class="row wrap">${btn("log", "Log set", e.id)} ${btn("swap", "Replace", i)} ${btn("remove", "Remove", i)}</div></div>`,
                )
                .join("") +
              "<p>Cool down for 3 minutes. If your last two sessions felt easy, try one extra repetition next time.</p>" +
              btn("complete", "Finish session", active, "primary") +
              " " +
              btn("duplicate", "Save a copy"),
          )
        : "") +
      groupBox(
        "Build manually",
        btn("tab", "Browse exercises", "Library") +
          (data.savedPlans || [])
            .map((x, i) => btn("restore", "Load " + x.title, i))
            .join(""),
      )
    );
  }
  function logForm() {
    return groupBox(
      logging.name,
      form(
        "record",
        num("sets", "Sets", logging.sets || 2, 1, 100, "required") +
          num(
            "reps",
            "Reps or seconds",
            logging.reps || 8,
            1,
            3600,
            "required",
          ) +
          num("kg", "External weight (kg)", 0, 0, 1000) +
          num("minutes", "Minutes", 5, 0, 600) +
          select("effort", "Effort", ["Moderate", "Easy", "Hard"]) +
          input("recovery", "Recovery notes") +
          consent(),
        "Save exercise",
      ),
    );
  }
  const metric = (v) =>
    v.units === "Imperial"
      ? {
          height: (+v.feet * 12 + Number(v.inches || 0)) * 2.54,
          weight: +v.weight * 0.45359237,
        }
      : { height: +v.height, weight: +v.weight };
  function estimate(v) {
    const { height, weight } = metric(v),
      age = +v.age;
    if (!(
      height >= 120 &&
      height <= 250 &&
      weight >= 35 &&
      weight <= 350 &&
      age >= 18 &&
      age <= 95
    ))
      throw Error(
        "Use age 18–95, height 120–250 cm (47.25–98.4 in) and weight 35–350 kg (77.2–771.6 lb).",
      );
    if (!Number.isInteger(age)) throw Error("Enter age in whole years.");
    const bmr =
      10 * weight + 6.25 * height - 5 * age + (v.gender === "male" ? 5 : -161);
    return {
      bmi: +(weight / (height / 100) ** 2).toFixed(1),
      bmr: Math.round(bmr),
      tdee: Math.round(
        bmr *
          {
            sedentary: 1.375,
            lightlyActive: 1.56,
            active: 1.64,
            veryActive: 1.82,
          }[v.activityLevel],
      ),
      ibw: +(
        (v.gender === "male" ? 50 : 45.5) +
        2.3 * (height / 2.54 - 60)
      ).toFixed(1),
    };
  }

  function macros(x, goal) {
    const [factor, p, c, f] = {
      Maintain: [1, 20, 50, 30],
      "Build muscle": [1.05, 25, 50, 25],
      Endurance: [1, 20, 55, 25],
      "Gradual loss": [0.95, 25, 45, 30],
    }[goal] || [1, 20, 50, 30];
    const kcal = Math.round(x.tdee * factor);
    return {
      goal,
      kcal,
      p,
      c,
      f,
      protein: Math.round((kcal * p) / 400),
      carbs: Math.round((kcal * c) / 400),
      fat: Math.round((kcal * f) / 900),
    };
  }
  function estimates(x) {
    const m = macros(x, x.goal || "Maintain");
    return (
      '<div class="results" role="status"><small>' +
      esc(x.source) +
      "</small><h3>Maintenance · " +
      x.tdee +
      " kcal/day</h3>" +
      metrics([
        ["BMI", x.bmi],
        ["BMR · kcal/day", x.bmr],
        ["TDEE · kcal/day", x.tdee],
        ["IBW · kg", x.ibw],
      ]) +
      "<h3>" +
      esc(m.goal) +
      " · " +
      m.kcal +
      ' kcal/day</h3><div class="macrobar" aria-hidden="true">' +
      [m.p, m.c, m.f]
        .map((n) => '<span class="pct' + n + '"></span>')
        .join("") +
      '</div><div class="macros">' +
      ["Protein", "Carbs", "Fat"]
        .map(
          (k, i) =>
            "<div><small>" +
            k +
            " · " +
            [m.p, m.c, m.f][i] +
            "%</small><b>" +
            [m.protein, m.carbs, m.fat][i] +
            " g</b></div>",
        )
        .join("") +
      "</div><small>Illustrative split for healthy adults. BMR estimates resting energy. IBW is a reference, not a target.</small></div>"
    );
  }
  async function gymEstimate(v) {
    const m = metric(v),
      height = Math.round(m.height),
      weight = Math.round(m.weight),
      gender = v.gender,
      age = +v.age;
    const values = {
      bmi: { height, weight },
      ibw: { height },
      bmr: { height, weight, gender, age },
      tdee: { height, weight, gender, age, activityLevel: v.activityLevel },
    };
    const result = await Promise.all(
      Object.entries(values).map(async ([k, params]) => {
        const r = await api("calculator/" + k, params);
        if (!Number.isFinite(r.result) || r.result <= 0)
          throw Error("Invalid calculator result");
        return [k, r.result];
      }),
    );
    return {
      ...Object.fromEntries(result),
      day: day(),
      source: "GymFit · local macro split",
      goal: v.goal,
    };
  }
  function preview(f, submit = false) {
    const v = Object.fromEntries(new FormData(f)),
      out = f.querySelector("#calcOutput");
    draft = v;
    computed = null;
    try {
      if (!v.age || !v.weight || !(v.units === "Imperial" ? v.feet : v.height))
        throw Error("Enter your age, height and weight.");
      if (
        v.units === "Imperial" &&
        (!Number.isInteger(+v.feet) || +v.inches < 0 || +v.inches >= 12)
      )
        throw Error("Use whole feet and 0 to 11.99 inches.");
      const x = estimate(v);
      if (!Object.values(x).every(Number.isFinite))
        throw Error("Check your inputs.");
      computed = { ...x, day: day(), goal: v.goal, source: "Local equations" };
      out.innerHTML = estimates(computed);
      return computed;
    } catch (e) {
      out.innerHTML = submit
        ? '<p role="alert">' + esc(e.message) + "</p>"
        : "";
      return null;
    }
  }
  function calculators() {
    const v = draft || data.measure || {},
      u = v.units || profile().units || "Metric";
    return (
      groupBox(
        view === "Nutrition" ? "Nutrition calculator" : "Body metrics",
        (config.gym
          ? "<small>Local preview. Calculate sends age, sex, activity, rounded height and weight to GymFit.</small>"
          : "<small>Adult estimates · local equations</small>") +
          form(
            "calc",
            select("units", "Units", ["Metric", "Imperial"], u) +
              select("gender", "Formula sex", ["female", "male"], v.gender) +
              num("age", "Age", v.age, 18, 95, "required") +
              '<div class="wide" id="metric" ' +
              (u === "Imperial" ? "hidden" : "") +
              ">" +
              num(
                "height",
                "Height · cm",
                v.height,
                120,
                250,
                u === "Metric" ? "required" : "disabled",
              ) +
              '</div><div class="wide" id="imperial" ' +
              (u === "Metric" ? "hidden" : "") +
              ">" +
              num(
                "feet",
                "Feet",
                v.feet,
                3,
                8,
                u === "Imperial" ? "required" : "disabled",
              ) +
              num(
                "inches",
                "Inches",
                v.inches,
                0,
                11.99,
                u === "Imperial" ? "" : "disabled",
              ) +
              "</div>" +
              num(
                "weight",
                "Weight · " + (u === "Metric" ? "kg" : "lb"),
                v.weight,
                1,
                800,
                "required",
              ) +
              select(
                "activityLevel",
                "Activity",
                ["sedentary", "lightlyActive", "active", "veryActive"],
                v.activityLevel,
              ) +
              select(
                "goal",
                "Fitness goal",
                ["Maintain", "Build muscle", "Endurance", "Gradual loss"],
                v.goal,
              ) +
              '<div class="wide" id="calcOutput" aria-live="polite">' +
              (computed ? estimates(computed) : "") +
              "</div>" +
              tick("adult", "Save to my training history", false),
            "Calculate estimates",
          ),
      ) +
      groupBox(
        "History",
        data.history
          .slice(-8)
          .reverse()
          .map(
            (x) =>
              "<p>" +
              esc(x.day) +
              " · BMI " +
              esc(x.bmi) +
              " · " +
              esc(x.tdee) +
              " kcal/day</p>",
          )
          .join("") || "No calculations yet.",
      )
    );
  }
  function nutrition() {
    const today = recent(data.meals, 1),
      week = recent(data.meals, 7),
      r = computed || latest();
    const total = sum(today, (m) => m.kcal);
    return (
      calculators() +
      groupBox(
        "Today’s food log",
        metrics([
          ["kcal", total],
          ["Protein · g", sum(today, (x) => x.protein)],
          ["Carbs · g", sum(today, (x) => x.carbs)],
          ["Fat · g", sum(today, (x) => x.fat)],
        ]) +
          (r.tdee
            ? `<p>Logged against maintenance · ${r.tdee} kcal</p><progress max="${r.tdee}" value="${total}"></progress>`
            : "") +
          today
            .map((x) => "<p>" + esc(x.name) + " · " + esc(x.kcal) + " kcal</p>")
            .join(""),
      ) +
      groupBox(
        "Add a meal",
        form(
          "meal",
          input("name", "Meal", "", "text", 'required maxlength="90"') +
            num("kcal", "Energy · kcal", "", 0, 10000, "required") +
            ["protein", "carbs", "fat"]
              .map((k) => num(k, k + " · g", 0))
              .join("") +
            consent(),
          "Log meal",
        ),
      ) +
      groupBox(
        "Last seven days",
        metrics([
          ["Meals", week.length],
          ["Total kcal", sum(week, (m) => m.kcal)],
          ["Protein · g", sum(week, (m) => m.protein)],
        ]),
      )
    );
  }
  function progress() {
    const week = recent(data.logs, 7),
      days7 = new Set(recent([...data.logs, ...data.done], 7).map((x) => x.day))
        .size,
      days30 = new Set(
        recent([...data.logs, ...data.done], 30).map((x) => x.day),
      ).size;
    const best = new Map();
    for (const l of data.logs)
      best.set(l.name, Math.max(+l.kg, best.get(l.name) || 0));
    return (
      groupBox(
        "Consistency",
        metrics([
          ["Days · 7d", days7],
          ["Days · 30d", days30],
          ["Sessions", data.done.length],
          ["Minutes · 7d", sum(week, (x) => x.minutes)],
        ]) +
          "<p>Seven-day external volume · " +
          sum(week, (x) => x.sets * x.reps * x.kg).toFixed(1) +
          ' kg</p><progress max="' +
          schedule().length +
          '" value="' +
          days7 +
          '"></progress><small>Training days against weekly goal</small>' +
          (data.logs.length
            ? "<p>" +
              (data.logs.at(-1).effort === "Hard"
                ? "Prioritise recovery before adding volume."
                : "Repeat at a comfortable effort and review how it feels.") +
              "</p>"
            : ""),
      ) +
      groupBox(
        "Personal records",
        Array.from(
          best,
          ([k, v]) => "<p>" + esc(k) + " · " + v + " kg</p>",
        ).join("") || "No records yet.",
      ) +
      groupBox(
        "Weight history",
        data.weights
          .slice(-10)
          .map(
            (w) =>
              `<div class="entry">${esc(w.day)} · ${esc(w.kg)} kg · ${esc(w.waist || "—")} cm<progress value="${Number(w.kg)}" max="${Math.max(...data.weights.map((v) => +v.kg))}"></progress>${w.photo ? `<img class="photo" alt="Private check-in" src="${esc(w.photo)}">` : ""}</div>`,
          )
          .join("") +
          form(
            "weight",
            num("kg", "Weight · kg", "", 1, 500, "required") +
              num("waist", "Waist · cm", "", 1, 300) +
              input(
                "photo",
                "Optional private progress photo",
                "",
                "file",
                'accept="image/jpeg,image/png,image/webp"',
              ) +
              tick("permission", "I consent to saving this photo privately.") +
              consent(),
            "Save check-in",
          ),
      ) +
      groupBox(
        "Training log",
        data.logs
          .slice(-30)
          .reverse()
          .map(
            (l) =>
              "<p>" +
              esc(
                [
                  l.day,
                  l.name,
                  l.sets + " × " + l.reps,
                  l.kg + " kg",
                  l.effort,
                  l.recovery,
                ].join(" · "),
              ) +
              "</p>",
          )
          .join("") || "No sessions yet.",
      )
    );
  }
  function coach() {
    if (!personal && !config.ai)
      return groupBox(
        "Connect your coach",
        "<p>OpenAI API access is optional and may incur charges. Your key stays in this tab’s memory until you disconnect or reload. Questions and recent chat go directly to OpenAI.</p>" +
          form(
            "key",
            input(
              "token",
              "OpenAI API key",
              "",
              "password",
              'required autocomplete="off" placeholder="sk-…"',
            ) +
              tick(
                "adult",
                "I am an adult and agree to send my coach messages to OpenAI.",
                false,
                true,
              ),
            "Connect",
          ),
      );
    return groupBox(
      "Training coach",
      (personal
        ? btn("disconnect", "Disconnect")
        : "<p>Enable coach personalisation under Settings.</p>") +
        data.chat
          .slice(-6)
          .map(
            (m) =>
              `<div class="bubble ${m.me ? "mine" : ""}">${esc(m.text)}</div>`,
          )
          .join("") +
        (cards.length ? exercises(cards) : "") +
        form(
          "chat",
          input(
            "message",
            "Ask about training",
            reply,
            "text",
            'required maxlength="800"',
          ),
          "Send",
        ),
    );
  }
  async function chat(message) {
    const p = profile();
    let text = "";
    cards = [];
    if (/injur|pain|pregnan|medical|hurt|dizzy/i.test(message))
      text =
        "Stop if you feel pain or feel unwell. Consult a qualified healthcare professional before continuing.";
    else if (personal) {
      const r = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + personal,
        },
        redirect: "error",
        signal: AbortSignal.timeout(30000),
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          store: false,
          max_output_tokens: 700,
          instructions:
            "General fitness coaching for healthy adults only. Do not diagnose or prescribe medical treatment or calorie restriction. Refer pain or injury to a clinician.",
          input: [
            ...data.chat.slice(-6).map((m) => ({
              role: m.me ? "user" : "assistant",
              content: m.text,
            })),
            { role: "user", content: message },
          ],
        }),
      });
      if (!r.ok)
        throw Error(
          "Coach request failed. Check API access and billing or disconnect to change the key.",
        );
      text = (await r.json()).output
        ?.flatMap((x) => x.content || [])
        .map((x) => x.text)
        .filter(Boolean)
        .join(" ");
      if (!text) throw Error("No answer returned.");
    } else if (config.ai && p.ai) {
      safety();
      const context = {
        goal: p.goal,
        days: p.days,
        level: p.level,
        gear: p.gear,
        avoid: p.avoid,
        minutes: p.minutes,
        language: p.language,
        history: data.chat.slice(-5),
      };
      const r = await request("fit/coach", { message, context, consent: true });
      text = r.text;
      cards = r.cards || [];
    } else {
      throw Error("Enable AI personalisation in Settings first.");
    }
    data.chat.push({ me: true, text: message }, { text });
    data.chat = data.chat.slice(-30);
    reply = "";
    await save();
  }
  function admin() {
    if (!config.admin) return "";
    const a = adminInfo;
    return groupBox(
      "Provider usage",
      btn("admin", "Check connections") +
        (a
          ? "<p>" +
            ["gym", "ai"]
              .map((k) => btn("flag", (a[k] ? "Pause " : "Enable ") + k, k))
              .join(" · ") +
            "</p><pre>" +
            esc(
              JSON.stringify(
                {
                  gymfit: a.usage,
                  usage: a.totals,
                  errors: a.errors,
                  history: a.history,
                },
                null,
                2,
              ),
            ) +
            "</pre>"
          : ""),
    );
  }
  const tabs = {
    Overview: overview,
    Workout: workout,
    Library: library,
    Calculators: calculators,
    Nutrition: nutrition,
    Progress: progress,
    Coach: coach,
    Settings: settings,
  };
  function draw() {
    if (page !== "Train") return;
    const fn =
      tabs[view] ||
      { Detail: detail, Record: logForm, Muscles: muscles, Admin: admin }[view];
    $("main").innerHTML =
      `<div class="train"><div class="row title"><h1>Train</h1>${btn("tab", "Settings", "Settings")}</div><div class="tools tabs">${Object.keys(
        tabs,
      )
        .filter((k) => k !== "Settings")
        .concat(config.admin ? ["Admin"] : [])
        .map((k) =>
          btn(
            "tab",
            k,
            k,
            view === k ||
              (k === "Library" &&
                current &&
                ![
                  "Overview",
                  "Workout",
                  "Calculators",
                  "Nutrition",
                  "Progress",
                  "Coach",
                  "Settings",
                ].includes(view))
              ? "active"
              : "",
          ),
        )
        .join(
          "",
        )}</div>${fn()}<small>General adult fitness information. Stop if you feel pain or become unwell. Consult a professional if you have health concerns.</small><p><a href="https://www.gymfit-api.com" rel="noopener" target="_blank">Exercise data by GymFit (gymfit-api.com)</a></p></div>`;
    lazyMaps($("main"));
  }
  function lazyMaps(root) {
    if (!config.gym) return;
    const io = new IntersectionObserver((entries) => {
      for (const el of entries)
        if (el.isIntersecting) {
          const img = el.target,
            id = img.dataset.heat;
          io.unobserve(img);
          if (!heat.has(id) || heat.get(id).expires < Date.now())
            heat.set(id, {
              expires: Date.now() + 3600000,
              result: api("exercises/{id}/heatmap", {
                id,
                view: "both",
                target: "A78BFA",
                secondary: "F59E0B",
                base: "64748B",
                body: "E2E8F0",
                outline: "334155",
              }),
            });
          heat
            .get(id)
            .result.then((r) => (img.src = r.image))
            .catch(() => {
              heat.delete(id);
              img.replaceWith(
                document.createTextNode(
                  "Muscle illustration unavailable. Check the listed muscles below.",
                ),
              );
            });
        }
    });
    root.querySelectorAll("[data-heat]").forEach((img) => io.observe(img));
  }
  async function command(op, arg) {
    switch (op) {
      case "disconnect":
        personal = "";
        reply = "";
        break;
      case "clearSearch":
        filters = {};
        results = null;
        offset = 0;
        selectedRegion = "";
        return search();
      case "region":
        selectedRegion = arg;
        offset = 0;
        view = "Library";
        filters = live() ? { muscle: Guides.pretty(arg) } : { query: arg };
        return search();
      case "zoom": {
        const d = $("modal"),
          img = document.querySelector(
            ".train #map img,.train .bodymap:not(.mini)",
          );
        if (!img) return toast("Open the diagram first.");
        d.innerHTML = '<button data-act="close">Close</button>';
        d.classList.add("large");
        d.onclose = () => d.classList.remove("large");
        const copy = img.cloneNode(true);
        d.append(copy);
        copy.onclick = () => copy.classList.toggle("magnified");
        d.showModal();
        return;
      }
      case "shareMove":
        await navigator.clipboard.writeText(
          location.href.split("#")[0] + "#exercise=" + encodeURIComponent(arg),
        );
        toast("Link copied");
        return;
      case "compare":
        if (compare.includes(arg)) compare = compare.filter((x) => x !== arg);
        else if (compare.length < 3) compare.push(arg);
        else throw Error("Compare up to three exercises.");
        if (compare.length >= 2) return command("comparison");
        break;
      case "comparison": {
        const moves = await Promise.all(
          compare.map((id) =>
            id.startsWith("local-")
              ? { ...find(id), ...Guides.info(id) }
              : api("exercises/{id}", { id }),
          ),
        );
        const d = $("modal");
        d.innerHTML =
          '<button data-act="close">Close</button><div class="compareGrid">' +
          moves
            .map((e) =>
              groupBox(
                e.name,
                (offline(e)
                  ? Guides.guide(e.id)
                  : '<img class="anatomy" alt="Muscle map" data-heat="' +
                    esc(e.id) +
                    '">') +
                  "<p>" +
                  esc(
                    [
                      e.bodyPart,
                      e.equipment,
                      e.difficulty,
                      e.type,
                      e.family?.label,
                      ...(e.primaryGroups || []),
                      ...(e.secondaryGroups || []),
                    ]
                      .filter(Boolean)
                      .join(" · "),
                  ) +
                  "</p>" +
                  [
                    ...(e.instructions || []),
                    ...(e.tips || []),
                    ...(e.mistakes || []),
                  ]
                    .map((v) => "<p>" + esc(v.description || v) + "</p>")
                    .join(""),
              ),
            )
            .join("") +
          "</div>";
        d.classList.add("large");
        d.onclose = () => d.classList.remove("large");
        d.showModal();
        lazyMaps(d);
        return;
      }
      case "up":
      case "down": {
        const i = +arg,
          j = i + (op === "up" ? -1 : 1);
        if (data.plan[j]?.part === data.plan[i].part) {
          [data.plan[i], data.plan[j]] = [data.plan[j], data.plan[i]];
          await save();
        }
        break;
      }
      case "duplicate":
        data.savedPlans ??= [];
        data.savedPlans.push({
          title: "Routine " + (data.savedPlans.length + 1),
          items: structuredClone(data.plan),
        });
        await save();
        toast("Routine copied");
        break;
      case "restore":
        data.plan = structuredClone(data.savedPlans[+arg].items);
        await save();
        break;
      case "tab":
        document.title = arg + " · Gym Mates";
        view = arg;
        replace = -1;
        if (arg === "Library" && !results) return search();
        break;
      case "theme":
        theme();
        return;
      case "source":
        local = !local;
        results = null;
        filters = {};
        offset = 0;
        return search();
      case "generate":
        await generate();
        break;
      case "options": {
        await Promise.all(
          ["equipment", "categories", "families", "muscle-groups"].map(
            async (k) => {
              const a = await api(k);
              group[k] = a
                .map((x) =>
                  typeof x === "string"
                    ? x
                    : x.value || x.id || x.name || x.label,
                )
                .filter(Boolean);
            },
          ),
        );
        $("filters").open = true;
        for (const k of Object.keys(group)) {
          const name =
            {
              families: "family",
              categories: "category",
              "muscle-groups": "muscleGroup",
            }[k] || k;
          const el = document.querySelector('#filters [name="' + name + '"]');
          for (const v of group[k])
            if (!Array.from(el.options).some((o) => o.value === v))
              el.add(new Option(v, v));
        }
        return;
      }
      case "suggest":
        filters.query = arg;
        offset = 0;
        return search();
      case "next":
        return search(true);
      case "slot":
        slot = +arg;
        break;
      case "log":
        logging = data.plan.find((e) => e.id === arg) || find(arg);
        view = "Record";
        break;
      case "ask":
        reply = "Tell me about " + arg;
        view = "Coach";
        break;
      case "muscle":
        muscle = await api("muscles/{id}", { id: arg });
        view = "Muscles";
        break;
      case "target":
        filters = { muscle: arg };
        offset = 0;
        view = "Library";
        return search();
      case "detail": {
        current = arg.startsWith("local-")
          ? { ...find(arg), ...Guides.info(arg) }
          : await api("exercises/{id}", { id: arg });
        data.recent = [
          pick(current),
          ...data.recent.filter((x) => x.id !== arg),
        ].slice(0, 5);
        view = "Detail";
        document.title = current.name + " · Gym Mates";
        await save();
        break;
      }
      case "fav":
        data.favs = data.favs.some((x) => x.id === arg)
          ? data.favs.filter((x) => x.id !== arg)
          : [...data.favs, pick(find(arg))];
        await save();
        break;
      case "add": {
        safety();
        const e = arg.startsWith("local-")
          ? find(arg)
          : await api("exercises/{id}", { id: arg });
        if (data.plan.some((x, i) => x.id === e.id && i !== replace))
          throw Error("Already in your plan.");
        if (!eligible(e))
          throw Error(
            "This conflicts with your equipment, experience or exclusions. Review Settings.",
          );
        const part =
          replace >= 0 ? data.plan[replace].part : split()[slot] || split()[0];
        if (!matchesPart(e, part)) throw Error("Choose a movement for " + part);
        if (replace >= 0) data.plan[replace] = itemFor(e, part);
        else {
          if (data.plan.filter((x) => x.part === part).length >= capacity())
            throw Error("Session full. Replace an exercise or increase time.");
          data.plan.push(itemFor(e, part));
        }
        replace = -1;
        view = "Workout";
        await save();
        break;
      }
      case "remove":
        data.plan.splice(+arg, 1);
        await save();
        break;
      case "cancel":
        replace = -1;
        view = "Workout";
        break;
      case "swap":
      case "alternatives": {
        replace = op === "swap" ? +arg : -1;
        const id = replace >= 0 ? data.plan[replace].id : arg;
        const items = id.startsWith("local-")
          ? starter
          : await api("exercises/{id}/alternatives", { id, limit: 12 });
        pool = items.filter(
          (e) =>
            e.id !== id &&
            !data.plan.some((x) => x.id === e.id) &&
            eligible(e) &&
            (replace < 0 || matchesPart(e, data.plan[replace].part)),
        );
        results = { total: pool.length };
        offset = 0;
        view = "Library";
        break;
      }
      case "complete":
        if (!data.plan.some((e) => e.part === arg))
          throw Error("Add an exercise first.");
        if (data.done.some((x) => x.day === day() && x.part === arg))
          throw Error("This session is already recorded for today.");
        data.done.push({ day: day(), part: arg });
        await save();
        toast("Session recorded");
        view = "Progress";
        break;
      case "export": {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(data, null, 2)], {
            type: "application/json",
          }),
        );
        a.download = "gym-mates-journal.json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        return;
      }
      case "erase":
        if (confirm("Permanently erase your private training journal?")) {
          if (demo) localStorage.removeItem(storage);
          else await request("fit/erase", { owner });
          reset();
          return open();
        }
        return;
      case "admin":
      case "flag":
        adminInfo = await request(
          "fit/admin",
          op === "flag"
            ? { service: arg, active: !adminInfo[arg] }
            : { history: true },
        );
        break;
    }
    draw();
    if (!["fav", "slot"].includes(op)) window.scrollTo(0, 0);
  }
  async function submit(f) {
    const v = Object.fromEntries(new FormData(f));
    switch (f.dataset.training) {
      case "key": {
        const key = v.token.trim();
        f.reset();
        if (!/^sk-[\w-]{10,}$/.test(key))
          throw Error("Check your OpenAI API key.");
        const result = await fetch(
          "https://api.openai.com/v1/models/gpt-4.1-mini",
          {
            headers: { Authorization: "Bearer " + key },
            redirect: "error",
            signal: AbortSignal.timeout(12000),
          },
        );
        if (!result.ok)
          throw Error(
            "Could not verify access to the coach model. Check your API key and permissions.",
          );
        personal = key;
        draw();
        return;
      }
      case "adjust":
        Object.assign(data.plan[+f.dataset.index], v);
        break;
      case "search":
        filters = Object.fromEntries(Object.entries(v).filter(([k, x]) => x));
        offset = 0;
        return search();
      case "settings":
        if (
          data.plan.length &&
          confirm("Apply new preferences and clear the current routine?") ===
            false
        )
          return;
        data.profile = v;
        data.plan = [];
        replace = -1;
        slot = 0;
        view = "Overview";
        break;
      case "chat":
        await chat(v.message);
        draw();
        return;
      case "muscles":
        muscleResults = (await api("muscles/search", { query: v.query }))
          .results;
        muscle = null;
        break;
      case "map": {
        const r = await api("exercises/{id}/heatmap", { id: current.id, ...v });
        const img = new Image();
        img.src = r.image;
        img.alt = "Target and secondary muscle map";
        img.className = "anatomy";
        $("map")?.replaceChildren(img);
        const legend = document.querySelector("#map + .legend");
        if (legend) {
          legend.style.setProperty("--leaf", v.target);
          legend.style.setProperty("--leaf2", v.secondary);
        }
        return;
      }
      case "record":
        data.logs.push({ ...pick(logging), ...v, day: day() });
        view = "Progress";
        break;
      case "weight": {
        const file = v.photo;
        delete v.photo;
        if (file.size) {
          if (!v.permission) throw Error("Confirm photo storage first.");
          validate(file);
          v.photo = await thumbnail(file);
        }
        data.weights.push({ ...v, day: day() });
        break;
      }
      case "meal":
        data.meals.push({ ...v, day: day() });
        break;
      case "calc":
        {
          let x = preview(f, true);
          const out = f.querySelector("#calcOutput");
          if (x && config.gym) {
            const submitted = owner;
            out.innerHTML = '<p role="status">Calculating with GymFit…</p>';
            f.querySelectorAll("input,select").forEach(
              (el) => (el.disabled = true),
            );
            try {
              x = await gymEstimate(v);
            } catch (e) {
              x.source = "GymFit unavailable · local equations";
            } finally {
              f.querySelectorAll("input,select").forEach(
                (el) => (el.disabled = !!el.closest("[hidden]")),
              );
            }
            if (owner !== submitted || !f.isConnected) return;
            computed = x;
            out.innerHTML = estimates(x);
          }
          if (x && v.adult) {
            data.history.push(x);
            data.measure = v;
            await save();
          }
          if (x) {
            draw();
            if (v.adult)
              $("calcOutput").insertAdjacentHTML(
                "beforeend",
                "<small>Added to history</small>",
              );
          }
          document
            .getElementById("calcOutput")
            ?.scrollIntoView({ block: "center" });
        }
        return;
    }
    await save();
    draw();
    window.scrollTo(0, 0);
  }
  let busy = false;
  async function run(fn, b) {
    if (busy) return toast("Please wait for the current action to finish.");
    busy = true;
    if (b) b.disabled = true;
    document.body.classList.add("working");
    const backup = structuredClone(data);
    const who = owner;
    try {
      await fn();
    } catch (e) {
      if (owner === who) data = backup;
      const formEl = b?.form;
      if (formEl) {
        let msg = formEl.querySelector("[role=alert]");
        if (!msg) {
          msg = document.createElement("p");
          msg.className = "wide";
          msg.role = "alert";
          formEl.prepend(msg);
        }
        msg.textContent = e.message;
        msg.scrollIntoView({ block: "center" });
      }
      toast(e.message);
    } finally {
      document.body.classList.remove("working");
      busy = false;
      if (b) b.disabled = false;
      if (owner !== who && owner === "") reset();
    }
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-fit]");
    if (b) run(() => command(b.dataset.fit, b.dataset.arg), b);
  });
  document.addEventListener(
    "submit",
    (e) => {
      const f = e.target;
      if (!f.dataset.training) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      run(() => submit(f), f.querySelector("button.primary"));
    },
    true,
  );
  document.addEventListener("change", (e) => {
    if (!e.target.matches("[data-training=calc] [name=units]")) return;
    const f = e.target.form.elements,
      imperial = f.units.value === "Imperial";
    f.height.disabled = imperial;
    f.height.required = !imperial;
    f.feet.disabled = f.inches.disabled = !imperial;
    f.feet.required = imperial;
    $("metric").hidden = imperial;
    $("imperial").hidden = !imperial;
    if (f.weight.value)
      f.weight.value = (
        f.weight.value * (imperial ? 1 / 0.45359237 : 0.45359237)
      ).toFixed(2);
    if (imperial && f.height.value) {
      const inches = +f.height.value / 2.54;
      f.feet.value = Math.floor(inches / 12);
      f.inches.value = (inches % 12).toFixed(2);
    }
    if (!imperial && f.feet.value)
      f.height.value = ((+f.feet.value * 12 + +f.inches.value) * 2.54).toFixed(
        2,
      );
    f.weight.parentElement.firstChild.textContent = imperial
      ? "Weight · lb"
      : "Weight · kg";
    preview(e.target.form);
  });
  document.addEventListener("input", (e) => {
    if (
      e.target.closest("[data-training=calc]") &&
      !["adult", "units"].includes(e.target.name)
    )
      preview(e.target.form);
    if (!e.target.matches("[data-training=search] [name=query]")) return;
    clearTimeout(suggestTimer);
    const q = e.target.value;
    if (q.length < 2) return;
    suggestTimer = setTimeout(async () => {
      try {
        const options = live()
          ? (await api("exercises/suggest", { q })).results
          : starter.filter((e) =>
              e.name.toLowerCase().includes(q.toLowerCase()),
            );
        if ($("options") && e.target.value === q)
          $("options").innerHTML = options
            .map((x) => '<option value="' + esc(x.name) + '"></option>')
            .join("");
      } catch {}
    }, 450);
  });
  return {
    open,
    reset,
    home() {
      view = "Overview";
      replace = -1;
    },
    metric,
    estimate,
    macros,
  };
})();
