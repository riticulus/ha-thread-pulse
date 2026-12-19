// ---------- dashboard card: <thread-pulse-card>, installed with HACS ----------
import TP_CSS from "./styles.css";
import TP_HTML from "./markup.html";
import { VERSION } from "./version.js";
import { createThreadPulse } from "./core.js";
import { parseRouters } from "./routercfg.js";
import "./devicecard.js"; // <thread-pulse-device-card> (#126), in the same file
import "./strategy.js"; // dashboard strategy custom:thread-pulse (#160), in the same file

// The graph library is loaded only when a card is actually shown, from the same folder as this file.
const TP_BASE = new URL(".", import.meta.url).href;
let tpVisPromise = null;
function tpLoadVis() {
  if (window.vis && window.vis.Network) return Promise.resolve(window.vis);
  if (!tpVisPromise)
    tpVisPromise = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = TP_BASE + "thread-pulse-vis-network.js?v=9.1.9";
      s.onload = () => resolve(window.vis);
      s.onerror = () => {
        tpVisPromise = null;
        reject(new Error("Thread Pulse: could not load " + s.src));
      };
      document.head.appendChild(s);
    });
  return tpVisPromise;
}

// a device card (#126) links to the map with ?tp_device=<device id>; the map opens that device, then the parameter is
// removed again so that a reload does not jump there once more
const focusParam = () => new URLSearchParams(location.search).get("tp_device");
function dropFocusParam() {
  const u = new URL(location.href);
  if (!u.searchParams.has("tp_device")) return;
  u.searchParams.delete("tp_device");
  history.replaceState(history.state, "", u.pathname + u.search + u.hash);
}

class ThreadPulseCard extends HTMLElement {
  setConfig(config) {
    // a wrong `routers` entry is shown as a configuration error instead of being ignored silently (#117)
    const { errors } = parseRouters(config && config.routers);
    if (errors.length) throw new Error("Thread Pulse – " + errors[0]);
    this._config = { ...config };
    if (this._tp) this._restart();
  }
  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (this._tp && this._dark !== (hass.themes && hass.themes.darkMode)) {
      this._dark = hass.themes && hass.themes.darkMode;
      requestAnimationFrame(() => this._tp && this._tp.theme());
    }
    if (first && this.isConnected) this._start();
  }
  connectedCallback() {
    if (this._hass && !this._tp) this._start();
    this._onLocation = () => {
      const d = focusParam();
      if (d && this._tp) {
        this._tp.focusDevice(d);
        dropFocusParam();
      }
    };
    window.addEventListener("location-changed", this._onLocation);
  }
  disconnectedCallback() {
    window.removeEventListener("location-changed", this._onLocation);
    this._stop();
  }
  _restart() {
    this._stop();
    this._start();
  }
  _stop() {
    if (this._tp) {
      this._tp.destroy();
      this._tp = null;
    }
    this._starting = false;
  }
  async _start() {
    if (this._tp || this._starting || !this._config) return;
    this._starting = true;
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${TP_CSS}
      :host { display: block; height: 100%; min-height: 450px; }
      ha-card { height: 100%; overflow: hidden; }
      #wrap { background: transparent; }</style><ha-card>${TP_HTML}</ha-card>`;
    // the height option is set as a style property, never put into the markup, so it cannot inject anything
    const h = this._config.height;
    if (h) {
      this.style.height = h;
      this.style.minHeight = "0";
      this._ownHeight = true;
    } else if (this._ownHeight) {
      this.style.removeProperty("height");
      this.style.removeProperty("min-height");
      this._ownHeight = false;
    }
    let vis;
    try {
      vis = await tpLoadVis();
    } catch (e) {
      root.querySelector("#status").textContent = e.message;
      this._starting = false;
      return;
    }
    if (!this._starting) return; // removed while loading
    this._dark = this._hass.themes && this._hass.themes.darkMode;
    this._tp = createThreadPulse(
      root,
      {
        demo: !!this._config.demo,
        lang: this._config.language || "",
        ambient: !!this._config.ambient,
        showWifi: this._config.show_wifi !== false,
        ambientMotion: this._config.ambient_motion !== false,
        hintDays: this._config.hint_window_days,
        routers: this._config.routers,
        focusDevice: focusParam(),
      },
      {
        embedded: true,
        hass: () => this._hass,
        themeSource: () => this,
        styleTarget: this,
        navigate: path => {
          history.pushState(null, "", path);
          window.dispatchEvent(new CustomEvent("location-changed"));
        },
        width: () => this.clientWidth || window.innerWidth,
        vis,
      },
    );
    this._starting = false;
    dropFocusParam();
  }
  getCardSize() {
    return 10;
  }
  getGridOptions() {
    return { columns: 12, rows: 10, min_columns: 6, min_rows: 6 };
  }
  static getStubConfig() {
    return {};
  }
  static getConfigForm() {
    return {
      schema: [
        { name: "height", selector: { text: {} } },
        {
          name: "language",
          selector: {
            select: {
              mode: "dropdown",
              options: [
                { value: "", label: "Home Assistant language" },
                { value: "en", label: "English" },
                { value: "de", label: "Deutsch" },
                { value: "fr", label: "Français" },
                { value: "it", label: "Italiano" },
                { value: "es", label: "Español" },
                { value: "nl", label: "Nederlands" },
              ],
            },
          },
        },
        { name: "show_wifi", selector: { boolean: {} } },
        { name: "ambient", selector: { boolean: {} } },
        { name: "ambient_motion", selector: { boolean: {} } },
        {
          name: "hint_window_days",
          selector: { number: { min: 1, max: 30, mode: "box", unit_of_measurement: "days" } },
        },
        { name: "demo", selector: { boolean: {} } },
      ],
      computeLabel: s =>
        ({
          height: "Height (e.g. 600px or calc(100vh - 120px); empty = fill the space)",
          language: "Language",
          show_wifi: "Show Matter devices on Wi-Fi / Ethernet (default on)",
          ambient: "Ambient mode for wall tablets (only the mesh, dark)",
          ambient_motion: "Ambient mode: slow automatic zoom (default on)",
          hint_window_days: "Hints about restarts and unstable connections: time window in days (default 7)",
          demo: "Demo mode (invented devices)",
        })[s.name],
    };
  }
}
if (!customElements.get("thread-pulse-card")) customElements.define("thread-pulse-card", ThreadPulseCard);
window.customCards = window.customCards || [];
if (!window.customCards.some(c => c.type === "thread-pulse-card"))
  window.customCards.push({
    type: "thread-pulse-card",
    name: "Thread Pulse",
    preview: false,
    description: "Live map of your Thread network: Matter devices, signal strength and messages as they happen.",
    documentationURL: "https://github.com/riticulus/ha-thread-pulse",
  });
console.info(
  `%c THREAD PULSE %c ${VERSION} `,
  "color:white;background:#7b1fa2;font-weight:600",
  "color:#7b1fa2;background:white",
);
