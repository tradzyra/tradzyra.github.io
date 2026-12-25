
(() => {
  const SUPABASE_URL = "https://egvhlkeeryzqjgpkmfpv.supabase.co";

  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_6w3pwH63pEu9BdctZ4WXfQ_prhggAFB";

  if (!window.supabase?.createClient) {
    console.error("Supabase library is not loaded.");
    return;
  }

  window.tradzyraSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );
})();
