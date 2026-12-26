/** The site is served from a subfolder of the GitHub Pages domain. */
export const BASE = "/dev-digest-ai-marketplace/";
export const REPO = "AndriiKostenko/dev-digest-ai-marketplace";

const [owner] = REPO.split("/");
/** The site's full address, for places that need one, such as the RSS feed. */
export const SITE_URL = `https://${owner.toLowerCase()}.github.io${BASE}`;
