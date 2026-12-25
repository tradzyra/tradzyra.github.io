
(() => {
  const client = window.tradzyraSupabase;

  if (!client) {
    console.error("TradZyra Supabase client is not initialized.");
    return;
  }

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
      console.error(error);
      alert("Unable to start Google sign-in. Please try again.");
    }
  };
})();
