// Light and dark. The attribute data-theme on <html> holds the choice, and the CSS does the rest.
const STORAGE = "bcs-theme";

/** Runs in the <head> before anything is drawn, so a dark page never flashes white.
    Without a choice the app follows the phone or computer. */
export const themeScript = `(function(){var t;try{t=localStorage.getItem("${STORAGE}")}catch(e){}if(t!=="dark"&&t!=="light")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t})()`;

/** Changes to the other theme and remembers it on this device. */
export function switchTheme() {
  const page = document.documentElement;
  page.dataset.theme = page.dataset.theme === "dark" ? "light" : "dark";
  try {
    localStorage.setItem(STORAGE, page.dataset.theme);
  } catch {
    // storage is blocked; the choice lasts until the page closes
  }
}
