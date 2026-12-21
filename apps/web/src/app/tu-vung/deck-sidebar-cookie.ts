/**
 * Remembers on a wide screen whether the Deck sidebar of a Learn Session is
 * shown: "dong" once put away. Outside the client component, so the page can
 * read the name as a string.
 */
export const DECK_SIDEBAR_COOKIE = "bo-tu-thanh";

/**
 * Copies the cookie onto <html> as data-bo-tu-thanh ("mo" or "dong") before
 * the first paint, so the Learn Session skeleton, prerendered without the
 * cookie, can draw the sidebar as it will be and nothing jumps once loaded.
 * The sidebar keeps the attribute in step as it is toggled.
 */
export const DECK_SIDEBAR_SCRIPT = `try{document.documentElement.setAttribute("data-${DECK_SIDEBAR_COOKIE}",document.cookie.split("; ").includes("${DECK_SIDEBAR_COOKIE}=dong")?"dong":"mo")}catch(e){}`;
