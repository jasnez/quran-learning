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
 * And it sets data-learn-entry when the learning screen opens at a later ayah (/learn/N?ayah=M,
 * M > 1): the static HTML holds the first ayah, and globals.css covers it by this attribute until
 * learn mode has chosen the ayah and takes the attribute off (LearnModeUrlEffects). If the page
 * never comes to life, the script takes it off itself after 4 s: the first ayah is better than
 * nothing.
 * No backslash in the script: inside this template literal it would be dropped.
 *
 * Kept in its own module so a test can parse and execute it.
 */
export const THEME_INIT_SCRIPT = `(function(){var k='quran-learning-settings';try{var s=localStorage.getItem(k);if(s){var d=JSON.parse(s);var st=(d&&d.state)||d;var t=st&&st.theme;var f=st&&st.arabicFontStyle;if(t)document.documentElement.setAttribute('data-theme',t);if(f)document.documentElement.setAttribute('data-arabic-font',f);if(st&&st.showTajwidColors!==false&&st.showTajwidLines===true)document.documentElement.setAttribute('data-tajwid-lines','');}}catch(e){}try{var p=localStorage.getItem('quran-learning-progress');if(p){var pd=JSON.parse(p);var ps=(pd&&pd.state)||pd;if(ps&&ps.lastSurahNumber>=1)document.documentElement.setAttribute('data-has-progress','');}}catch(e){}try{var lp=location.pathname.split('/');var m=/[?&]ayah=([0-9]+)/.exec(location.search);if(lp[1]==='learn'&&lp[2]&&m&&+m[1]>1){var r=document.documentElement;r.setAttribute('data-learn-entry','');setTimeout(function(){r.removeAttribute('data-learn-entry');},4000);}}catch(e){}})();`;
