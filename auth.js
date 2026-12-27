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

  const isDashboard = window.location.pathname.endsWith("/dashboard.html");
  if (!isDashboard) return;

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

  async function initializeDashboard() {
    try {
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      if (!data.session) {
        window.location.replace(appUrl("/login.html?next=dashboard.html"));
        return;
      }
      updateProfile(data.session.user);

      client.auth.onAuthStateChange((event, updatedSession) => {
        if (event === "SIGNED_OUT") {
          window.location.replace(appUrl("/login.html?reason=signed-out"));
          return;
        }
        if (updatedSession?.user) updateProfile(updatedSession.user);
      });
    } catch (error) {
      console.error("Dashboard authentication check failed:", error);
      showRecoverableAuthError("Could not verify your session. Your saved sign-in has not been cleared.");
    }
  }

  initializeDashboard();
})();
