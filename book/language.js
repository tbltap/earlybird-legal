// Loaded once across the booking app and its lazy views.
import { loadLanguage } from "./locale.js?v=global04";
const language = await loadLanguage(navigator.languages?.length ? navigator.languages : [navigator.language || "en-US"]);
export default language;
