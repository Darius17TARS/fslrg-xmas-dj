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

  brightness: 1.5,                // global dimmer, 0.1 (darker) ... 1.5 (brighter). 1.0 = peak ~29 % grey, 1.5 = peak ~44 %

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
  rocket: true,
  airliner: true,                 // an airliner crosses every ~4 min
  sr71: true,                     // an SR-71 Blackbird crosses every ~8 min
  headOnPlane: true,              // an airliner flies towards the viewer, grows and sweeps out over the top, once every 30 minutes (~28 s)

  // Microphone reactivity (ON by default: the plain URL listens; add ?mic=0 to force it off). Stars/ground/logo glow very softly with the music, snow drifts a bit faster with bass.
  // Needs mic permission once (see README). Also switchable with the URL: ?mic  (and ?mic=0 to force off).
  mic: true,

  // Small dim line at the bottom centre. Set to "" to hide it. Letters are shown in capitals; @ and _ work for a handle, e.g. "@specific.impulse".
  instagram: "Follow the DJ on Instagram: Specific Impulse"
};
