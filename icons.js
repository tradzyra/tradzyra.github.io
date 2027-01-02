(() => {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const iconPaths = {
    candles: '<path d="M5 3v18M3 7h4v6H3zM12 2v20m-2-14h4v8h-4zM19 4v16m-2-10h4v5h-4z"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
    book: '<path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H20v17H5.5A2.5 2.5 0 0 1 3 17.5z"/><path d="M3 17.5A2.5 2.5 0 0 1 5.5 15H20M8 7h8M8 10h6"/>',
    chart: '<path d="M4 19V5m0 14h17"/><path d="m7 15 4-5 3 2 5-7"/>',
    trending: '<path d="m3 17 6-6 4 3 8-9"/><path d="M15 5h6v6"/>',
    "trending-up": '<path d="m3 17 6-6 4 3 8-9"/><path d="M15 5h6v6"/',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/>',
    scan: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><circle cx="12" cy="12" r="4"/><path d="M12 10v4M10 12h4"/>',
    calculator: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h2M14 11h2M8 15h2M14 15h2M8 18h2M14 18h2"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    wallet: '<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 8h18M16 14h2"/>',
    notebook: '<path d="M6 3h14v18H6zM3 6h3M3 10h3M3 14h3M3 18h3"/><path d="M10 8h6M10 12h6"/>',
    star: '<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"/>',
    shield: '<path d="M12 3 20 6v5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-3Z"/><path d="m9 12 2 2 4-4"/>',
    "layout-dashboard": '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
    "candlestick-chart": '<path d="M5 3v18M3 7h4v6H3zM12 2v20m-2-14h4v8h-4zM19 4v16m-2-10h4v5h-4z"/>',
    "chart-no-axes-combined": '<path d="M3 3v18h18"/><path d="m7 14 4-4 4 3 5-7"/><path d="M17 6h3v3"/>',
    waves: '<path d="M2 12c2.5-4 5-4 7.5 0s5 4 7.5 0 5-4 7 0"/><path d="M2 19c2.5-4 5-4 7.5 0s5 4 7.5 0 5-4 7 0"/>',
    bookmark: '<path d="M6 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18l-6-4-6 4z"/>',
    "briefcase-business": '<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/>',
    "flask-conical": '<path d="M9 3h6M10 3v6l-5.5 9.2A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.8L14 9V3"/><path d="M8 15h8"/>',
    "graduation-cap": '<path d="m2 10 10-5 10 5-10 5z"/><path d="M6 12v5c4 3 8 3 12 0v-5M22 10v6"/>',
    sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l1 3 3 1-3 1-1 3-1-3-3-1 3-1z"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.7 1l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.7-1l-1.7.6-1.4-2.4 1.4-1.1a8 8 0 0 1 0-2l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.7-1l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.7 1l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1 0 2Z"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
    "mouse-pointer-2": '<path d="m5 3 14 11-7 1-3 6z"/>',
  };

  document.querySelectorAll("[data-icon]").forEach((element) => {
    const pathMarkup = iconPaths[element.dataset.icon];
    if (!pathMarkup) return;

    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.innerHTML = pathMarkup;
    element.replaceChildren(svg);
  });
})();
