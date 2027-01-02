(() => {
  const db = window.tradzyraSupabase;
  if (!db) return;

  const elements = [...document.querySelectorAll("[data-feature]")];
  if (!elements.length) return;

  db.from("tz_site_settings")
    .select("key,value")
    .then(({ data, error }) => {
      if (error || !Array.isArray(data)) return;
      const settings = new Map(data.map(row => [row.key, row.value]));
      for (const element of elements) {
        const value = settings.get("feature_" + element.dataset.feature);
        if (value && value.enabled === false && value.owner_confirmed === true) { element.hidden = true; element.style.display = "none"; }
      }
    })
    .catch(() => {
      // Feature controls fail open: a settings outage must not hide the platform.
    });
})();
