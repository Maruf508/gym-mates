(() => {
  const valid = (lat, lon) =>
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180;
  const dist = (a, b) => {
    const rad = Math.PI / 180;
    return (
      12742000 *
      Math.asin(
        Math.min(
          1,
          Math.sqrt(
            Math.sin(((a.lat - b.lat) * rad) / 2) ** 2 +
              Math.cos(a.lat * rad) *
                Math.cos(b.lat * rad) *
                Math.sin(((a.lon - b.lon) * rad) / 2) ** 2,
          ),
        ),
      )
    );
  };
  const normal = (v) =>
    String(v || "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]/gu, "");
  globalThis.Geo = { valid, dist, normal };
})();
