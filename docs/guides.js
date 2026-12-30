const Guides = (() => {
  const rows = [
    [
      "quadriceps gluteal",
      "hamstring calves abs",
      "Stand with your feet about shoulder-width apart. Turn your toes out slightly if comfortable.|Bend at your knees and hips together. Sit back and down, keeping your heels grounded.|Pause at a comfortable depth with knees tracking in line with your toes.|Push through the whole foot and stand tall.",
      "Try sitting back towards a chair for a shallow first rep.",
      "Avoid letting your heels lift or knees collapse inward.",
    ],
    [
      "chest triceps",
      "front-deltoids abs",
      "Place your hands on a wall at shoulder height, slightly wider than your shoulders.|Step back and make a straight line from head to heels.|Bend your elbows to bring your chest towards the wall, then press back.",
      "Move closer to make it easier.",
      "Keep your hips from sagging.",
    ],
    [
      "gluteal",
      "hamstring abs",
      "Lie on your back, knees bent, feet flat and hip-width apart.|Brace gently and press through your feet to lift your hips.|Pause when your shoulders, hips and knees line up. Lower slowly.",
      "Keep your ribs down.",
      "Avoid arching at the top.",
    ],
    [
      "abs lower-back",
      "gluteal upper-back",
      "Start on hands and knees with a level back.|Reach one arm forward and the opposite leg back.|Pause without twisting, then return and switch sides.",
      "Start with one limb at a time.",
      "Avoid tipping your pelvis.",
    ],
    [
      "calves",
      "left-soleus right-soleus",
      "Stand near a stable support with feet parallel.|Lift your heels gradually, keeping pressure even.|Pause, then lower both heels under control.",
      "Use a wall for balance.",
      "Avoid rolling to the outside of your feet.",
    ],
    [
      "front-deltoids back-deltoids",
      "trapezius",
      "Stand tall with arms relaxed.|Lift your arms out comfortably and trace small circles.|Reverse the direction and lower your arms.",
      "Keep the circles gentle.",
      "Do not force your range.",
    ],
    [
      "quadriceps",
      "abs calves",
      "Stand tall beside a support.|Raise one knee comfortably, then lower the foot softly.|Alternate sides with a relaxed arm swing.",
      "Keep the pace easy.",
      "Avoid leaning backwards.",
    ],
    [
      "upper-back",
      "front-deltoids trapezius",
      "Stand facing a wall, forearms on the surface.|Slide the arms up, keeping your ribs steady.|Pause at a comfortable height and return.",
      "Keep your neck relaxed.",
      "Avoid arching the lower back.",
    ],
    [
      "chest triceps",
      "front-deltoids",
      "Lie on your back with knees bent, light weights beside your chest and forearms upright.|Press the weights above your chest without locking the elbows.|Lower until your upper arms gently touch the floor.",
      "Keep wrists above elbows.",
      "Avoid bouncing off the floor.",
    ],
    [
      "upper-back",
      "biceps back-deltoids",
      "Brace one hand on a stable support and hinge forward.|Draw the opposite elbow towards the hip with a light weight.|Lower slowly. Complete both sides.",
      "Keep the torso still.",
      "Avoid rotating to lift the weight.",
    ],
    [
      "biceps",
      "forearm",
      "Hold light dumbbells at your sides, palms forward.|Bend the elbows, bringing the weights towards your shoulders.|Lower to the start slowly.",
      "Keep upper arms close to the torso.",
      "Avoid using momentum.",
    ],
    [
      "quadriceps gluteal",
      "hamstring",
      "Sit near the front of a stable chair with feet flat.|Lean slightly forward and press through your feet to stand.|Reach the hips back, bend the knees and sit gently.",
      "Keep the chair against a wall.",
      "Avoid dropping into the seat.",
    ],
    [
      "quadriceps gluteal",
      "hamstring calves abs",
      "Stand with your feet shoulder-width apart and your weight evenly distributed.|Place fingertips lightly behind your ears. Keep your neck relaxed and gaze forward.|Bend your hips and knees together, keeping heels down and knees aligned with your toes.|Stand up smoothly, keeping your hands light and chest lifted.",
      "Start with a shallow squat.",
      "Do not pull on your head or force your elbows back.",
    ],
  ];
  function info(id) {
    const [a, b, steps, tip, mistake] = rows[Number(id.split("-")[1])];
    return {
      primary: a.split(" "),
      secondary: b.split(" "),
      instructions: steps.split("|"),
      tips: [tip],
      mistakes: [mistake],
    };
  }
  const pretty = (k) =>
    ({
      gluteal: "Glutes",
      abs: "Abdominals",
      hamstring: "Hamstrings",
      "left-soleus": "Soleus",
      "right-soleus": "Soleus",
    })[k] || k.replaceAll("-", " ");
  function diagram(
    primary = [],
    secondary = [],
    mini = false,
    explore = false,
  ) {
    return (
      '<div class="bodymap ' +
      (mini ? "mini" : "") +
      '">' +
      bodyAreas
        .map(
          (side, i) =>
            `<svg viewBox="0 0 100 203" role="img" aria-label="${i ? "Back" : "Front"} muscle diagram">${side.map(({ muscle: m, svgPoints }) => `<g class="${primary.includes(m) ? "target" : secondary.includes(m) ? "assist" : ""}" ${explore && !["head", "knees"].includes(m) ? 'data-fit="region" data-arg="' + m + '" tabindex="0" role="button" aria-label="' + pretty(m) + '"' : ""}><title>${pretty(m)}</title>${svgPoints.map((x) => '<polygon points="' + x + '"/>').join("")}</g>`).join("")}</svg>`,
        )
        .join("") +
      "</div>"
    );
  }
  function guide(id, small = false) {
    const d = info(id);
    return (
      diagram(d.primary, d.secondary, small, !small) +
      (small
        ? ""
        : '<div class="legend"><b>Primary</b> ' +
          d.primary.map(pretty).join(", ") +
          "<br><b>Secondary</b> " +
          [...new Set(d.secondary.map(pretty))].join(", ") +
          "</div>")
    );
  }
  function squat(prisoner = false) {
    return `<figure class="squat"><svg viewBox="0 0 340 133" aria-label="Squat shown standing, sitting back and returning to standing" role="img"><path d="M8 116H332" stroke="currentColor" opacity=".2"/>${[46, 168, 286].map((x, i) => `<g transform="translate(${x} 0)" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${i === 1 ? "M-13 48L-27 79L7 82L-2 112H14" : "M0 31L-3 68L0 90L-1 112H15"}" stroke="currentColor" stroke-width="9"/><circle cx="${i === 1 ? -8 : 1}" cy="${i === 1 ? 33 : 16}" r="10" fill="currentColor"/><path d="${prisoner ? (i === 1 ? "M-13 48L11 43L-9 32M-27 79L7 82L-2 112" : "M0 35L21 34L0 16M-3 68L0 90L-1 112") : i === 1 ? "M-13 48L30 49M-27 79L7 82L-2 112" : "M0 35L6 70M-3 68L0 90L-1 112"}" stroke="var(--red)" stroke-width="7"/></g>`).join("")}</svg><figcaption>1 · Stand tall　　　 2 · Sit back　　　 3 · Rise</figcaption></figure>`;
  }
  document.addEventListener("keydown", (e) => {
    if (e.target.matches("g[data-fit]") && ["Enter", " "].includes(e.key)) {
      e.preventDefault();
      e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }
  });
  return { info, diagram, guide, pretty, squat };
})();
