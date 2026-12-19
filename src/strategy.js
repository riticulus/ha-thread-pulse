// ---------- dashboard strategy: a whole dashboard with the map as a full page (#160) ----------
// Home Assistant asks the class for the dashboard configuration, so a dashboard needs nothing but
//   strategy: { type: custom:thread-pulse }
// The card options can be given next to `type`; they are passed on to the map.
const HEIGHT = "calc(100vh - var(--header-height, 56px))"; // the screen below the header of Home Assistant
const ICON = "mdi:access-point-network";

class ThreadPulseDashboardStrategy extends HTMLElement {
  // title and icon suggested in the "Add dashboard" dialog
  static getCreateSuggestions() {
    return { title: "Thread Pulse", icon: ICON };
  }
  static async generate(config) {
    const options = { ...config };
    delete options.type;
    return {
      title: "Thread Pulse",
      views: [
        {
          title: "Thread Pulse",
          path: "map",
          icon: ICON,
          type: "panel",
          cards: [{ height: HEIGHT, ...options, type: "custom:thread-pulse-card" }],
        },
      ],
    };
  }
}
ThreadPulseDashboardStrategy.noEditor = true; // works without settings; options are set in YAML

if (!customElements.get("ll-strategy-dashboard-thread-pulse"))
  customElements.define("ll-strategy-dashboard-thread-pulse", ThreadPulseDashboardStrategy);
// lists the strategy in the "Add dashboard" dialog; older Home Assistant versions ignore it
window.customStrategies = window.customStrategies || [];
if (!window.customStrategies.some(s => s.type === "thread-pulse" && s.strategyType === "dashboard"))
  window.customStrategies.push({
    type: "thread-pulse",
    strategyType: "dashboard",
    name: "Thread Pulse",
    description: "Live map of your Thread network as a full page.",
    documentationURL: "https://github.com/riticulus/ha-thread-pulse",
  });
