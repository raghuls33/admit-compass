/* Admit Compass runtime configuration.
   Nothing here is secret: a Supabase anon key and a Firebase web key are public by design,
   and access is controlled by the database's own row-level security rules, not by hiding the key.
   Leave a block commented out and the site simply falls back to the next backend. */
window.AC_CONFIG = {
  // --- Option A: Supabase (simplest for a static site: plain REST, no SDK) ---
  // supabase: {
  //   url: 'https://YOUR-PROJECT.supabase.co',
  //   anonKey: 'YOUR-ANON-KEY'
  // },

  // --- Option B: Firebase Firestore REST ---
  // firebase: {
  //   projectId: 'YOUR-PROJECT-ID',
  //   apiKey: 'YOUR-WEB-API-KEY'
  // },

  // Where the data files live. Change only if you move the data folder.
  dataPath: 'data/'
};
