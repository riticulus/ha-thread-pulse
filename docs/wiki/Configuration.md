# Configuration

## Card options

All options are optional. They can be set in the visual card editor or in YAML.

![Visual card editor](images/card-editor.png)

| Option | Default | Description |
|---|---|---|
| `height` | fills the available space, at least 450 px | Any CSS height, e.g. `600px`, `70vh` or `calc(100vh - 120px)` |
| `language` | language of your Home Assistant profile | `en` (English), `de` (German); from version 1.4.0 also `fr` (French), `it` (Italian), `es` (Spanish), `nl` (Dutch) |
| `show_wifi` | `true` | Show Matter devices on Wi-Fi / Ethernet as a separate group *(from version 1.4.0)* |
| `ambient` | `false` | [Ambient mode](Ambient-Mode) for wall tablets: only the mesh, dark *(from version 1.4.0)* |
| `ambient_motion` | `true` | In ambient mode: slow automatic zoom on or off *(from version 1.4.0)* |
| `hint_window_days` | `7` | Time window in days (1–30) for warnings and hints about restarts and unstable connections – see [Hints and warnings](Hints-and-Warnings#counted-over-a-time-window) *(from version 1.7.0)* |
| `routers` | – | Names for Thread routers that are not Matter devices of Home Assistant, and which one is the border router – see [below](#routers-that-are-not-matter-devices). YAML only |
| `demo` | `false` | Show invented devices and simulated traffic instead of your network |

### Routers that are not Matter devices

A Thread router that is not a Matter device of Home Assistant – an OpenThread stick used as a range extender, an ESPHome device on Thread, the border router of another system – is shown as *Other Thread router …96a1*. With `routers` you give it a name by its **extended address** (the 16 hex digits in its detail panel, row *Address*):

```yaml
type: custom:thread-pulse-card
routers:
  - address: "ba1071a9a6f296a1"
    name: Dongle-E Extender
    area: Office
  - address: "b215681f96ce0197"
    border_router: true
```

| Key | Description |
|---|---|
| `address` | Extended address, **in quotes**. `BA:10:71:A9:A6:F2:96:A1` and `0xba1071a9a6f296a1` are understood too |
| `name` | Name on the map, in the lists, the detail panel and the text report with names |
| `area` | Room for the [room view](Room-View) |
| `border_router` | `true` for the border router Home Assistant uses. Only needed when Thread Pulse cannot tell by itself (see [Limitations](Limitations)); one entry at most |

The address needs quotes because YAML reads some addresses as numbers and changes them. A wrong entry is shown as a configuration error of the card. On the standalone page: `?router=<address>:<name>` (may be repeated) and `?br=<address>`.

### Minimal card

```yaml
type: custom:thread-pulse-card
```

### Full page in the sidebar

*(from the version after 1.8.0)* Thread Pulse can fill a dashboard of its own, with an entry in the sidebar. It needs the card file installed with HACS or by hand (A or B in [Installation](Installation)).

1. *Settings → Dashboards → Add dashboard*. If **Thread Pulse** is offered there, choose it, keep *Show in sidebar* on and create the dashboard – done.
2. Otherwise create a **new dashboard from scratch** with *Show in sidebar* on and open it.
3. *Edit dashboard → ⋮ → Raw configuration editor*, replace everything with these two lines and save:

   ```yaml
   strategy:
     type: custom:thread-pulse
   ```

The [card options](#card-options) go next to `type`; without `height` the map fills the screen below the header:

```yaml
strategy:
  type: custom:thread-pulse
  show_wifi: false
```

Use a new dashboard for this: the raw configuration editor replaces everything that is on the dashboard.

### Full-screen view (panel view)

To have the map as one view of an existing dashboard, use a panel view: it shows a single card over the whole width. Set the height so that the map fills the screen below the header:

```yaml
views:
  - title: Thread
    path: thread
    type: panel
    cards:
      - type: custom:thread-pulse-card
        height: calc(100vh - var(--header-height, 56px))
```

### In a sections view

In a *sections* view the card behaves like other cards and can be resized in the dashboard editor. By default it takes the full width and 10 rows (minimum 6 columns × 6 rows). Leave `height` empty there, so the card fills the space you give it.

### Fixed height in a masonry view

```yaml
type: custom:thread-pulse-card
height: 650px
language: de
```

For a single device on a room dashboard there is a second card: [Device card](Device-Card).

## Standalone page options

The standalone page (installation option C) is configured with URL parameters:

| Parameter | Example | Description |
|---|---|---|
| `demo` | `/local/thread-pulse.html?demo` | Demo mode with invented devices |
| `lang` | `/local/thread-pulse.html?lang=de` | Force the language (`en`, `de`, `fr`, `it`, `es`, `nl` – the last four from version 1.4.0) |
| `ambient` | `/local/thread-pulse.html?ambient` | [Ambient mode](Ambient-Mode) *(from version 1.4.0)* |
| `still` | `/local/thread-pulse.html?ambient&still` | Ambient mode without the automatic zoom *(from version 1.4.0)* |
| `nowifi` | `/local/thread-pulse.html?nowifi` | Hide Matter devices on Wi-Fi / Ethernet *(from version 1.4.0)* |
| `hintdays` | `/local/thread-pulse.html?hintdays=14` | Time window for hints about restarts and unstable connections, in days *(from version 1.7.0)* |
| `device` | `/local/thread-pulse.html?device=<device ID>` | Open this device when the map has loaded *(from version 1.7.0)* – the card does the same with `?tp_device=` in the dashboard address, see [Device card](Device-Card) |
| `v` | `/local/thread-pulse.html?v=3` | No function – raise it after an update so browsers load the new version |

Parameters can be combined: `/local/thread-pulse.html?v=3&lang=en`.

## Settings remembered by the browser

Some choices are remembered per browser (and per Home Assistant address), not per card:

| Setting | Where |
|---|---|
| Tab of the network panel | the tabs above it (version 1.6.0: also whether it is shown – 📊 Network; up to version 1.5.2: ☰ Show list) |
| Legend shown or hidden | **?** on the map (up to version 1.5.2: ⓘ Legend in the toolbar) |
| Traffic heat on or off | ≋ Traffic |
| Room view on or off | ⌂ Rooms |
| Sound on or off, volume | **⋯** → 🔇 Sound (up to version 1.5.2: in the toolbar) |
| Response times on the map | **⋯** → ⏱ Response times on the map *(from version 1.7.0)* |
| Change log entries | – (stored in Home Assistant) |
| Counter history and hints marked as done | – (stored in Home Assistant, *from version 1.7.0*) |

The legend starts hidden *(from version 1.6.0; before, it started shown on screens wider than 700 px)*. Whether a device was opened once is also remembered: until then the status line shows *Tap a device for details*.

## Language

Thread Pulse follows the language of your Home Assistant user profile. Supported are **English** and **German**, and from version 1.4.0 also **French**, **Italian**, **Spanish** and **Dutch**; other languages fall back to English. Entity names come from Home Assistant; common English measurement names (e.g. *Active current*, *Voltage*) are translated in the live ticker and the detail panel.

The French, Italian, Spanish and Dutch texts have not been checked by native speakers yet. Corrections are welcome – every language has its own file in [`src/i18n/`](https://github.com/riticulus/ha-thread-pulse/tree/main/src/i18n) (e.g. `fr.js`).

## Theme

The card uses the colours of your Home Assistant theme, including dark mode. Switching between light and dark is picked up automatically.
