(() => {
  "use strict";
  const client = window.tradzyraSupabase;
  const appUrl = (path) => new URL(path, window.location.origin).toString();

  if (!client) {
    console.error("TradZyra Supabase client is not initialized.");
    return;
  }

  // Always return OAuth users to the same host that started sign-in.
  // Preview and production hosts have separate browser storage origins.
  window.tradzyraSignInWithGoogle = async function () {
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: appUrl("/dashboard.html")
        }
      });
      if (error) {
        console.error("Google sign-in error:", error);
        alert("Google sign-in failed: " + error.message);
      }
    } catch (error) {
      console.error("Login error:", error);
      alert("Unable to start Google sign-in. Please try again.");
    }
  };

  const isDashboard = /\/dashboard(?:\.html)?\/?$/.test(window.location.pathname);
  if (!isDashboard) return;

  // Preserve provider callback errors and return the user to this same host.
  // A rejected Google code exchange is a provider/configuration error, not a lost session.
  function forwardOAuthError() {
    const query = new URLSearchParams(window.location.search);
    const fragment = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const code = query.get("error_code") || query.get("error") || fragment.get("error_code") || fragment.get("error");
    const description = query.get("error_description") || fragment.get("error_description");
    if (!code && !description) return false;
    const target = new URL(appUrl("/login.html"));
    target.searchParams.set("oauth_error", code || "oauth_failed");
    if (description) target.searchParams.set("oauth_description", description);
    window.location.replace(target.toString());
    return true;
  }
  if (forwardOAuthError()) return;

  function showRecoverableAuthError(message) {
    const profile = document.querySelector(".profile");
    if (!profile) return;
    profile.replaceChildren();
    const status = document.createElement("small");
    status.textContent = message;
    status.style.color = "#e9bb69";
    const retry = document.createElement("a");
    retry.href = appUrl("/login.html?next=dashboard.html");
    retry.textContent = "Sign in again";
    retry.style.cssText = "display:block;margin-top:6px;color:#39d6a2";
    profile.append(status, retry);
  }

  function updateProfile(user) {
    const profile = document.querySelector(".profile");
    if (!profile) return;
    const metadata = user.user_metadata || {};
    const name = metadata.full_name || metadata.name || user.email || user.phone || "TradZyra User";
    const initials = name.split(/\s+/).filter(Boolean).slice(0, 2)
      .map(part => part.charAt(0).toUpperCase()).join("");

    profile.replaceChildren();
    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = initials || "TZ";
    const details = document.createElement("div");
    const nameElement = document.createElement("strong");
    nameElement.textContent = name;
    const accountElement = document.createElement("small");
    accountElement.textContent = user.email || user.phone || "Signed in";
    details.append(nameElement, accountElement);

    const logoutButton = document.createElement("button");
    logoutButton.type = "button";
    logoutButton.textContent = "Log out";
    logoutButton.style.cssText = "margin-left:auto;padding:7px 10px;border:1px solid #344054;border-radius:6px;background:transparent;color:inherit;cursor:pointer;font-size:12px";
    logoutButton.addEventListener("click", async () => {
      logoutButton.disabled = true;
      logoutButton.textContent = "Logging out…";
      try {
        const { error } = await client.auth.signOut();
        if (error) throw error;
        window.location.replace(appUrl("/login.html?reason=signed-out"));
      } catch (error) {
        console.error("Logout error:", error);
        logoutButton.disabled = false;
        logoutButton.textContent = "Log out";
        alert("Unable to log out. Please try again.");
      }
    });
    profile.append(avatar, details, logoutButton);
  }

  // Wait for Supabase's INITIAL_SESSION event. It is emitted only after
  // the persisted browser session has been restored and any URL callback
  // has been processed. Redirecting on an early getSession() null can
  // incorrectly log a returning user out during a hard refresh.
  let initialSessionHandled = false;
  const { data: authSubscription } = client.auth.onAuthStateChange((event, session) => {
    if (event === "INITIAL_SESSION") {
      initialSessionHandled = true;
      if (session?.user) {
        updateProfile(session.user);
      } else {
        window.location.replace(appUrl("/login.html?next=dashboard.html"));
      }
      return;
    }

    if (event === "SIGNED_OUT") {
      window.location.replace(appUrl("/login.html?reason=signed-out"));
      return;
    }

    if (session?.user) updateProfile(session.user);
  });

  // Defensive fallback for an auth client that fails to emit its initial event.
  // It never signs the user out or clears stored credentials.
  window.setTimeout(async () => {
    if (initialSessionHandled) return;
    try {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      if (data.session?.user) updateProfile(data.session.user);
      else showRecoverableAuthError("Session restoration is taking longer than expected. Please retry without clearing browser data.");
    } catch (error) {
      console.error("Dashboard authentication check failed:", error);
      showRecoverableAuthError("Could not verify your session. Your saved sign-in has not been cleared.");
    }
  }, 5000);

  window.addEventListener("pagehide", () => {
    authSubscription?.subscription?.unsubscribe();
  }, { once: true });
})();
