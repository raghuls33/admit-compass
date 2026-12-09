/* Admit Compass runtime configuration.
   Nothing here is secret. A Supabase publishable key is meant to sit in a browser:
   access is controlled by the row-level security policies in data/schema.sql, which let
   anyone insert and read the two report tables and let nobody update or delete.
   Never put a Supabase secret key in this file; it bypasses those policies. */
window.AC_CONFIG = {
  supabase: {
    url: 'https://ggrjzrwmlpixmusnejvl.supabase.co',
    anonKey: 'sb_publishable_zt-T043-JUY230NLrCvAXA_jtOKqgqJ'
  },

  // --- Alternative backend: Firebase Firestore REST ---
  // firebase: {
  //   projectId: 'YOUR-PROJECT-ID',
  //   apiKey: 'YOUR-WEB-API-KEY'
  // },

  // Where the data files live. Change only if you move the data folder.
  dataPath: 'data/'
};
