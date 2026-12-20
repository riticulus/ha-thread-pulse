// Reading Matter device data from Home Assistant – shared by the map and the device card. Everything comes from the
// diagnostics Home Assistant already has cached: no device is queried live, so battery devices are not woken up.

async function token(hass) {
  if (hass.auth.expired) await hass.auth.refreshAccessToken();
  return hass.auth.accessToken || hass.auth.data.access_token;
}
// the cached Matter node of a device; throws an error with .status (401/403: not an administrator)
async function fetchDiagnostics(hass, entry, devId) {
  const r = await fetch(`/api/diagnostics/config_entry/${entry}/device/${devId}`, {
    headers: { Authorization: "Bearer " + (await token(hass)) },
  });
  if (!r.ok) throw Object.assign(new Error("diagnostics " + r.status), { status: r.status });
  // Thread addresses are 64-bit numbers: keep them exact by turning them into strings before parsing
  const txt = (await r.text()).replace(/"0":\s*(\d{15,})/g, '"0":"$1"').replace(/"0\/53\/4":\s*(\d+)/, '"0/53/4":"$1"');
  return JSON.parse(txt).data.node;
}
// Home Assistant (after 2026.12) hides values in the diagnostics that identify a device or the network, among them the
// network interfaces, which hold the Thread address, and the network name and ids (home-assistant/core#198099, issue
// #161). readNode() puts them back from two other commands, which also only read what the Matter server has cached:
// the network topology (one call for all devices, needs a Matter server with schema 13) and, for devices it does not
// cover, the node diagnostics Home Assistant shows on its device page. `shared`: one object per load, so the topology is
// loaded once. The PAN ID is in neither and stays unknown.
const REDACTED = "**REDACTED**";
const IF_TYPE = { wifi: 1, ethernet: 2, thread: 4 }; // Matter interface types
const isExt = s => /^[0-9a-f]{16}$/.test(s);
const plainHex = s =>
  String(s || "")
    .replace(/:/g, "")
    .toLowerCase();
async function topologyByDevice(hass) {
  try {
    const t = await hass.callWS({ type: "matter/network_topology" });
    return Object.fromEntries(t.nodes.filter(n => n.ha_device_id).map(n => [n.ha_device_id, n]));
  } catch (e) {
    return {}; // older Matter server or Home Assistant
  }
}
export async function readNode(hass, entry, devId, shared) {
  const node = await fetchDiagnostics(hass, entry, devId),
    a = node.attributes || {};
  const hidden = ["0/51/0", "0/53/2", "0/53/3", "0/53/4"].filter(k => a[k] === REDACTED);
  if (!hidden.length) return node;
  shared.topology = shared.topology || topologyByDevice(hass);
  const t = (await shared.topology)[devId] || {};
  let type = t.network_type,
    ext = plainHex(t.ext_address),
    name = t.network_name || null;
  if (hidden.includes("0/51/0")) {
    if (!IF_TYPE[type] || (type === "thread" && !isExt(ext))) {
      const d = await hass.callWS({ type: "matter/node_diagnostics", device_id: devId });
      type = d.network_type;
      ext = plainHex(d.mac_address);
      name = name || d.network_name || null;
    }
    if (!IF_TYPE[type] || (type === "thread" && !isExt(ext))) throw new Error("no network address");
    const iface = { 7: IF_TYPE[type] };
    if (type === "thread") iface["4"] = btoa(String.fromCharCode(...ext.match(/../g).map(x => parseInt(x, 16))));
    a["0/51/0"] = [iface];
  }
  const xpan = plainHex(t.ext_pan_id);
  const known = { "0/53/2": name, "0/53/4": isExt(xpan) ? BigInt("0x" + xpan).toString() : null }; // decimal, as in the diagnostics
  for (const k of hidden) if (k !== "0/51/0") a[k] = known[k] || null;
  return node;
}
// The Matter entry in use, from config_entries/get. The list also contains entries that were ignored when Home Assistant
// discovered them, and disabled ones – they have no devices, and one of them can be the first (#161). null: none in use.
export function matterEntry(entries) {
  const used = entries.filter(e => e.source !== "ignore" && !e.disabled_by);
  return used.find(e => e.state === "loaded") || used[0] || null;
}
// Why a node is neither shown on the map nor as a Wi-Fi / Ethernet device – technical, for the error message and console
export function skipReason(attributes) {
  const types = (attributes["0/51/0"] || []).map(x => x["7"]);
  if (!types.length) return "no network interfaces";
  if (types.includes(IF_TYPE.thread)) return "no Thread diagnostics";
  return "network interface type " + [...new Set(types)].join(", ");
}
// The Matter devices in the device registry list (config/device_registry/list) and the owner of every device.
// Since Home Assistant 2026.8 a device has one config entry in `config_entry_id`; the old list `config_entries` is
// deprecated (removal planned for 2027.8) and missing on child devices (2026.9, `parent_device_id`) – issue #155.
// devices: the top-level devices of the config entry (a Matter node each; child devices have no diagnostics of their
// own). ownerOf: device id → id of its top-level device, so entities of a child device count for its parent.
export function matterDevices(devReg, entry) {
  const ofEntry = d => d.config_entry_id === entry || (d.config_entries || []).includes(entry);
  const byId = Object.fromEntries(devReg.map(d => [d.id, d]));
  const ownerOf = {};
  for (const d of devReg) {
    let o = d;
    for (let i = 0; o.parent_device_id && byId[o.parent_device_id] && i < 10; i++) o = byId[o.parent_device_id];
    ownerOf[d.id] = o.id;
  }
  return { devices: devReg.filter(d => ofEntry(d) && !d.parent_device_id), ownerOf };
}
// 64-bit Thread address (decimal string) → 16 hex digits, the id used everywhere in Thread Pulse
export const hex16 = s => BigInt(s).toString(16).padStart(16, "0");
// Thread address of a node from its network interfaces (type 4 = Thread), or null for Wi-Fi / Ethernet devices
export function threadAddressOf(node) {
  const iface = ((node.attributes || {})["0/51/0"] || []).find(x => x["7"] === 4);
  if (!iface || node.attributes["0/53/1"] === undefined) return null;
  return [...atob(iface["4"])].map(c => c.charCodeAt(0).toString(16).padStart(2, "0")).join("");
}
// Thread role → type: 2 sleepy, 3 end device, 4 REED, 5 router, 6 leader
export const typeOfRole = role => (role >= 5 ? "routing_end_device" : role >= 3 ? "end_device" : "sleepy_end_device");
