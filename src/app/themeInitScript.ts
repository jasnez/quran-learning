/**
 * Inline script injected into <head> by the root layout. It runs before React
 * hydrates and applies the persisted theme and Arabic font so there is no
 * flash of the default theme on full page loads.
 *
 * It also sets data-has-progress when a last position is stored (Phase 4, D6): the home page has
 * the intro of a first visit and the greeting of a return in its static HTML, and globals.css
 * shows one of them by this attribute, before the first paint. Its own try block: broken
 * settings must not hide the progress, nor the other way round.
 *
 * Kept in its own module so a test can parse and execute it.
 */
export const THEME_INIT_SCRIPT = `(function(){var k='quran-learning-settings';try{var s=localStorage.getItem(k);if(s){var d=JSON.parse(s);var st=(d&&d.state)||d;var t=st&&st.theme;var f=st&&st.arabicFontStyle;if(t)document.documentElement.setAttribute('data-theme',t);if(f)document.documentElement.setAttribute('data-arabic-font',f);if(st&&st.showTajwidColors!==false&&st.showTajwidLines===true)document.documentElement.setAttribute('data-tajwid-lines','');}}catch(e){}try{var p=localStorage.getItem('quran-learning-progress');if(p){var pd=JSON.parse(p);var ps=(pd&&pd.state)||pd;if(ps&&ps.lastSurahNumber>=1)document.documentElement.setAttribute('data-has-progress','');}}catch(e){}})();`;
