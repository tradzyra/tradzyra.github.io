(() => {
  const CONSENT_KEY = "tradzyra_analytics_consent";
  const VISITOR_KEY = "tradzyra_visitor_id";

  function getVisitorId() {
    let id = localStorage.getItem(VISITOR_KEY);

    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(VISITOR_KEY, id);
    }

    return id;
  }

  function recordVisit() {
    if (localStorage.getItem(CONSENT_KEY) !== "accepted") return;

    const width = window.innerWidth;

    const deviceType =
      width <= 767 ? "mobile" :
      width <= 1024 ? "tablet" : "desktop";

    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        visitor_id: getVisitorId(),
        page_path: window.location.pathname,
        device_type: deviceType,
        referrer: document.referrer
          ? new URL(document.referrer).origin
          : ""
      })
    }).catch(error => {
      console.error("TradZyra analytics error:", error);
    });
  }

  function showConsentBanner() {
    if (localStorage.getItem(CONSENT_KEY)) {
      recordVisit();
      return;
    }

    const banner = document.createElement("div");

    banner.style.cssText = `
      position:fixed;
      bottom:20px;
      left:20px;
      right:20px;
      max-width:650px;
      margin:auto;
      padding:20px;
      background:#111827;
      color:#fff;
      border:1px solid #334155;
      border-radius:14px;
      z-index:99999;
      font-family:Arial,sans-serif;
      box-shadow:0 10px 35px rgba(0,0,0,.35);
    `;

    banner.innerHTML = `
      <div style="font-size:16px;font-weight:600;margin-bottom:8px">
        Your privacy matters
      </div>
      <div style="font-size:13px;line-height:1.6;color:#cbd5e1;margin-bottom:15px">
        TradZyra uses optional analytics to understand website visits,
        page views and device types. No passwords or OTPs are collected.
        You can accept or reject analytics.
      </div>
      <button id="tz-accept" style="padding:10px 18px;border:0;border-radius:7px;background:#38bdf8;color:#07111f;font-weight:600;cursor:pointer;margin-right:8px">
        Accept
      </button>
      <button id="tz-reject" style="padding:10px 18px;border:1px solid #64748b;border-radius:7px;background:transparent;color:white;cursor:pointer">
        Reject
      </button>
    `;

    document.body.appendChild(banner);

    document.getElementById("tz-accept").onclick = () => {
      localStorage.setItem(CONSENT_KEY, "accepted");
      banner.remove();
      recordVisit();
    };

    document.getElementById("tz-reject").onclick = () => {
      localStorage.setItem(CONSENT_KEY, "rejected");
      banner.remove();
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", showConsentBanner);
  } else {
    showConsentBanner();
  }
})();
