(() => {
  "use strict";
  const db = window.tradzyraSupabase;
  if (!db) return;

  const path = window.location.pathname;
  if (/\/(?:index|login|dashboard)(?:\.html)?\/?$/.test(path)) return;

  const style = document.createElement("style");
  style.textContent = `
    .tz-session-nav{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:0 0 18px;padding:10px 0;border-bottom:1px solid #243247}\n    .tz-session-nav .tz-session-brand{margin-right:auto;color:#edf3fb;font-weight:850;font-size:18px;text-decoration:none}\n    .tz-session-nav .tz-session-brand span{color:#39d6a2}\n    .tz-session-nav .tz-session-route{padding:7px 9px;border:1px solid #243247;border-radius:8px;color:#aebbd0;text-decoration:none;font-size:11px}\n    .tz-session-controls{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-left:auto;flex:0 0 auto;max-width:100%}
    .tz-session-status{display:inline-flex;align-items:center;gap:7px;max-width:210px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:7px 10px;border:1px solid #243247;border-radius:8px;background:#101927;color:#91a0b5;font:600 11px/1.3 Inter,system-ui,sans-serif}
    .tz-session-status:before{content:"";width:6px;height:6px;flex:0 0 6px;border-radius:50%;background:#39d6a2}
    .tz-session-action{display:inline-flex;align-items:center;justify-content:center;min-height:34px;padding:7px 11px;border:1px solid #2c4055!important;border-radius:8px!important;background:#101927!important;color:#edf3fb!important;text-decoration:none!important;font:700 11px/1.3 Inter,system-ui,sans-serif!important;cursor:pointer}
    .tz-session-action:hover{border-color:#39d6a2!important;color:#39d6a2!important}
    .tz-session-action:disabled{opacity:.55;cursor:wait}
    @media(max-width:640px){.tz-session-controls{width:100%;justify-content:flex-start;margin:4px 0 0}.tz-session-status{max-width:min(58vw,210px)}}
  `;
  document.head.append(style);

  const nav = document.querySelector("header nav, nav.workspace-nav, main > nav, .wrap > nav, nav");
  const mount = nav || document.querySelector("main,.wrap,body");
  if (!mount) return;

  const controls = document.createElement("div");
  controls.className = "tz-session-controls";
  controls.setAttribute("aria-live", "polite");
  mount.append(controls);

  const action = (tag, label, href) => {
    const node = document.createElement(tag);
    node.className = "tz-session-action";
    node.textContent = label;
    if (href) node.href = href;
    return node;
  };

  function render(session) {
    controls.replaceChildren();
    const user = session?.user;
    if (!user) {
      controls.append(action("a", "Sign in", "/login.html"));
      return;
    }
    const label = user.email || user.phone || "TradZyra account";
    const status = document.createElement("span");
    status.className = "tz-session-status";
    status.textContent = label;
    status.title = label;
    controls.append(status, action("a", "Account", "/account.html"));
    const logout = action("button", "Log out");
    logout.type = "button";
    logout.addEventListener("click", async () => {
      logout.disabled = true;
      logout.textContent = "Logging out…";
      try {
        const { error } = await db.auth.signOut();
        if (error) throw error;
        render(null);
        if (/\/(?:watchlist|portfolio|account|admin)(?:\.html)?\/?$/.test(path)) {
          window.location.replace("/login.html?reason=signed-out");
        }
      } catch (error) {
        console.error("TradZyra sign-out failed:", error);
        logout.disabled = false;
        logout.textContent = "Log out";
      }
    });
    controls.append(logout);
  }

  db.auth.getSession().then(({ data, error }) => {
    if (error) {
      console.error("TradZyra session check failed:", error);
      render(null);
      return;
    }
    render(data.session);
  }).catch(error => {
    console.error("TradZyra session check failed:", error);
    render(null);
  });

  const { data: authListener } = db.auth.onAuthStateChange((event, session) => {
    if (["INITIAL_SESSION", "SIGNED_IN", "SIGNED_OUT", "TOKEN_REFRESHED", "USER_UPDATED"].includes(event)) {
      render(session);
    }
  });
  window.addEventListener("pagehide", () => authListener?.subscription?.unsubscribe(), { once: true });
})();