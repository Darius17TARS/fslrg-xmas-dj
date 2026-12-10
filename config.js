/* ============================================================
   FSLRG Christmas Party - DJ screen  |  EDIT ME
   ------------------------------------------------------------
   Change the texts / colours below, save, reload the page (F5).
   Everything is optional: a missing value falls back to a default.
   Keep it DIM - this screen runs in a dark room next to party lights.
   ============================================================ */
window.FSLRG_CONFIG = {
  djName: "Specific Impulse",     // big line (letters A-Z, 0-9 and . , - ! ' & : / ? + are supported)
  title:  "Christmas Party",      // small line above the DJ name

  brightness: 1.0,                // global dimmer, 0.1 (darker) ... 1.5 (brighter). 1.0 = peak ~27 % grey

  // Colours (hex). Cold ice-teal for everything + one muted warm accent.
  // Don't go above ~#4b4b4b-ish per channel unless you really want it brighter.
  colors: {
    ice:    "#304a4b",            // logo, DJ name, outlines
    accent: "#4a2c28",            // title, ornaments, satellite lights
    bg:     "#020304"             // background (keep near-black)
  },

  // Switch scenery on/off or thin it out (1 = normal, 0 = off)
  snow: 1,
  stars: 1,
  trees: true,
  satellite: true,
  rocket: true
};
