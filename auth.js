
(() => {
  const client = window.tradzyraSupabase;

  if (!client) {
    console.error("TradZyra Supabase client is not initialized.");
    return;
  }

  // Google login function — used on the homepage
  window.tradzyraSignInWithGoogle = async function () {
    try {
      const { error } = await client.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: "https://tradzyra.pages.dev/dashboard.html"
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

  // Only protect the dashboard page
  const isDashboard = window.location.pathname.endsWith("/dashboard.html");

  if (!isDashboard) return;

  async function initializeDashboard() {
    const profile = document.querySelector(".profile");

    try {
      const { data, error } = await client.auth.getSession();

      if (error) throw error;

      const session = data.session;

      if (!session) {
        window.location.replace("https://tradzyra.pages.dev/");
        return;
      }

      updateProfile(session.user);

      client.auth.onAuthStateChange((event, updatedSession) => {
        if (event === "SIGNED_OUT" || !updatedSession) {
          window.location.replace("https://tradzyra.pages.dev/");
          return;
        }

        if (updatedSession.user) {
          updateProfile(updatedSession.user);
        }
      });

    } catch (error) {
      console.error("Dashboard authentication error:", error);

      if (profile) {
        profile.textContent = "Unable to verify account. Please refresh.";
      }
    }
  }

  function updateProfile(user) {
    const profile = document.querySelector(".profile");
    if (!profile) return;

    const metadata = user.user_metadata || {};

    const name =
      metadata.full_name ||
      metadata.name ||
      user.email ||
      "TradZyra User";

    const initials = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join("");

    profile.replaceChildren();

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = initials || "TZ";

    const details = document.createElement("div");

    const nameElement = document.createElement("strong");
    nameElement.textContent = name;

    const emailElement = document.createElement("small");
    emailElement.textContent = user.email || "Signed in";

    details.append(nameElement, emailElement);

    const logoutButton = document.createElement("button");
    logoutButton.type = "button";
    logoutButton.textContent = "Log out";
    logoutButton.style.cssText =
      "margin-left:auto;padding:7px 10px;border:1px solid #344054;" +
      "border-radius:6px;background:transparent;color:inherit;" +
      "cursor:pointer;font-size:12px;";

    logoutButton.addEventListener("click", async () => {
      logoutButton.disabled = true;
      logoutButton.textContent = "Logging out...";

      const { error } = await client.auth.signOut();

      if (error) {
        console.error("Logout error:", error);
        logoutButton.disabled = false;
        logoutButton.textContent = "Log out";
        alert("Unable to log out. Please try again.");
      }
    });

    profile.append(avatar, details, logoutButton);
  }

  initializeDashboard();
})();
