(() => {
  const db = supabase.createClient(PZ.url, PZ.key, { auth: { flowType: "pkce" } });
  window.pzdb = db;
  const gate = document.createElement("div");
  gate.style.cssText = "position:fixed;inset:0;z-index:99;background:#080d16;display:grid;place-items:center;padding:16px;overflow:auto";
  gate.innerHTML = `<div class="card" style="width:min(360px,100%)"><h2>Sign in to TradZyra</h2>
  <label><input type="checkbox" id="ok"> I agree to the <a href="privacy.html" target="_blank"><u>privacy notice</u></a>, including logging of my login details, IP address and device.</label>
  <div class="row"><button id="g" style="width:100%">Continue with Google</button></div>
  <div class="row"><input id="ph" type="tel" placeholder="+91XXXXXXXXXX" aria-label="Mobile number" style="flex:1"><button id="otp">Send OTP</button></div>
  <div class="row"><input id="code" inputmode="numeric" placeholder="OTP" aria-label="OTP" style="flex:1"><button id="ver">Verify</button></div>
  <p id="am" class="dn" aria-live="polite"></p></div>`;
  document.body.append(gate);
  const q = s => gate.querySelector(s), say = t => (q("#am").textContent = t);

  async function log(event, extra = {}) {
    const { data } = await db.auth.getSession();
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + (data.session?.access_token || "") },
      body: JSON.stringify({ event, path: location.pathname + location.hash, ...extra })
    }).catch(() => {});
  }
  const agreed = () => q("#ok").checked || (say("Please tick the box first."), false);

  q("#g").onclick = async () => {
    if (!agreed()) return;
    await log("google_attempt", { consent: true });
    const { error } = await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + "/app" } });
    if (error) say(error.message);
  };
  q("#otp").onclick = async () => {
    if (!agreed()) return;
    const phone = q("#ph").value.trim();
    if (!/^\+[1-9]\d{7,14}$/.test(phone)) return say("Enter the number with country code, like +91...");
    log("otp_request", { consent: true, phone });
    const { error } = await db.auth.signInWithOtp({ phone });
    say(error ? error.message : "OTP sent.");
  };
  q("#ver").onclick = async () => {
    if (!agreed()) return;
    const phone = q("#ph").value.trim();
    const { error } = await db.auth.verifyOtp({ phone, token: q("#code").value.trim(), type: "sms" });
    if (error) { log("otp_failed", { consent: true, phone }); say(error.message); }
  };

  let signedIn = false;
  const isPublic = () => ["#learn"].includes(location.hash);
  const show = () => (gate.style.display = signedIn || isPublic() ? "none" : "grid");
  const signIn = document.createElement("button");
  signIn.textContent = "Sign in";
  signIn.onclick = () => (location.hash = "stocks");
  document.querySelector("nav").append(signIn);
  q(".card").insertAdjacentHTML("beforeend", '<p><a href="/"><u>Back to website</u></a></p>');
  addEventListener("hashchange", () => { show(); log("visit", { consent: signedIn }); });
  document.querySelector("nav b").textContent = PZ.brand;
  show();
  const err = new URLSearchParams(location.search).get("error_description");
  if (err) say("Google login failed: " + err);
  if (PZ.url.includes("YOUR-")) say("Setup needed: add your Supabase URL and key in config.js");
  let inside = false;
  db.auth.onAuthStateChange((_e, session) => setTimeout(() => {
    signedIn = !!session; show();
    if (session && !inside) {
      inside = true;
      signIn.remove();
      log("signed_in", { consent: true });
      const b = document.createElement("button");
      b.textContent = "Sign out";
      b.onclick = async () => { await db.auth.signOut(); location.reload(); };
      document.querySelector("nav").append(b);
    }
  }));
  log("visit");
})();
