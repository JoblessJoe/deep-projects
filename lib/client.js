// deep-projects client bundle (esbuild CJS + __ModuleLoader__ banner). Do not edit.
window.__ModuleLoader__.load({id:"deep-projects",factory:Pt=>{
var module={exports:{}},exports=module.exports,require=Pt;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);

// src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  PANEL_ID: () => PANEL_ID,
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);

// src/client/plugin/pluginConstants.ts
var PANEL_ID = "dsh-projects";
var TAB_ID = "dsh-projects";

// node_modules/dsh-update-kit/src/api.js
function createApi(getManager, newId = () => globalThis.crypto.randomUUID()) {
  return {
    /** Newest stable update for `name`: { installed, registry, target, blocked } or null when none/not updatable. */
    async latest(name) {
      var _a2;
      const manager = getManager();
      if (!manager) return null;
      const answer = await manager.listVersions(name, {});
      if (!answer.ok || answer.value.status !== "listed") return null;
      const { installed, registry, versions } = answer.value;
      const stable = versions.filter((v) => !v.prerelease && v.bundle && !v.deprecated);
      if (stable.length === 0) return null;
      const usable = stable.find((v) => !v.incompatible);
      return { installed, registry, target: (_a2 = usable == null ? void 0 : usable.version) != null ? _a2 : null, newest: stable[0].version, blocked: usable === void 0 };
    },
    /** Install `version` over the installed copy. Resolves { ok, restart, message }; never throws. */
    async update(name, version, registry) {
      var _a2;
      const manager = getManager();
      if (!manager) return { ok: false, message: "dsh is not ready, reload and try again" };
      try {
        const answer = await manager.updateBundle(name, version, { registry, requestId: newId() });
        if (!answer.ok) return { ok: false, message: answer.error.message };
        const { step, result } = answer.value;
        const failed = result.application === "failed" || result.application === "cancelled";
        if (step !== "install" || failed) return { ok: false, message: `Update ${(_a2 = result.application) != null ? _a2 : "failed"} (${step})` };
        return { ok: true, restart: result.application === "restart-required" };
      } catch (e) {
        return { ok: false, message: `Update failed (${e.message})` };
      }
    }
  };
}

// node_modules/dsh-update-kit/src/css.js
var STYLE_ID = "dsk2-style";
var CSS = `
.dsk2-root { --dsk2-line: color-mix(in srgb, var(--dsw-alias-label-primary, #888) 12%, transparent);
  position: fixed; right: 16px; bottom: 16px; z-index: 9999;
  display: flex; flex-direction: column; align-items: flex-end; gap: 8px; }
.dsk2-pill { display: inline-flex; align-items: center; gap: 8px; padding: 7px 12px 7px 10px; border-radius: 999px; font: inherit; font-size: 12.5px; font-weight: 550;
  color: var(--dsw-alias-label-primary, #111); background: var(--dsw-alias-bg-base, #fff); border: 1px solid var(--dsk2-line); cursor: pointer;
  box-shadow: 0 6px 20px rgba(0,0,0,.16); transition: background 120ms ease; }
.dsk2-pill:hover { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.12)); }
.dsk2-pill:focus-visible { outline: 2px solid var(--dsw-alias-label-secondary, #666); outline-offset: 2px; }
.dsk2-card { box-sizing: border-box; width: 348px; max-width: calc(100vw - 32px);
  max-height: min(60vh, 520px); overflow: auto; padding: 6px; border-radius: 16px; font: 13px/1.4 inherit; font-family: inherit;
  color: var(--dsw-alias-label-primary, #111); background: var(--dsw-alias-bg-base, #fff);
  border: 1px solid var(--dsk2-line); box-shadow: 0 12px 40px rgba(0,0,0,.22), 0 2px 8px rgba(0,0,0,.08);
  }
.dsk2-enter { animation: dsk2-in 220ms cubic-bezier(.2,.8,.2,1); }
@keyframes dsk2-in { from { opacity: 0; transform: translateY(8px) scale(.98); } }
@media (prefers-reduced-motion: reduce) { .dsk2-enter, .dsk2-spin, .dsk2-bar::after { animation: none !important; } }
.dsk2-head { display: flex; align-items: center; gap: 8px; padding: 8px 10px 6px; font-weight: 600; font-size: 13px; }
.dsk2-head svg { flex: none; color: var(--dsw-alias-label-secondary, #666); }
.dsk2-count { margin-left: auto; min-width: 18px; padding: 0 6px; border-radius: 9px; text-align: center; font-size: 11.5px; font-weight: 600;
  background: var(--dsw-alias-bg-skeleton, rgba(127,127,127,.15)); color: var(--dsw-alias-label-secondary, #666); }
.dsk2-close { margin-left: 4px; padding: 4px 6px; }
.dsk2-summary { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 2px 10px 10px; min-height: 28px; }
.dsk2-summary .dsk2-note { white-space: normal; }
.dsk2-list { border-top: 1px solid var(--dsk2-line); }
.dsk2-foot { display: flex; justify-content: center; padding: 6px 0 2px; border-top: 1px solid var(--dsk2-line); }
.dsk2-row { display: flex; flex-direction: column; gap: 8px; padding: 10px; border-radius: 12px; }
.dsk2-row + .dsk2-row { border-top: 1px solid var(--dsk2-line); border-radius: 0; }
.dsk2-main { display: flex; align-items: center; gap: 10px; min-width: 0; }
.dsk2-icon { flex: none; display: inline-flex; color: var(--dsw-alias-label-secondary, #666); }
.dsk2-ok { color: var(--dsw-alias-state-success-primary, #1a9d55); }
.dsk2-warn { color: var(--dsw-alias-state-warning-primary, #c77d0a); }
.dsk2-err { color: var(--dsw-alias-state-error-primary, #d33); }
.dsk2-text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.dsk2-name { font-weight: 550; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsk2-sub { font-size: 12px; color: var(--dsw-alias-label-caption, #888); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsk2-sub b { font-weight: 550; color: var(--dsw-alias-label-secondary, #666); font-variant-numeric: tabular-nums; }
.dsk2-actions { display: flex; justify-content: flex-end; gap: 6px; }
.dsk2-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 6px 12px; border-radius: 9px; border: 1px solid transparent;
  font: inherit; font-size: 12.5px; font-weight: 550; line-height: 1.2; cursor: pointer; white-space: nowrap;
  transition: background 120ms ease, opacity 120ms ease, color 120ms ease; }
.dsk2-btn:focus-visible { outline: 2px solid var(--dsw-alias-label-secondary, #666); outline-offset: 2px; }
.dsk2-btn:disabled { opacity: .4; cursor: default; }
.dsk2-primary { background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-label-primary, #111)); color: var(--dsw-alias-label-primary-inverted, var(--dsw-alias-bg-base, #fff)); }
.dsk2-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, var(--dsw-alias-label-primary, #111)); opacity: .88; }
.dsk2-ghost { background: transparent; color: var(--dsw-alias-label-secondary, #666); }
.dsk2-ghost:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, rgba(127,127,127,.12)); color: var(--dsw-alias-label-primary, #111); }
.dsk2-bar-actions { padding: 0 10px 8px; }
.dsk2-bar { position: relative; height: 3px; border-radius: 2px; overflow: hidden; background: var(--dsw-alias-bg-skeleton, rgba(127,127,127,.15)); }
.dsk2-bar::after { content: ''; position: absolute; inset: 0 auto 0 0; width: 38%; border-radius: 2px; background: var(--dsw-alias-label-primary, #111); opacity: .75;
  animation: dsk2-slide 1.1s ease-in-out infinite; }
@keyframes dsk2-slide { from { transform: translateX(-100%); } to { transform: translateX(270%); } }
.dsk2-spin { animation: dsk2-rot 900ms linear infinite; }
@keyframes dsk2-rot { to { transform: rotate(360deg); } }
.dsk2-note { font-size: 12px; color: var(--dsw-alias-label-secondary, #666); }
.dsk2-inline { position: static; width: 100%; max-width: 640px; max-height: none; box-shadow: none; animation: none; }
.dsk2-empty { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; padding: 14px 12px 12px; }
/* Blue dot on the Plugins icon (the panel glyph holding the plugin pinwheel). */
html[data-dsk2-updates] [class*="_panelGlyph"]:has(svg[data-icon^="dsw-icon-plugin-pinwheel"]) { position: relative; }
html[data-dsk2-updates] [class*="_panelGlyph"]:has(svg[data-icon^="dsw-icon-plugin-pinwheel"])::after {
  content: ''; position: absolute; top: -3px; right: -4px; width: 8px; height: 8px; border-radius: 50%; pointer-events: none;
  background: var(--dsw-alias-state-info-primary, #3b82f6); box-shadow: 0 0 0 2px var(--dsw-specific-sidebar-fill, var(--dsw-alias-bg-base, #fff)); }
.dsk2-msg { font-size: 12px; color: var(--dsw-alias-state-error-primary, #d33); }
`;
function ensureCardStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const el2 = document.createElement("style");
  el2.id = STYLE_ID;
  el2.textContent = CSS;
  document.head.appendChild(el2);
}

// node_modules/dsh-update-kit/src/icons.js
var NS = "http://www.w3.org/2000/svg";
var PATHS = {
  up: ["M12 19V5", "m5 12 7-7 7 7"],
  check: ["M20 6 9 17l-5-5"],
  spin: ["M21 12a9 9 0 1 1-6.2-8.55"],
  warn: ["M12 9v4", "M12 17h.01", "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"],
  restart: ["M21 12a9 9 0 1 1-2.64-6.36", "M21 3v6h-6"],
  clock: ["M12 6v6l4 2", "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z"],
  chevron: ["m6 9 6 6 6-6"],
  error: ["M12 8v4", "M12 16h.01", "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z"]
};
function icon(name, cls = "") {
  const s = document.createElementNS(NS, "svg");
  for (const [k, v] of Object.entries({ width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" })) s.setAttribute(k, v);
  if (cls) s.setAttribute("class", cls);
  for (const d of PATHS[name]) {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    s.append(p);
  }
  return s;
}

// node_modules/dsh-update-kit/src/card.js
var el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== void 0) e.textContent = text;
  return e;
};
var button = (label, onClick, kind = "ghost") => {
  const b = el("button", `dsk2-btn dsk2-${kind}`, label);
  b.type = "button";
  b.onclick = onClick;
  return b;
};
var sub = (...parts) => {
  const s = el("span", "dsk2-sub");
  for (const p of parts) s.append(typeof p === "string" ? p : Object.assign(el("b"), { textContent: p.b }));
  return s;
};
var count = (rows, ...phases) => [...rows.values()].filter((r) => phases.includes(r.phase)).length;
var plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
function describe(name, r, a) {
  const later = button("Later", () => a.dismiss(name));
  switch (r.phase) {
    case "queued":
      return { icon: ["clock", ""], sub: sub("Waiting \xB7 ", { b: r.to }) };
    case "running":
      return { icon: ["spin", "", "dsk2-spin"], sub: sub("Installing ", { b: r.to }, "\u2026"), bar: true };
    case "restarting":
      return { icon: ["spin", "", "dsk2-spin"], sub: sub("Restarting dsh\u2026"), bar: true };
    case "error":
      return { icon: ["error", "dsk2-err"], sub: sub(r.msg), foot: [later, button("Retry", () => a.update(name), "primary")] };
    case "done":
      return { icon: ["check", "dsk2-ok"], sub: sub("Updated to ", { b: r.from }) };
    case "restart":
      return { icon: ["restart", "dsk2-warn"], sub: sub("Updated to ", { b: r.from }, " \xB7 needs a restart") };
    default:
      if (r.blocked) return { icon: ["warn", "dsk2-warn"], sub: sub("Version ", { b: r.newest }, " needs a different dsh"), foot: [later] };
      return { icon: ["up", ""], sub: sub({ b: r.from }, " \u2192 ", { b: r.to }), action: button("Update", () => a.update(name), "ghost") };
  }
}
function buildRow(name, r, a) {
  var _a2;
  const d = describe(name, r, a);
  const row = el("div", "dsk2-row");
  const main = el("div", "dsk2-main");
  const ic = el("span", `dsk2-icon ${(_a2 = d.icon[1]) != null ? _a2 : ""}`);
  ic.append(icon(d.icon[0], d.icon[2]));
  const title = el("span", "dsk2-name", name);
  title.title = name;
  const text = el("div", "dsk2-text");
  text.append(title, d.sub);
  main.append(ic, text);
  if (d.action) main.append(d.action);
  row.append(main);
  if (d.bar) row.append(el("div", "dsk2-bar"));
  if (d.foot) {
    const f = el("div", "dsk2-actions");
    f.append(...d.foot);
    row.append(f);
  }
  return row;
}
function pillState(rows) {
  const restart = count(rows, "restart"), busy = count(rows, "queued", "running"), failed = count(rows, "error");
  if (restart) return ["restart", "dsk2-warn", "Restart needed"];
  const finished = count(rows, "done", "restart", "error");
  if (busy) return ["spin", "", `Updating ${finished + 1} of ${finished + busy}\u2026`];
  if (failed) return ["error", "dsk2-err", `${plural(failed, "update")} failed`];
  const waiting = count(rows, "idle");
  return ["up", "", waiting ? `${plural(waiting, "update")} available` : "Plugins up to date"];
}
function overview(rows, a) {
  const idle = [...rows.values()].filter((r) => r.phase === "idle" && !r.blocked).length;
  const busy = count(rows, "queued", "running"), restart = count(rows, "restart"), done = count(rows, "done"), finished = count(rows, "done", "restart", "error");
  if (restart) return { text: `${plural(restart, "update")} installed \xB7 restart dsh to apply`, button: button("Restart now", a.restartNow, "primary") };
  if (busy) return { text: `Installing ${finished + 1} of ${finished + busy}\u2026` };
  if (idle >= 1) return { text: `${plural(idle, "plugin")} can be updated`, button: idle >= 2 ? button("Update all", a.updateAll, "primary") : null };
  if (done) return { text: `${plural(done, "update")} installed`, button: button("Reload", a.reload, "primary") };
  return { text: "" };
}
function buildPanel(rows, a, { collapse, enter }) {
  const o = overview(rows, a);
  const head = el("div", "dsk2-head");
  head.append(icon("up"), el("span", "", "Plugin updates"), el("span", "dsk2-count", String(rows.size)));
  if (collapse) {
    const close = button("", a.toggle, "ghost");
    close.classList.add("dsk2-close");
    close.setAttribute("aria-label", "Collapse");
    close.append(icon("chevron"));
    head.append(close);
  }
  const summary = el("div", "dsk2-summary");
  summary.append(el("span", "dsk2-note", o.text));
  if (o.button) summary.append(o.button);
  const list = el("div", "dsk2-list");
  list.append(...[...rows].map(([name, r]) => buildRow(name, r, a)));
  const panel = el("div", "dsk2-card");
  panel.append(head, summary, list);
  if (count(rows, "idle") >= 2 && !count(rows, "queued", "running")) {
    const foot = el("div", "dsk2-foot");
    foot.append(button("Hide for now", a.dismissAll));
    panel.append(foot);
  }
  return panel;
}
function createCard() {
  let host = null;
  let wasOpen = false;
  return {
    render({ rows, open, ...actions }) {
      if (rows.size === 0) {
        host == null ? void 0 : host.remove();
        host = null;
        return;
      }
      if (!host) {
        ensureCardStyles();
        host = el("div", "dsk2-root");
        host.setAttribute("role", "status");
        host.setAttribute("aria-live", "polite");
        host.dataset.dshUpdateKit = "";
        document.body.appendChild(host);
      }
      const [pillIcon, tone, label] = pillState(rows);
      const pill = el("button", `dsk2-pill ${tone}`);
      pill.type = "button";
      pill.setAttribute("aria-expanded", String(open));
      pill.onclick = actions.toggle;
      pill.append(icon(pillIcon, pillIcon === "spin" ? "dsk2-spin" : ""), el("span", "", label));
      if (!open) {
        wasOpen = false;
        return host.replaceChildren(pill);
      }
      const panel = buildPanel(rows, { ...actions }, { collapse: true });
      if (!wasOpen) panel.classList.add("dsk2-enter");
      wasOpen = true;
      host.replaceChildren(panel, pill);
    },
    destroy() {
      host == null ? void 0 : host.remove();
      host = null;
    }
  };
}
function createInlineView(container) {
  return {
    render({ rows, ...actions }) {
      ensureCardStyles();
      if (rows.size === 0) {
        const empty = el("div", "dsk2-card dsk2-inline dsk2-empty");
        empty.append(el("span", "dsk2-note", "All plugins are up to date."), button("Check for updates", actions.checkNow, "ghost"));
        return container.replaceChildren(empty);
      }
      const panel = buildPanel(rows, actions, { collapse: false });
      panel.classList.add("dsk2-inline");
      container.replaceChildren(panel);
    },
    destroy() {
      container.replaceChildren();
    }
  };
}

// node_modules/dsh-update-kit/src/constants.js
var GLOBAL_KEY = "__dshUpdateKit.v2";
var DISMISS_KEY = "dshUpdateKit.dismissed";
var FIRST_CHECK_MS = 3e3;
var CHECK_EVERY_MS = 15 * 6e4;
var CLICK_REFRESH_GAP_MS = 5e3;
var FOCUS_REFRESH_GAP_MS = 2 * 6e4;
var TAB_ID2 = "dsh-update-kit";

// node_modules/dsh-update-kit/src/dot.js
function createIndicator(doc = document) {
  return (on) => {
    if (on) ensureCardStyles();
    doc.documentElement.toggleAttribute("data-dsk2-updates", on);
  };
}

// node_modules/dsh-update-kit/src/dismissed.js
function createDismissed(storage = globalThis.localStorage) {
  const read = () => {
    try {
      return JSON.parse(storage.getItem(DISMISS_KEY) || "{}");
    } catch {
      return {};
    }
  };
  return {
    has: (name, version) => read()[name] === version,
    add: (name, version) => {
      try {
        storage.setItem(DISMISS_KEY, JSON.stringify({ ...read(), [name]: version }));
      } catch {
      }
    }
  };
}

// node_modules/dsh-update-kit/src/kit.js
function createKit({ api, restart, dismissed, view, indicator = () => {
}, reload = () => location.reload() }) {
  const views = /* @__PURE__ */ new Set([view]);
  const names = /* @__PURE__ */ new Set();
  const rows = /* @__PURE__ */ new Map();
  let open = false;
  let timer = 0;
  let dead = false;
  let checking = false;
  const render = () => {
    if (dead) return;
    indicator([...rows.values()].some((r) => !r.blocked));
    const state = { rows, open, toggle, update, updateAll, dismiss, dismissAll, restartNow, reload, checkNow: check };
    const floating = views.size > 1 ? { ...state, rows: /* @__PURE__ */ new Map() } : state;
    let first = true;
    for (const v of views) {
      v.render(first ? floating : state);
      first = false;
    }
  };
  const schedule = (ms) => {
    if (!dead) {
      clearTimeout(timer);
      timer = setTimeout(check, ms);
    }
  };
  const toggle = () => {
    open = !open;
    render();
  };
  async function checkOne(name) {
    var _a2;
    const row = rows.get(name);
    if (row && row.phase !== "idle") return;
    const found = await api.latest(name).catch(() => null);
    if (!found) return rows.delete(name);
    const shown = (_a2 = found.target) != null ? _a2 : found.newest;
    if (dismissed.has(name, shown)) return rows.delete(name);
    rows.set(name, { from: found.installed, to: found.target, newest: found.newest, registry: found.registry, blocked: found.blocked, phase: "idle" });
  }
  async function check() {
    if (dead || checking) return;
    checking = true;
    try {
      for (const name of [...names]) await checkOne(name);
    } finally {
      checking = false;
    }
    render();
    schedule(CHECK_EVERY_MS);
  }
  async function install(name) {
    const row = rows.get(name);
    Object.assign(row, { phase: "running", msg: "" });
    render();
    const result = await api.update(name, row.to, row.registry);
    if (!result.ok) Object.assign(row, { phase: "error", msg: result.message });
    else {
      Object.assign(row, { from: row.to, phase: result.restart ? "restart" : "done", canRestart: result.restart && await restart.supported() });
      if (result.restart) open = true;
    }
    render();
  }
  function update(name) {
    const row = rows.get(name);
    if (row && (row.phase === "idle" || row.phase === "error") && !row.blocked) return install(name);
  }
  async function updateAll() {
    var _a2;
    const queue = [...rows].filter(([, r]) => (r.phase === "idle" || r.phase === "error") && !r.blocked).map(([n]) => n);
    for (const n of queue) rows.get(n).phase = "queued";
    open = true;
    render();
    for (const n of queue) if (((_a2 = rows.get(n)) == null ? void 0 : _a2.phase) === "queued") await install(n);
  }
  async function restartNow() {
    const waiting = [...rows.values()].filter((r) => r.phase === "restart");
    for (const r of waiting) Object.assign(r, { phase: "restarting", msg: "" });
    render();
    const result = await restart.run();
    if (result.ok) return reload();
    for (const r of waiting) Object.assign(r, { phase: "restart", msg: result.message });
    render();
  }
  function dismiss(name) {
    var _a2;
    const row = rows.get(name);
    dismissed.add(name, (_a2 = row.to) != null ? _a2 : row.newest);
    rows.delete(name);
    render();
  }
  function dismissAll() {
    var _a2;
    for (const [name, row] of [...rows]) if (row.phase === "idle") {
      dismissed.add(name, (_a2 = row.to) != null ? _a2 : row.newest);
      rows.delete(name);
    }
    render();
  }
  return {
    names,
    rows,
    check,
    render,
    add(name) {
      names.add(name);
      schedule(FIRST_CHECK_MS);
    },
    // A plugin being updated unloads and reloads itself: keep its row so the queue survives that.
    remove(name) {
      var _a2;
      names.delete(name);
      if (((_a2 = rows.get(name)) == null ? void 0 : _a2.phase) === "idle") rows.delete(name);
      render();
    },
    /** Another place that shows the overview (the Plugins page tab). Returns the remover. */
    addView(v) {
      views.add(v);
      render();
      return () => {
        views.delete(v);
        v.destroy();
      };
    },
    destroy() {
      dead = true;
      clearTimeout(timer);
      indicator(false);
      for (const v of views) v.destroy();
    }
  };
}

// node_modules/dsh-update-kit/src/pluginsTab.js
var import_react = require("react");
function makeUpdatesTab(kit) {
  return function UpdatesTab() {
    const ref = (0, import_react.useRef)(null);
    (0, import_react.useEffect)(() => {
      const view = createInlineView(ref.current);
      return kit.addView(view);
    }, []);
    return (0, import_react.createElement)("div", { ref, className: "dsk2-tab", style: { padding: "8px 4px" } });
  };
}
function registerTab(ctx, Tab) {
  return ctx.slots.inject("plugins.tab", () => ctx.slots.register({ name: "plugins.tab", id: TAB_ID2, order: 5, label: () => "Updates" }, Tab));
}

// node_modules/dsh-update-kit/src/restart.js
var RESTART_ROUTE = "api/dsh-update-kit/restart";
var WAIT_TRIES = 120;
function createRestart(fetchFn = (...a) => fetch(...a), sleep = (ms) => new Promise((r) => setTimeout(r, ms))) {
  const info = async () => {
    try {
      const r = await fetchFn(RESTART_ROUTE, { cache: "no-store" });
      return r.ok ? await r.json() : null;
    } catch {
      return null;
    }
  };
  return {
    /** Does the host half exist and know how to restart this dsh? */
    supported: async () => {
      var _a2;
      return ((_a2 = await info()) == null ? void 0 : _a2.supported) === true;
    },
    /** Restart, then wait until a server with a different boot id answers. Resolves { ok, message? }. */
    async run() {
      var _a2;
      const before = await info();
      let res;
      try {
        res = await fetchFn(RESTART_ROUTE, { method: "POST" });
      } catch (e) {
        return { ok: false, message: e.message };
      }
      if (!res.ok) return { ok: false, message: (_a2 = (await res.json().catch(() => ({}))).error) != null ? _a2 : `HTTP ${res.status}` };
      for (let i = 0; i < WAIT_TRIES; i++) {
        await sleep(1e3);
        const now = await info();
        if ((now == null ? void 0 : now.boot) && now.boot !== (before == null ? void 0 : before.boot)) return { ok: true };
      }
      return { ok: false, message: "dsh did not come back within 2 minutes" };
    }
  };
}

// node_modules/dsh-update-kit/src/triggers.js
var PLUGINS_ICON = 'svg[data-icon^="dsw-icon-plugin-pinwheel"]';
function installRefreshTriggers(check, doc = document, now = Date.now) {
  let last = 0;
  const run = (gap) => {
    const t = now();
    if (t - last >= gap) {
      last = t;
      check();
    }
  };
  const onClick = (e) => {
    var _a2, _b, _c;
    const row = (_b = (_a2 = e.target) == null ? void 0 : _a2.closest) == null ? void 0 : _b.call(_a2, 'button, a, [role="button"]');
    if ((_c = row == null ? void 0 : row.querySelector) == null ? void 0 : _c.call(row, PLUGINS_ICON)) run(CLICK_REFRESH_GAP_MS);
  };
  const onVisible = () => {
    if (doc.visibilityState === "visible") run(FOCUS_REFRESH_GAP_MS);
  };
  doc.addEventListener("click", onClick, true);
  doc.addEventListener("visibilitychange", onVisible);
  return () => {
    doc.removeEventListener("click", onClick, true);
    doc.removeEventListener("visibilitychange", onVisible);
  };
}

// node_modules/dsh-update-kit/src/index.js
function registerUpdateNotice(ctx, packageName) {
  var _a2, _b, _c;
  const manager = (_a2 = ctx == null ? void 0 : ctx.remote) == null ? void 0 : _a2.pluginManager;
  if (typeof document === "undefined" || !manager) return () => {
  };
  const shared = (_c = window[_b = GLOBAL_KEY]) != null ? _c : window[_b] = createShared();
  shared.providers.set(packageName, manager);
  shared.ctxs.set(packageName, ctx);
  shared.kit.add(packageName);
  claimTab(shared, packageName, ctx);
  return () => {
    shared.providers.delete(packageName);
    shared.ctxs.delete(packageName);
    shared.kit.remove(packageName);
    if (shared.kit.names.size === 0) {
      shared.off();
      shared.kit.destroy();
      delete window[GLOBAL_KEY];
    }
  };
}
function createShared() {
  const providers = /* @__PURE__ */ new Map();
  const api = createApi(() => {
    var _a2;
    return (_a2 = providers.values().next().value) != null ? _a2 : null;
  });
  const kit = createKit({ api, restart: createRestart(), dismissed: createDismissed(), view: createCard(), indicator: createIndicator() });
  const shared = { kit, providers, ctxs: /* @__PURE__ */ new Map(), tabOwner: null, Tab: makeUpdatesTab(kit) };
  shared.off = installRefreshTriggers(() => kit.check());
  return shared;
}
function claimTab(shared, name, ctx) {
  if (shared.tabOwner) return;
  shared.tabOwner = name;
  try {
    ctx.effect(() => {
      const off = registerTab(ctx, shared.Tab);
      return () => {
        off == null ? void 0 : off();
        if (shared.tabOwner !== name) return;
        shared.tabOwner = null;
        queueMicrotask(() => {
          for (const [n, c] of shared.ctxs) {
            claimTab(shared, n, c);
            if (shared.tabOwner) break;
          }
        });
      };
    }, "dsh-update-kit: Updates tab");
  } catch {
    shared.tabOwner = null;
  }
}

// src/client/locales.ts
var en = {
  "grid.yours": "Your projects",
  "hero.pinned": "Pinned",
  "grid.sort.recent": "Sorted by recent activity",
  "grid.sort.name": "Sorted by name",
  "page.composer": "New chat in {name}",
  "page.send": "Send",
  "page.sendFailed": "Could not send. The chat was opened; type there.",
  "page.recent": "Recent",
  "page.noChats": "No chats yet. Type above to start one.",
  "page.instructions": "Instructions",
  "page.knowledge": "Project files",
  "page.files": "{n} files",
  "page.view": "View",
  "page.notSet": "Not set",
  "nav": "Projects",
  "tab.title": "Projects",
  "tab.project": "Project",
  "tab.project.hint": "Memories, instructions, and files for this project \u2014 the agent loads them in every chat that opens here.",
  "header.open": "Project info",
  "hero.workspaces": "Workspaces",
  "hero.chat": "Chat (no files)",
  "hero.showAll": "Show all {n}\u2026",
  "hero.showLess": "Show fewer",
  "menu.moveTo": "Move to project",
  "menu.removeFrom": "Remove from project",
  "menu.moveFailed": "Could not move the chat",
  "tree.title": "Projects",
  "tree.search": "Filter projects\u2026",
  "tree.collapse": "Collapse",
  "tree.expand": "Expand",
  "memory.title": "Memory",
  "memory.hint": "Loaded into every chat in this project. Agents add and update entries as they learn; you can edit them too.",
  "memory.edit": "Edit",
  "memory.placeholder.edit": "- One memory per line",
  "knowledge.drop": "Drop files, folders or zips here, or click to upload",
  "menu.more": "More",
  "menu.open": "Open project",
  "menu.edit": "Edit name & description",
  "menu.archive": "Archive",
  "menu.unarchive": "Restore from archive",
  "tree.archived": "Archived",
  "goal.title": "Goal",
  "goal.placeholder": "What is this project for? What does done look like?",
  "goal.empty": "Set a goal. Every chat in this project will see it.",
  "note.placeholder": "e.g. The production database is read-only; never write to it from here.",
  "note.add": "Add",
  "note.error": "Could not save the note.",
  "note.empty": "No memories yet.",
  "empty.title": "No projects yet",
  "empty.hint": "Create a project to group chats, instructions, and project files under one workspace.",
  "create.title": "New project",
  "create.name": "Name",
  "create.name.placeholder": "My project",
  "create.description": "Description (optional)",
  "create.description.placeholder": "What is this project about?",
  "create.submit": "Create",
  "create.cancel": "Cancel",
  "create.invalid": "Name must be 1-60 characters (letters, numbers, - _).",
  "create.error": "Could not create the project.",
  "detail.back": "All projects",
  "detail.newChat": "New chat",
  "detail.star": "Pin to sidebar",
  "detail.unstar": "Unpin",
  "row.pin": "Pin in sidebar",
  "row.unpin": "Unpin from sidebar",
  "row.newChat": "New chat in this project",
  "detail.delete": "Delete project",
  "delete.title": 'Delete "{name}"?',
  "delete.close": "Close",
  "detail.delete.confirm": "This deletes the project folder with its instructions, memory and project files. Its chats are kept.",
  "section.instructions": "Custom instructions",
  "instructions.hint": "Stored in AGENTS.md in the project folder. The agent loads it automatically in every chat that opens here.",
  "instructions.save": "Save",
  "instructions.saved": "Saved.",
  "instructions.error": "Could not save instructions.",
  "instructions.placeholder": "# Project instructions\n\nDescribe the project, conventions, and anything the agent should always know\u2026",
  "section.knowledge": "Project files",
  "knowledge.hint": "Documents and data the agent can read and analyse in this project (lecture slides, exports, specs). Big files and zips are fine.",
  "knowledge.upload": "Upload files",
  "knowledge.uploadFolder": "Upload folder",
  "upload.dock": "Uploading",
  "upload.title": "Uploading to {name}",
  "upload.titleDone": "Uploaded to {name}",
  "upload.where": "Project files",
  "upload.bgShort": "keeps running in the background",
  "upload.dockDone": "Upload finished",
  "upload.cancel": "Cancel",
  "upload.files": "files",
  "upload.left": "left",
  "upload.failed": "failed",
  "upload.bg": "Keeps running in the background. You can close this and browse around.",
  "knowledge.delete": "Delete",
  "sessions.empty": "No chats yet. Start one with \u201CNew chat\u201D.",
  "session.none.title": "Untitled",
  "loading": "Loading\u2026",
  "error.generic": "Something went wrong.",
  "retry": "Retry",
  "share.title": "Sharing",
  "share.action": "Share\u2026",
  "share.manage": "Manage",
  "share.hint": "People you add can read this project (goal, instructions, memory, files) but not change it.",
  "share.members": "Shared with",
  "share.none": "Not shared with anyone.",
  "share.user": "User name",
  "share.add": "Add",
  "share.remove": "Remove",
  "share.invalid": "Letters, numbers and _ . @ - only (max 64).",
  "share.failed": "Could not update sharing.",
  "shared.title": "Shared with me",
  "shared.badge": "Read-only",
  "shared.by": "from {owner}",
  "shared.noChat": "Chats cannot be started in a shared project.",
  "shared.gone": "This project is no longer shared with you."
};
var zh = {
  "grid.yours": "\u6211\u7684\u9879\u76EE",
  "hero.pinned": "\u5DF2\u56FA\u5B9A",
  "grid.sort.recent": "\u6309\u6700\u8FD1\u6D3B\u52A8\u6392\u5E8F",
  "grid.sort.name": "\u6309\u540D\u79F0\u6392\u5E8F",
  "page.composer": "\u5728 {name} \u4E2D\u65B0\u5EFA\u5BF9\u8BDD",
  "page.send": "\u53D1\u9001",
  "page.sendFailed": "\u53D1\u9001\u5931\u8D25\u3002\u5BF9\u8BDD\u5DF2\u6253\u5F00\uFF0C\u8BF7\u5728\u90A3\u91CC\u8F93\u5165\u3002",
  "page.recent": "\u6700\u8FD1",
  "page.noChats": "\u8FD8\u6CA1\u6709\u5BF9\u8BDD\u3002\u5728\u4E0A\u65B9\u8F93\u5165\u5373\u53EF\u5F00\u59CB\u3002",
  "page.instructions": "\u6307\u4EE4",
  "page.knowledge": "\u9879\u76EE\u6587\u4EF6",
  "page.files": "{n} \u4E2A\u6587\u4EF6",
  "page.view": "\u67E5\u770B",
  "page.notSet": "\u672A\u8BBE\u7F6E",
  "nav": "\u9879\u76EE",
  "goal.title": "\u76EE\u6807",
  "goal.placeholder": "\u8FD9\u4E2A\u9879\u76EE\u662F\u505A\u4EC0\u4E48\u7684\uFF1F\u600E\u6837\u7B97\u5B8C\u6210\uFF1F",
  "goal.empty": "\u8BBE\u7F6E\u76EE\u6807\uFF0C\u672C\u9879\u76EE\u7684\u6BCF\u4E2A\u5BF9\u8BDD\u90FD\u80FD\u770B\u5230\u3002",
  "menu.archive": "\u5F52\u6863",
  "menu.unarchive": "\u4ECE\u5F52\u6863\u6062\u590D",
  "tree.archived": "\u5DF2\u5F52\u6863",
  "menu.more": "\u66F4\u591A",
  "menu.open": "\u6253\u5F00\u9879\u76EE",
  "menu.edit": "\u7F16\u8F91\u540D\u79F0\u548C\u63CF\u8FF0",
  "memory.title": "\u8BB0\u5FC6",
  "memory.hint": "\u4F1A\u8F7D\u5165\u672C\u9879\u76EE\u7684\u6BCF\u4E2A\u5BF9\u8BDD\u3002\u667A\u80FD\u4F53\u5728\u5B66\u5230\u65B0\u4FE1\u606F\u65F6\u4F1A\u6DFB\u52A0\u548C\u66F4\u65B0\u6761\u76EE\uFF0C\u4F60\u4E5F\u53EF\u4EE5\u7F16\u8F91\u3002",
  "memory.edit": "\u7F16\u8F91",
  "memory.placeholder.edit": "- \u6BCF\u884C\u4E00\u6761\u8BB0\u5FC6",
  "knowledge.drop": "\u62D6\u653E\u6587\u4EF6\u5230\u6B64\u5904\uFF0C\u6216\u70B9\u51FB\u4E0A\u4F20",
  "tab.title": "\u9879\u76EE",
  "tab.project": "\u9879\u76EE",
  "tab.project.hint": "\u672C\u9879\u76EE\u7684\u8BB0\u5FC6\u3001\u6307\u4EE4\u4E0E\u77E5\u8BC6\u6587\u4EF6\u2014\u2014\u5728\u6B64\u6253\u5F00\u7684\u6BCF\u6B21\u804A\u5929\u90FD\u4F1A\u81EA\u52A8\u52A0\u8F7D\u3002",
  "header.open": "\u9879\u76EE\u4FE1\u606F",
  "hero.workspaces": "\u5DE5\u4F5C\u533A",
  "hero.chat": "\u804A\u5929\uFF08\u65E0\u6587\u4EF6\uFF09",
  "hero.showAll": "\u663E\u793A\u5168\u90E8 {n} \u4E2A\u2026",
  "hero.showLess": "\u6536\u8D77",
  "menu.moveTo": "\u79FB\u5230\u9879\u76EE",
  "menu.removeFrom": "\u79FB\u51FA\u9879\u76EE",
  "menu.moveFailed": "\u65E0\u6CD5\u79FB\u52A8\u5BF9\u8BDD",
  "empty.title": "\u8FD8\u6CA1\u6709\u9879\u76EE",
  "empty.hint": "\u521B\u5EFA\u4E00\u4E2A\u9879\u76EE\uFF0C\u628A\u804A\u5929\u3001\u6307\u4EE4\u548C\u77E5\u8BC6\u6587\u4EF6\u5F52\u5230\u540C\u4E00\u4E2A\u5DE5\u4F5C\u533A\u3002",
  "create.title": "\u65B0\u5EFA\u9879\u76EE",
  "create.name": "\u540D\u79F0",
  "create.name.placeholder": "\u6211\u7684\u9879\u76EE",
  "create.description": "\u63CF\u8FF0\uFF08\u53EF\u9009\uFF09",
  "create.description.placeholder": "\u8FD9\u4E2A\u9879\u76EE\u662F\u505A\u4EC0\u4E48\u7684\uFF1F",
  "create.submit": "\u521B\u5EFA",
  "create.cancel": "\u53D6\u6D88",
  "create.invalid": "\u540D\u79F0\u9700\u4E3A 1-60 \u4E2A\u5B57\u7B26\uFF08\u5B57\u6BCD\u3001\u6570\u5B57\u3001- _\uFF09\u3002",
  "create.error": "\u65E0\u6CD5\u521B\u5EFA\u9879\u76EE\u3002",
  "detail.back": "\u5168\u90E8\u9879\u76EE",
  "detail.newChat": "\u65B0\u5EFA\u804A\u5929",
  "detail.star": "\u56FA\u5B9A\u5230\u4FA7\u680F",
  "detail.unstar": "\u53D6\u6D88\u56FA\u5B9A",
  "row.pin": "\u56FA\u5B9A\u5728\u4FA7\u680F",
  "row.unpin": "\u53D6\u6D88\u56FA\u5B9A",
  "row.newChat": "\u5728\u6B64\u9879\u76EE\u65B0\u5EFA\u804A\u5929",
  "detail.delete": "\u5220\u9664\u9879\u76EE",
  "delete.title": "\u5220\u9664\u300C{name}\u300D\uFF1F",
  "delete.close": "\u5173\u95ED",
  "detail.delete.confirm": "\u8FD9\u5C06\u5220\u9664\u9879\u76EE\u6587\u4EF6\u5939\u53CA\u5176\u4E2D\u7684\u6307\u4EE4\u3001\u8BB0\u5FC6\u548C\u77E5\u8BC6\u6587\u4EF6\u3002\u5BF9\u8BDD\u4F1A\u4FDD\u7559\u3002",
  "section.instructions": "\u81EA\u5B9A\u4E49\u6307\u4EE4",
  "instructions.hint": "\u5B58\u50A8\u5728\u9879\u76EE\u6587\u4EF6\u5939\u7684 AGENTS.md \u4E2D\u3002\u5728\u6B64\u6253\u5F00\u7684\u6BCF\u6B21\u804A\u5929\u90FD\u4F1A\u81EA\u52A8\u52A0\u8F7D\u3002",
  "instructions.save": "\u4FDD\u5B58",
  "instructions.saved": "\u5DF2\u4FDD\u5B58\u3002",
  "instructions.error": "\u65E0\u6CD5\u4FDD\u5B58\u6307\u4EE4\u3002",
  "instructions.placeholder": "# \u9879\u76EE\u6307\u4EE4\n\n\u63CF\u8FF0\u9879\u76EE\u3001\u7EA6\u5B9A\uFF0C\u4EE5\u53CA\u4EE3\u7406\u5E94\u59CB\u7EC8\u77E5\u9053\u7684\u5185\u5BB9\u2026",
  "section.knowledge": "\u9879\u76EE\u6587\u4EF6",
  "knowledge.hint": "\u4EE3\u7406\u5728\u672C\u9879\u76EE\u4E2D\u53EF\u8BFB\u53D6\u7684\u6587\u4EF6\uFF08\u6587\u6863\u3001\u89C4\u683C\u3001\u53C2\u8003\u8D44\u6599\uFF09\u3002",
  "knowledge.upload": "\u4E0A\u4F20\u6587\u4EF6",
  "knowledge.uploadFolder": "\u4E0A\u4F20\u6587\u4EF6\u5939",
  "upload.dock": "\u4E0A\u4F20\u4E2D",
  "upload.title": "\u6B63\u5728\u4E0A\u4F20\u5230 {name}",
  "upload.titleDone": "\u5DF2\u4E0A\u4F20\u5230 {name}",
  "upload.where": "\u9879\u76EE\u6587\u4EF6",
  "upload.bgShort": "\u5728\u540E\u53F0\u7EE7\u7EED",
  "upload.dockDone": "\u4E0A\u4F20\u5B8C\u6210",
  "upload.cancel": "\u53D6\u6D88",
  "upload.files": "\u4E2A\u6587\u4EF6",
  "upload.left": "\u5269\u4F59",
  "upload.failed": "\u5931\u8D25",
  "upload.bg": "\u4E0A\u4F20\u5728\u540E\u53F0\u7EE7\u7EED\uFF0C\u53EF\u4EE5\u5173\u95ED\u6B64\u7A97\u53E3\u3002",
  "knowledge.delete": "\u5220\u9664",
  "sessions.empty": "\u8FD8\u6CA1\u6709\u804A\u5929\u3002\u7528\u300C\u65B0\u5EFA\u804A\u5929\u300D\u5F00\u59CB\u3002",
  "session.none.title": "\u672A\u547D\u540D",
  "loading": "\u52A0\u8F7D\u4E2D\u2026",
  "error.generic": "\u51FA\u9519\u4E86\u3002",
  "retry": "\u91CD\u8BD5",
  "share.title": "\u5171\u4EAB",
  "share.action": "\u5171\u4EAB\u2026",
  "share.manage": "\u7BA1\u7406",
  "share.hint": "\u4F60\u6DFB\u52A0\u7684\u4EBA\u53EF\u4EE5\u67E5\u770B\u6B64\u9879\u76EE\uFF08\u76EE\u6807\u3001\u8BF4\u660E\u3001\u8BB0\u5FC6\u3001\u6587\u4EF6\uFF09\uFF0C\u4F46\u4E0D\u80FD\u4FEE\u6539\u3002",
  "share.members": "\u5171\u4EAB\u7ED9",
  "share.none": "\u5C1A\u672A\u5171\u4EAB\u7ED9\u4EFB\u4F55\u4EBA\u3002",
  "share.user": "\u7528\u6237\u540D",
  "share.add": "\u6DFB\u52A0",
  "share.remove": "\u79FB\u9664",
  "share.invalid": "\u4EC5\u9650\u5B57\u6BCD\u3001\u6570\u5B57\u548C _ . @ -\uFF08\u6700\u591A 64 \u4E2A\u5B57\u7B26\uFF09\u3002",
  "share.failed": "\u65E0\u6CD5\u66F4\u65B0\u5171\u4EAB\u8BBE\u7F6E\u3002",
  "shared.title": "\u4E0E\u6211\u5171\u4EAB",
  "shared.badge": "\u53EA\u8BFB",
  "shared.by": "\u6765\u81EA {owner}",
  "shared.noChat": "\u65E0\u6CD5\u5728\u5171\u4EAB\u9879\u76EE\u4E2D\u5F00\u59CB\u804A\u5929\u3002",
  "shared.gone": "\u6B64\u9879\u76EE\u5DF2\u4E0D\u518D\u4E0E\u4F60\u5171\u4EAB\u3002"
};

// src/client/state/selection.ts
var import_react2 = require("react");
var selectedSlug = null;
var selectionListeners = /* @__PURE__ */ new Set();
function selectProject(slug) {
  if (selectedSlug === slug) return;
  selectedSlug = slug;
  for (const l of selectionListeners) l();
}
function getSelectedSlug() {
  return selectedSlug;
}
function subscribeSelection(cb) {
  selectionListeners.add(cb);
  return () => {
    selectionListeners.delete(cb);
  };
}
function useSelection() {
  return (0, import_react2.useSyncExternalStore)(subscribeSelection, () => selectedSlug, () => selectedSlug);
}

// src/client/plugin/keepViewAcrossReloads.ts
function keepViewAcrossReloads(ctx) {
  ctx.effect(() => {
    var _a2;
    const KEY = "dshpx.view";
    const ours = (id) => !!id && (id === PANEL_ID || id.startsWith(PANEL_ID + ":"));
    let timer;
    let restoring = true;
    const save = () => {
      if (restoring) return;
      const panel = ctx.layout.panelInfo.getSnapshot().activePanelId;
      clearTimeout(timer);
      try {
        if (ours(panel)) sessionStorage.setItem(KEY, JSON.stringify({ panel, slug: getSelectedSlug() }));
        else timer = setTimeout(() => {
          try {
            sessionStorage.removeItem(KEY);
          } catch {
          }
        }, 300);
      } catch {
      }
    };
    let saved = null;
    try {
      saved = JSON.parse((_a2 = sessionStorage.getItem(KEY)) != null ? _a2 : "null");
    } catch {
    }
    let tries = 0;
    const restore = () => {
      if (!saved) {
        restoring = false;
        return;
      }
      try {
        ctx.layout.selectPanel(saved.panel);
        selectProject(saved.slug);
        restoring = false;
        save();
      } catch {
        if (++tries < 50) timer = setTimeout(restore, 100);
        else restoring = false;
      }
    };
    timer = setTimeout(restore, 0);
    const offPanel = ctx.layout.panelInfo.subscribe(save);
    const offSel = subscribeSelection(save);
    return () => {
      clearTimeout(timer);
      offPanel();
      offSel();
    };
  }, "deep-projects: keep view across reloads");
}

// src/client/hero/HeroPickerChip.tsx
var import_react7 = require("react");
var import_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/hero/heroMenuState.ts
var import_react3 = require("react");
var heroMenu = { open: false, anchor: null, selected: void 0, subs: /* @__PURE__ */ new Set() };
function setHeroMenu(open, anchor, selected) {
  heroMenu.open = open;
  if (anchor !== void 0) heroMenu.anchor = anchor;
  if (selected !== void 0 || open) heroMenu.selected = selected;
  for (const fn of heroMenu.subs) fn();
}
function useHeroMenuOpen() {
  return (0, import_react3.useSyncExternalStore)((cb) => {
    heroMenu.subs.add(cb);
    return () => {
      heroMenu.subs.delete(cb);
    };
  }, () => heroMenu.open);
}

// src/client/hero/useLiveProjects.ts
var import_react5 = require("react");

// src/client/state/sharing.ts
var sharingEnabled = false;
function setSharingEnabled(on) {
  sharingEnabled = on;
}
var isRef = (s) => !!s && s.includes(":");
var USER_NAME_RE = /^[A-Za-z0-9_@-][A-Za-z0-9_.@-]{0,63}$/;

// src/client/api/hostApi.ts
var apiUrl = (p) => "/api/deep-projects/" + p;
async function getJson(path) {
  const res = await fetch(apiUrl(path), { headers: { accept: "application/json" } });
  const d = await res.json();
  if (path === "list") setSharingEnabled((d == null ? void 0 : d.sharing) === true);
  return d;
}
async function postJson(path, body) {
  const res = await fetch(apiUrl(path), {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: body === void 0 ? void 0 : JSON.stringify(body)
  });
  return res.json();
}

// src/client/state/projectsChanged.ts
var import_react4 = require("react");
var projectsChangedListeners = /* @__PURE__ */ new Set();
function notifyProjectsChanged() {
  for (const fn of projectsChangedListeners) fn();
}
function useOnProjectsChanged(fn) {
  (0, import_react4.useEffect)(() => {
    projectsChangedListeners.add(fn);
    return () => {
      projectsChangedListeners.delete(fn);
    };
  }, [fn]);
}

// src/client/hero/useLiveProjects.ts
function useLiveProjects() {
  const [rows, setRows] = (0, import_react5.useState)([]);
  const load = (0, import_react5.useCallback)(() => {
    getJson("list").then((r) => {
      var _a2;
      setRows((r == null ? void 0 : r.ok) ? (_a2 = r.projects) != null ? _a2 : [] : []);
    }).catch(() => {
      setRows([]);
    });
  }, []);
  (0, import_react5.useEffect)(load, [load]);
  useOnProjectsChanged(load);
  return (0, import_react5.useMemo)(() => rows.filter((r) => r.path && !r.archived).sort((a, b) => Number(!!b.starred) - Number(!!a.starred) || a.name.localeCompare(b.name)), [rows]);
}

// src/client/state/appContext.ts
var appCtx = null;
function setAppContext(ctx) {
  appCtx = ctx;
}

// src/client/hero/workspaces.ts
function workspaceList() {
  var _a2, _b;
  return (_b = (_a2 = appCtx) == null ? void 0 : _a2.get("workspaces")) == null ? void 0 : _b.list.getSnapshot();
}
function workspaceTitle(title, localizedDefault) {
  return title === "default-workspace" ? localizedDefault : title;
}

// src/client/state/chatAssignments.ts
var import_react6 = require("react");
var assignments = /* @__PURE__ */ new Map();
var assignmentListeners = /* @__PURE__ */ new Set();
function setAssignments(list) {
  const m = /* @__PURE__ */ new Map();
  for (const a of list) m.set(a.sessionId, a.slug);
  assignments = m;
  for (const l of assignmentListeners) l();
}
function useAssignments() {
  return (0, import_react6.useSyncExternalStore)(
    (cb) => {
      assignmentListeners.add(cb);
      return () => {
        assignmentListeners.delete(cb);
      };
    },
    () => assignments
  );
}

// src/client/sessions/sessionRows.ts
function cwdOf(row) {
  var _a2, _b;
  return (_b = (_a2 = row == null ? void 0 : row.projectionValues) == null ? void 0 : _a2.workingDirectory) != null ? _b : row == null ? void 0 : row.cwd;
}
var EMPTY_SESSIONS = { byId: {}, all: [] };
function sessionTitle(row, t) {
  var _a2;
  return ((_a2 = row.title) == null ? void 0 : _a2.trim()) || t("session.none.title");
}
function cwdInProject(p, cwd) {
  if (!cwd || !p.path) return false;
  return cwd === p.path || cwd.startsWith(p.path + "/");
}
function chatInProject(p, row) {
  const a = assignments.get(row.id);
  if (a !== void 0) return a === p.slug;
  return cwdInProject(p, cwdOf(row));
}
function sessionsFor(project, all) {
  if (!project) return [];
  return all.filter((r) => !r.blank && r.origin !== "subagent").filter((r) => chatInProject(project, r)).sort((a, b) => b.updatedAt - a.updatedAt);
}
function projectOfSession(projects, row) {
  if (!row) return void 0;
  const a = assignments.get(row.id);
  if (a !== void 0) return projects.find((p) => p.slug === a);
  const cwd = cwdOf(row);
  return cwd ? projects.find((p) => cwdInProject(p, cwd)) : void 0;
}
function lastActive(p, all) {
  return Math.max(new Date(p.createdAt).getTime() || 0, ...sessionsFor(p, all).map((r) => r.updatedAt));
}

// src/client/hero/HeroPickerChip.tsx
var import_jsx_runtime = require("react/jsx-runtime");
function HeroPickerChip(props) {
  var _a2, _b, _c, _d;
  const { sessionId, useSessions } = props;
  const row = useSessions((s) => s.byId[sessionId]);
  const projects = useLiveProjects();
  useAssignments();
  const open = useHeroMenuOpen();
  const wsList = (_b = (_a2 = appCtx) == null ? void 0 : _a2.get("workspaces")) == null ? void 0 : _b.list;
  const ws = (0, import_react7.useSyncExternalStore)((cb) => {
    var _a3;
    return (_a3 = wsList == null ? void 0 : wsList.subscribe(cb)) != null ? _a3 : (() => {
    });
  }, () => wsList == null ? void 0 : wsList.getSnapshot());
  const tc = appCtx.locale.bind("conversation");
  const project = projectOfSession(projects, row);
  const workspace = project ? void 0 : (_c = ws == null ? void 0 : ws.items) == null ? void 0 : _c.find((w) => w.sessionIds.includes(sessionId));
  const label = (_d = project == null ? void 0 : project.name) != null ? _d : workspace ? workspaceTitle(workspace.title, tc("workspace.defaultName")) : tc("hero.chooseWorkspace");
  return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(
    "button",
    {
      className: "dshpx-hero-chip",
      type: "button",
      "aria-label": tc("hero.chooseWorkspace"),
      "aria-haspopup": "menu",
      "aria-expanded": open,
      onClick: (e) => {
        setHeroMenu(!open, e.currentTarget, project ? "p:" + project.slug : workspace == null ? void 0 : workspace.workspaceId);
      },
      children: [
        project ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.IconGoalOutlineRegular, { size: 16 }) : workspace ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.IconFolderOpenRegular, { size: 16 }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.IconFolderCloseRegular, { size: 16 }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: label }),
        /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_dsh_client_ui_primitives.IconChevronDownOutlineRegular, { size: 12, className: "dshpx-hero-chevron" })
      ]
    }
  );
}

// src/client/state/moveTargets.ts
var moveTargets = [];
function setMoveTargets(rows) {
  moveTargets = rows;
}

// src/client/hero/wrapComposerBar.tsx
var import_jsx_runtime2 = require("react/jsx-runtime");
function wrapComposerBar(Stock) {
  return function DeepProjectsComposerBar(props) {
    var _a2, _b;
    const sid = props.sessionId;
    if (props.disabled !== true || props.variant !== "hero" || !sid || !appCtx) return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Stock, { ...props });
    const row = (_a2 = appCtx.get("sessions")) == null ? void 0 : _a2.list.getSnapshot().byId[sid];
    if (!projectOfSession(moveTargets, row) || ((_b = workspaceList()) == null ? void 0 : _b.items.some((w) => w.sessionIds.includes(sid)))) return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Stock, { ...props });
    const { disabled: _d, workspacePickerOpen: _o, onRequestWorkspace: _r, ...rest } = props;
    return /* @__PURE__ */ (0, import_jsx_runtime2.jsx)(Stock, { ...rest, placeholder: appCtx.locale.bind("conversation")("placeholder.hero") });
  };
}

// src/client/hero/wrapStockSlot.ts
function wrapStockSlot(ctx, name, wrap) {
  let entry;
  let original;
  let timer;
  let tries = 0;
  let warned = false;
  const attempt = () => {
    var _a2, _b, _c;
    entry = (_c = (_b = (_a2 = ctx.slots).entriesOfSlot) == null ? void 0 : _b.call(_a2, name)) == null ? void 0 : _c[0];
    if (!entry) {
      if (++tries < 40) {
        timer = setTimeout(attempt, 250);
        return;
      }
      if (!warned) {
        warned = true;
        console.warn(`deep-projects: slot "${name}" never appeared (waited ~10s) \u2014 the related project feature will not activate. A dsh update likely renamed or removed it.`);
      }
      return;
    }
    original = entry.component;
    entry.component = wrap(original);
  };
  attempt();
  return () => {
    clearTimeout(timer);
    if (entry && original) entry.component = original;
  };
}

// src/client/hero/wrapWorkspacePicker.tsx
var import_react8 = require("react");
var import_dsh_client_ui_primitives3 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/hero/pickerMenuItems.tsx
var import_dsh_client_ui_primitives2 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime3 = require("react/jsx-runtime");
var PICKER_LIMIT = 5;
var SCRATCH_SLUG = "Chat";
function sortProjectsByRecency(projects, sessions) {
  return projects.map((p) => ({ p, at: lastActive(p, sessions) })).sort((x, y) => Number(!!y.p.starred) - Number(!!x.p.starred) || y.at - x.at).map((x) => x.p);
}
function sortWorkspacesByRecency(workspaces, sessionsById) {
  return [...workspaces].map((w) => ({ w, at: Math.max(0, ...w.sessionIds.map((id) => {
    var _a2, _b;
    return (_b = (_a2 = sessionsById[id]) == null ? void 0 : _a2.updatedAt) != null ? _b : 0;
  })) })).sort((x, y) => y.at - x.at).map((x) => x.w);
}
function limitVisible(list, idOf, all, selectedId) {
  if (all || list.length <= PICKER_LIMIT) return list;
  const head = list.slice(0, PICKER_LIMIT);
  const sel = list.find((x) => idOf(x) === selectedId);
  return sel && !head.includes(sel) ? [...head.slice(0, PICKER_LIMIT - 1), sel] : head;
}
function showMoreRow(t, id, total, expanded) {
  return total <= PICKER_LIMIT ? [] : [{ id, label: expanded ? t("hero.showLess") : t("hero.showAll").replace("{n}", String(total)), icon: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives2.IconChevronDownOutlineRegular, { size: 16 }) }];
}
function buildPickerItems(input) {
  const { t, tWorkspace, scratch, projectRows, workspaceRows, showAll, selectedId } = input;
  const pRows = limitVisible(projectRows, (p) => "p:" + p.slug, showAll.projects, selectedId);
  const wRows = limitVisible(workspaceRows, (w) => w.workspaceId, showAll.workspaces, selectedId);
  return [
    ...scratch ? [{ id: "p:" + SCRATCH_SLUG, label: t("hero.chat"), icon: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives2.IconNewChatOutlineRegular, { size: 16 }) }] : [],
    ...projectRows.length === 0 ? [] : [
      { type: "label", id: "label:projects", text: t("nav") },
      ...pRows.map((p) => ({ id: "p:" + p.slug, label: p.name, icon: p.starred ? /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives2.IconPinFillRegular, { size: 16 }) : /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives2.IconGoalOutlineRegular, { size: 16 }) })),
      ...showMoreRow(t, "::moreProjects", projectRows.length, showAll.projects)
    ],
    ...workspaceRows.length === 0 ? [] : [
      { type: "label", id: "label:workspaces", text: t("hero.workspaces") },
      ...wRows.map((w) => ({ id: w.workspaceId, label: workspaceTitle(w.title, tWorkspace("workspace.defaultName")), icon: /* @__PURE__ */ (0, import_jsx_runtime3.jsx)(import_dsh_client_ui_primitives2.IconFolderCloseRegular, { size: 16 }) })),
      ...showMoreRow(t, "::moreWorkspaces", workspaceRows.length, showAll.workspaces)
    ]
  ];
}

// src/client/sessions/chatActions.ts
async function startProjectChat(cwd) {
  const ctx = appCtx;
  if (!ctx) return;
  try {
    const sessions = ctx.get("sessions");
    const id = await sessions.create({ cwd });
    const ws = ctx.get("uiWorkspace");
    ws.openSession(id);
  } catch (e) {
    console.error("deep-projects: could not start project chat", e);
  }
}
function openChat(id) {
  const ws = appCtx.get("uiWorkspace");
  ws.openSession(id);
  appCtx.layout.selectPanel(null);
}
async function sendProjectChat(cwd, text, draftId) {
  const sessions = appCtx.get("sessions");
  const id = draftId != null ? draftId : await sessions.create({ cwd });
  openChat(id);
  const r = await sessions.using(id, { source: "controllerOperation" }, async (ref) => {
    const b = await ref.ready;
    return b.session.prompt([{ type: "text", text }], "queue");
  }).catch(() => null);
  return !!(r == null ? void 0 : r.ok);
}

// src/client/state/pendingRequests.ts
var pendingRequests = { edit: null, share: null, create: false };

// src/client/hero/wrapWorkspacePicker.tsx
var import_jsx_runtime4 = require("react/jsx-runtime");
var scratchRequested = false;
function wrapWorkspacePicker(Stock) {
  const empty = /* @__PURE__ */ new WeakMap();
  return function DeepProjectsPicker(props) {
    useAssignments();
    const ours = useHeroMenuOpen();
    const [adding, setAdding] = (0, import_react8.useState)(false);
    const projects = useLiveProjects();
    const workspaces = props.useWorkspaces((s) => s.items);
    const t = appCtx.locale.bind("projects");
    const close = () => {
      setHeroMenu(false);
      setShowAll({ projects: false, workspaces: false });
      props.onClose();
    };
    const [showAll, setShowAll] = (0, import_react8.useState)({ projects: false, workspaces: false });
    const sessionsList = appCtx.get("sessions").list;
    const snap = (0, import_react8.useSyncExternalStore)((cb) => sessionsList.subscribe(cb), () => sessionsList.getSnapshot());
    const rows = (0, import_react8.useMemo)(() => Object.values(snap.byId), [snap]);
    const scratch = projects.find((p) => p.slug === SCRATCH_SLUG);
    (0, import_react8.useEffect)(() => {
      if (!(props.open || ours) || scratch || scratchRequested || projects.length === 0) return;
      scratchRequested = true;
      void postJson("create", { name: SCRATCH_SLUG }).then(() => {
        notifyProjectsChanged();
      }).catch(() => {
        scratchRequested = false;
      });
    }, [props.open, ours, scratch, projects.length]);
    const selectedId = ours ? heroMenu.selected : props.selectedId;
    const projectRows = sortProjectsByRecency(projects.filter((p) => p.slug !== SCRATCH_SLUG), rows);
    const workspaceRows = sortWorkspacesByRecency(workspaces, snap.byId);
    const items = buildPickerItems({
      t,
      tWorkspace: props.t,
      scratch,
      projectRows,
      workspaceRows,
      showAll,
      selectedId
    });
    const onSelect = (id) => {
      if (id === "::moreProjects") {
        setShowAll((v) => ({ ...v, projects: !v.projects }));
        return;
      }
      if (id === "::moreWorkspaces") {
        setShowAll((v) => ({ ...v, workspaces: !v.workspaces }));
        return;
      }
      close();
      if (id === "::add") setAdding(true);
      else if (id === "::newProject") {
        pendingRequests.create = true;
        selectProject(null);
        appCtx.layout.selectPanel(PANEL_ID);
        notifyProjectsChanged();
      } else if (id.startsWith("p:")) {
        const p = projects.find((x) => "p:" + x.slug === id);
        if (p == null ? void 0 : p.path) void startProjectChat(p.path);
      } else props.onPick(id);
    };
    const emptyWorkspaces = (0, import_react8.useCallback)((sel) => props.useWorkspaces((s) => {
      let e = empty.get(s);
      if (!e) {
        e = { ...s, items: [], phase: "ready" };
        empty.set(s, e);
      }
      return sel(e);
    }), [props.useWorkspaces]);
    return /* @__PURE__ */ (0, import_jsx_runtime4.jsxs)(import_jsx_runtime4.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(
        import_dsh_client_ui_primitives3.Menu,
        {
          open: (props.open || ours) && !adding,
          anchor: null,
          items,
          footer: [
            { id: "::newProject", label: t("create.title"), icon: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives3.IconGoalOutlineRegular, { size: 16 }) },
            { id: "::add", label: props.t("menu.addWorkspace"), icon: /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(import_dsh_client_ui_primitives3.IconFolderCloseRegular, { size: 16 }) }
          ],
          selectedId,
          onSelect,
          onClose: close,
          side: "bottom",
          portal: true,
          getAnchorRect: () => {
            var _a2, _b, _c;
            return (_c = (_b = ours ? heroMenu.anchor : (_a2 = props.anchorRef) == null ? void 0 : _a2.current) == null ? void 0 : _b.getBoundingClientRect()) != null ? _c : null;
          }
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime4.jsx)(Stock, { ...props, open: adding, onClose: () => {
        setAdding(false);
      }, useWorkspaces: emptyWorkspaces })
    ] });
  };
}

// src/client/plugin/registerHeroPicker.ts
function registerHeroPicker(ctx) {
  ctx.effect(() => {
    ctx.slots.inject(
      "conversation.hero.options",
      () => ctx.slots.register({ name: "conversation.hero.options", id: "deep-projects.picker", locale: "projects" }, HeroPickerChip)
    );
  }, "deep-projects: hero picker chip");
  ctx.effect(() => wrapStockSlot(ctx, "conversation.hero.workspace", wrapWorkspacePicker), "deep-projects: hero picker menu");
  ctx.effect(() => wrapStockSlot(ctx, "conversation.composer.bar", wrapComposerBar), "deep-projects: project chat input");
}

// src/client/plugin/registerMoveChatMenu.ts
function registerMoveChatMenu(ctx, t) {
  ctx.effect(() => ctx.contextMenus.register({
    id: "deep-projects.move",
    target: "session",
    order: 450,
    observe: () => [ctx.sessions.list],
    resolve: ({ sessionId }) => {
      var _a2;
      const row = ctx.sessions.list.getSnapshot().byId[sessionId];
      const cwd = (_a2 = cwdOf(row)) != null ? _a2 : "";
      const rows = moveTargets.filter((p) => p.path && !p.archived);
      const a = assignments.get(sessionId);
      const current = a !== void 0 ? rows.find((p) => p.slug === a) : rows.find((p) => !!cwd && (cwd === p.path || cwd.startsWith(p.path + "/")));
      const move = (slug) => async () => {
        var _a3;
        const sessions = ctx.sessions;
        const r = await sessions.using(sessionId, { source: "controllerOperation" }, () => postJson("move", { sessionId, slug }));
        if (!(r == null ? void 0 : r.ok)) throw new Error((_a3 = r == null ? void 0 : r.error) != null ? _a3 : "move failed");
        await sessions.refreshProjections(sessionId).catch(() => {
        });
        notifyProjectsChanged();
      };
      return [
        {
          id: "move",
          label: t("menu.moveTo"),
          icon: { key: "deep-projects.open" },
          disabled: rows.length === 0,
          children: rows.map((p) => p === current ? { id: p.slug, label: p.name, icon: { key: "deep-projects.check" }, run: () => {
          } } : { id: p.slug, label: p.name, run: move(p.slug), failureLabel: t("menu.moveFailed") })
        },
        ...current ? [{ id: "remove", label: t("menu.removeFrom"), icon: { key: "deep-projects.archive" }, run: move(null), failureLabel: t("menu.moveFailed") }] : []
      ];
    }
  }), "deep-projects: move chat menu");
}

// src/client/plugin/registerProjectMenu.tsx
var import_dsh_client_ui_primitives5 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/components/confirmDelete.tsx
var import_client = require("react-dom/client");
var import_dsh_client_ui_primitives4 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime5 = require("react/jsx-runtime");
function confirmDelete(name) {
  const t = appCtx.locale.bind("projects");
  const host = document.body.appendChild(document.createElement("div"));
  const root = (0, import_client.createRoot)(host);
  return new Promise((resolve) => {
    const done = (ok) => {
      root.unmount();
      host.remove();
      resolve(ok);
    };
    root.render(
      /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(
        import_dsh_client_ui_primitives4.Modal,
        {
          open: true,
          onClose: () => {
            done(false);
          },
          title: t("delete.title").replace("{name}", name),
          closeLabel: t("delete.close"),
          description: t("detail.delete.confirm"),
          footer: /* @__PURE__ */ (0, import_jsx_runtime5.jsxs)(import_jsx_runtime5.Fragment, { children: [
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_dsh_client_ui_primitives4.Button, { variant: "outline", onClick: () => {
              done(false);
            }, children: t("create.cancel") }),
            /* @__PURE__ */ (0, import_jsx_runtime5.jsx)(import_dsh_client_ui_primitives4.Button, { variant: "primary", className: "dshpx-danger-btn", autoFocus: true, onClick: () => {
              done(true);
            }, children: t("detail.delete") })
          ] })
        }
      )
    );
  });
}

// src/client/menus/contextMenus.ts
var contextMenuService = () => appCtx.contextMenus;
function pointOf(e) {
  const r = e.currentTarget.getBoundingClientRect();
  return { x: r.left, y: r.bottom };
}
function toggleMenu(kind, value, match, point) {
  const active = contextMenuService().active.getSnapshot();
  if ((active == null ? void 0 : active.kind) === kind && match(active.value)) contextMenuService().close();
  else contextMenuService().open({ kind, value }, point);
}
function openChatMenu(e, sessionId, displayTitle) {
  e.stopPropagation();
  toggleMenu("session", { sessionId, displayTitle }, (v) => v.sessionId === sessionId, pointOf(e));
}
function openProjectMenu(e, p) {
  e.stopPropagation();
  toggleMenu("dsh-project", { slug: p.slug, name: p.name, path: p.path, starred: !!p.starred, archived: !!p.archived }, (v) => v.slug === p.slug, pointOf(e));
}
function showProject(slug) {
  selectProject(slug);
  appCtx.layout.selectPanel(PANEL_ID);
}

// src/client/plugin/registerProjectMenu.tsx
function registerProjectMenu(ctx, t) {
  ctx.slots.inject("contextMenu.icon", function* () {
    for (const [key, Icon] of Object.entries({
      "deep-projects.open": import_dsh_client_ui_primitives5.IconFolderOpenRegular,
      "deep-projects.newChat": import_dsh_client_ui_primitives5.IconNewChatOutlineRegular,
      "deep-projects.edit": import_dsh_client_ui_primitives5.IconEditOutlineRegular,
      "deep-projects.pin": import_dsh_client_ui_primitives5.IconPinOutlineRegular,
      "deep-projects.unpin": import_dsh_client_ui_primitives5.IconPinFillRegular,
      "deep-projects.delete": import_dsh_client_ui_primitives5.IconTrashOutlineRegular,
      "deep-projects.archive": import_dsh_client_ui_primitives5.IconArchiveOutlineRegular,
      "deep-projects.unarchive": import_dsh_client_ui_primitives5.IconUnarchiveOutlineRegular,
      "deep-projects.check": import_dsh_client_ui_primitives5.IconCheckOutlineRegular
    })) yield ctx.slots.register({ name: "contextMenu.icon", key }, Icon);
  });
  ctx.effect(() => ctx.contextMenus.register({
    id: "deep-projects.actions",
    target: "dsh-project",
    order: 100,
    resolve: (p) => [
      { id: "open", label: t("menu.open"), icon: { key: "deep-projects.open" }, run: () => showProject(p.slug) },
      {
        id: "newChat",
        label: t("detail.newChat"),
        icon: { key: "deep-projects.newChat" },
        disabled: !p.path,
        run: () => {
          if (p.path) void startProjectChat(p.path);
        }
      },
      {
        id: "edit",
        label: t("menu.edit"),
        icon: { key: "deep-projects.edit" },
        separatorBefore: true,
        run: () => {
          pendingRequests.edit = p.slug;
          showProject(p.slug);
          notifyProjectsChanged();
        }
      },
      ...sharingEnabled ? [{
        id: "share",
        label: t("share.action"),
        icon: { key: "deep-projects.open" },
        run: () => {
          pendingRequests.share = p.slug;
          showProject(p.slug);
          notifyProjectsChanged();
        }
      }] : [],
      ...p.archived ? [] : [{
        id: "pin",
        label: p.starred ? t("row.unpin") : t("row.pin"),
        icon: { key: p.starred ? "deep-projects.unpin" : "deep-projects.pin" },
        run: async () => {
          await postJson("star?slug=" + encodeURIComponent(p.slug), { starred: !p.starred });
          notifyProjectsChanged();
        }
      }],
      {
        id: "archive",
        label: p.archived ? t("menu.unarchive") : t("menu.archive"),
        icon: { key: p.archived ? "deep-projects.unarchive" : "deep-projects.archive" },
        run: async () => {
          await postJson("archive?slug=" + encodeURIComponent(p.slug), { archived: !p.archived });
          notifyProjectsChanged();
        }
      },
      {
        id: "delete",
        label: t("detail.delete"),
        icon: { key: "deep-projects.delete" },
        danger: true,
        separatorBefore: true,
        run: async () => {
          if (!await confirmDelete(p.name)) return;
          await postJson("delete?force=1&slug=" + encodeURIComponent(p.slug));
          if (getSelectedSlug() === p.slug) selectProject(null);
          notifyProjectsChanged();
        }
      }
    ]
  }), "deep-projects: project menu");
}

// src/client/pages/ProjectsPanel.tsx
var import_react22 = require("react");

// src/client/pages/ProjectPage.tsx
var import_react18 = require("react");
var import_dsh_client_ui_primitives15 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/components/ErrorBox.tsx
var import_jsx_runtime6 = require("react/jsx-runtime");
function ErrorBox({ t, message, onRetry }) {
  return /* @__PURE__ */ (0, import_jsx_runtime6.jsxs)("div", { className: "dshpx-notice", children: [
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("span", { children: message || t("error.generic") }),
    /* @__PURE__ */ (0, import_jsx_runtime6.jsx)("button", { className: "dshpx-btn dshpx-btn-ghost dshpx-btn-sm", onClick: onRetry, children: t("retry") })
  ] });
}

// src/client/composer/useDraftSession.ts
var import_react9 = require("react");
function useDraftSession(cwd) {
  const [id, setId] = (0, import_react9.useState)(null);
  (0, import_react9.useEffect)(() => {
    setId(null);
    if (!cwd) return;
    let live = true;
    const rows = Object.values(appCtx.sessions.list.getSnapshot().byId);
    const blank = rows.find((r) => r.blank && r.origin !== "subagent" && cwdOf(r) === cwd);
    void appCtx.get("sessions").create({ cwd, ...blank ? { sessionId: blank.id } : {} }).then((nid) => {
      if (live) setId(nid);
    }).catch(() => {
      if (live && blank) setId(blank.id);
    });
    return () => {
      live = false;
    };
  }, [cwd]);
  return id;
}

// src/client/pages/ProjectBreadcrumbs.tsx
var import_dsh_client_ui_primitives6 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime7 = require("react/jsx-runtime");
function ProjectBreadcrumbs({ t, detail, onTogglePin }) {
  return /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("div", { className: "dshpx-crumbs", children: [
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "dshpx-icon-btn dshpx-back", title: t("detail.back"), "aria-label": t("detail.back"), onClick: () => selectProject(null), children: /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_dsh_client_ui_primitives6.IconChevronLeftOutlineRegular, { size: 16 }) }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "dshpx-crumb", onClick: () => selectProject(null), children: t("tree.title") }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "dshpx-crumb-sep", children: "/" }),
    detail && /* @__PURE__ */ (0, import_jsx_runtime7.jsxs)("button", { type: "button", className: "dshpx-crumb dshpx-crumb-cur", "aria-haspopup": "menu", onClick: (e) => openProjectMenu(e, detail), children: [
      detail.name,
      " ",
      /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_dsh_client_ui_primitives6.IconChevronDownOutlineRegular, { size: 14 })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("span", { className: "dshpx-crumbs-end", children: detail && !detail.archived && /* @__PURE__ */ (0, import_jsx_runtime7.jsx)("button", { type: "button", className: "dshpx-icon-btn", title: detail.starred ? t("detail.unstar") : t("detail.star"), onClick: () => onTogglePin(), children: detail.starred ? /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_dsh_client_ui_primitives6.IconPinFillRegular, { size: 16, className: "dshpx-pin-on" }) : /* @__PURE__ */ (0, import_jsx_runtime7.jsx)(import_dsh_client_ui_primitives6.IconPinOutlineRegular, { size: 16 }) }) })
  ] });
}

// src/client/pages/ProjectComposer.tsx
var import_dsh_client_ui_primitives7 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/composer/ModelPicker.tsx
var import_react10 = require("react");
var import_jsx_runtime8 = require("react/jsx-runtime");
var modelPickerWarned = false;
function ModelPicker({ sessionId }) {
  var _a2, _b, _c;
  const [ready, setReady] = (0, import_react10.useState)(false);
  (0, import_react10.useEffect)(() => {
    setReady(false);
    let ref;
    try {
      ref = appCtx.sessions.retain(sessionId, { source: "controllerOperation" });
    } catch {
      return;
    }
    let live = true;
    ref.ready.then(() => {
      if (live) setReady(true);
    }).catch(() => {
    });
    return () => {
      live = false;
      ref == null ? void 0 : ref.release();
    };
  }, [sessionId]);
  const entry = (_c = (_b = (_a2 = appCtx.slots).entriesOfSlot) == null ? void 0 : _b.call(_a2, "conversation.input.model")) == null ? void 0 : _c[0];
  const injected = (0, import_react10.useMemo)(() => {
    var _a3;
    if (!ready || !entry) return void 0;
    try {
      return (_a3 = entry.inject) == null ? void 0 : _a3.call(entry, sessionId);
    } catch {
      return void 0;
    }
  }, [entry, sessionId, ready]);
  if (!entry) {
    if (!modelPickerWarned) {
      modelPickerWarned = true;
      console.warn(`deep-projects: no "conversation.input.model" slot found \u2014 the project composer's model picker is unavailable (chats use the default model).`);
    }
    return null;
  }
  if (!injected) return null;
  const Picker = entry.component;
  return /* @__PURE__ */ (0, import_jsx_runtime8.jsx)(Picker, { locked: false, ...injected, t: appCtx.locale.bind("model"), renderSlot: (_n, _p, o) => {
    var _a3;
    return (_a3 = o == null ? void 0 : o.fallback) != null ? _a3 : null;
  } });
}

// src/client/pages/ProjectComposer.tsx
var import_jsx_runtime9 = require("react/jsx-runtime");
function ProjectComposer({ t, detail, text, onTextChange, sending, sendFailed, draftId, onSend }) {
  return /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "dshpx-composer", children: [
    /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(
      "textarea",
      {
        value: text,
        rows: 2,
        disabled: sending || !detail.path,
        autoFocus: true,
        placeholder: t("page.composer").replace("{name}", detail.name),
        onChange: (e) => onTextChange(e.target.value),
        onKeyDown: (e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            onSend();
          }
        }
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime9.jsxs)("div", { className: "dshpx-composer-foot", children: [
      draftId && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(ModelPicker, { sessionId: draftId }),
      sendFailed && /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("span", { className: "dshpx-err", children: t("page.sendFailed") }),
      /* @__PURE__ */ (0, import_jsx_runtime9.jsx)("button", { type: "button", className: "dshpx-send", title: t("page.send"), "aria-label": t("page.send"), disabled: !text.trim() || sending, onClick: () => onSend(), children: /* @__PURE__ */ (0, import_jsx_runtime9.jsx)(import_dsh_client_ui_primitives7.IconSendOutlineRegular, { size: 16 }) })
    ] })
  ] });
}

// src/client/pages/ProjectModal.tsx
var import_dsh_client_ui_primitives11 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/dialogs/EditProject.tsx
var import_react11 = require("react");
var import_jsx_runtime10 = require("react/jsx-runtime");
function EditProject({ t, detail, onDone }) {
  var _a2, _b;
  const [v, setV] = (0, import_react11.useState)({ name: detail.name, description: (_a2 = detail.description) != null ? _a2 : "", goal: (_b = detail.goal) != null ? _b : "" });
  const [err, setErr] = (0, import_react11.useState)(false);
  const save = async () => {
    const d = await postJson("rename?slug=" + encodeURIComponent(detail.slug), v).catch(() => null);
    if (!(d == null ? void 0 : d.ok)) {
      setErr(true);
      return;
    }
    notifyProjectsChanged();
    onDone();
  };
  return /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dshpx-head dshpx-edit", children: [
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "dshpx-label", children: [
      t("create.name"),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("input", { className: "dshpx-input", value: v.name, maxLength: 60, autoFocus: true, onChange: (e) => setV({ ...v, name: e.target.value }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "dshpx-label", children: [
      t("create.description"),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("input", { className: "dshpx-input", value: v.description, placeholder: t("create.description.placeholder"), onChange: (e) => setV({ ...v, description: e.target.value }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("label", { className: "dshpx-label", children: [
      t("goal.title"),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("textarea", { className: "dshpx-textarea dshpx-goal-input", value: v.goal, placeholder: t("goal.placeholder"), maxLength: 2e3, onChange: (e) => setV({ ...v, goal: e.target.value }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime10.jsxs)("div", { className: "dshpx-btns", children: [
      err && /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("span", { className: "dshpx-err", children: t("create.invalid") }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { className: "dshpx-btn dshpx-btn-ghost dshpx-btn-sm", onClick: onDone, children: t("create.cancel") }),
      /* @__PURE__ */ (0, import_jsx_runtime10.jsx)("button", { className: "dshpx-btn dshpx-btn-primary dshpx-btn-sm", disabled: !v.name.trim(), onClick: () => void save(), children: t("instructions.save") })
    ] })
  ] });
}

// src/client/dialogs/ShareDialog.tsx
var import_react12 = require("react");
var import_jsx_runtime11 = require("react/jsx-runtime");
function ShareDialog({ t, slug }) {
  const [members, setMembers] = (0, import_react12.useState)(null);
  const [name, setName] = (0, import_react12.useState)("");
  const [err, setErr] = (0, import_react12.useState)(null);
  const [busy, setBusy] = (0, import_react12.useState)(false);
  const path = "share?slug=" + encodeURIComponent(slug);
  (0, import_react12.useEffect)(() => {
    let live = true;
    getJson(path).then((d) => {
      var _a2;
      if (!live) return;
      if (d == null ? void 0 : d.ok) setMembers(d.members.map((m) => m.user));
      else setErr((_a2 = d == null ? void 0 : d.error) != null ? _a2 : t("share.failed"));
    }).catch(() => {
      if (live) setErr(t("share.failed"));
    });
    return () => {
      live = false;
    };
  }, [path, t]);
  const change = async (user2, role) => {
    var _a2;
    setBusy(true);
    setErr(null);
    const d = await postJson(path, { user: user2, role }).catch(() => null);
    setBusy(false);
    if (d == null ? void 0 : d.ok) {
      setMembers(d.members.map((m) => m.user));
      if (role) setName("");
    } else setErr((_a2 = d == null ? void 0 : d.error) != null ? _a2 : t("share.failed"));
  };
  const user = name.trim();
  const valid = USER_NAME_RE.test(user);
  return /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "dshpx-head dshpx-edit", children: [
    /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("p", { className: "dshpx-hint", children: t("share.hint") }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "dshpx-label", children: [
      t("share.members"),
      members === null ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "dshpx-muted", children: t("loading") }) : members.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "dshpx-muted", children: t("share.none") }) : /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("ul", { className: "dshpx-files", children: members.map((u) => /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("li", { className: "dshpx-file", children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "dshpx-file-name", children: u }),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { className: "dshpx-btn dshpx-btn-ghost dshpx-btn-sm", disabled: busy, onClick: () => void change(u, null), children: t("share.remove") })
      ] }, u)) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("label", { className: "dshpx-label", children: [
      t("share.user"),
      /* @__PURE__ */ (0, import_jsx_runtime11.jsxs)("div", { className: "dshpx-input-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)(
          "input",
          {
            className: "dshpx-input",
            value: name,
            maxLength: 64,
            autoFocus: true,
            onChange: (e) => setName(e.target.value),
            onKeyDown: (e) => {
              if (e.key === "Enter" && valid && !busy) void change(user, "read");
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("button", { className: "dshpx-btn dshpx-btn-primary dshpx-btn-sm", disabled: !valid || busy, onClick: () => void change(user, "read"), children: t("share.add") })
      ] })
    ] }),
    user && !valid && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "dshpx-err", children: t("share.invalid") }),
    err && /* @__PURE__ */ (0, import_jsx_runtime11.jsx)("span", { className: "dshpx-err", children: err })
  ] });
}

// src/client/project/InstructionsEditor.tsx
var import_react13 = require("react");
var import_jsx_runtime12 = require("react/jsx-runtime");
function InstructionsEditor({
  t,
  detail,
  onChange
}) {
  const [text, setText] = (0, import_react13.useState)(detail.instructions);
  const [status, setStatus] = (0, import_react13.useState)("idle");
  (0, import_react13.useEffect)(() => {
    setText(detail.instructions);
    setStatus("idle");
  }, [detail.slug, detail.instructions]);
  const save = async () => {
    setStatus("saving");
    const d = await postJson("instructions?slug=" + encodeURIComponent(detail.slug), { text }).catch(() => null);
    setStatus((d == null ? void 0 : d.ok) ? "saved" : "error");
    if (d == null ? void 0 : d.ok) onChange();
  };
  return /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("section", { className: "dshpx-card", children: [
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "dshpx-card-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("h2", { className: "dshpx-h2", children: t("section.instructions") }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("p", { className: "dshpx-hint", children: t("instructions.hint") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsx)(
      "textarea",
      {
        className: "dshpx-textarea",
        value: text,
        placeholder: t("instructions.placeholder"),
        onChange: (e) => setText(e.target.value)
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime12.jsxs)("div", { className: "dshpx-btns", children: [
      status === "saved" && text === detail.instructions && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "dshpx-ok", children: t("instructions.saved") }),
      status === "error" && /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("span", { className: "dshpx-err", children: t("instructions.error") }),
      /* @__PURE__ */ (0, import_jsx_runtime12.jsx)("button", { className: "dshpx-btn dshpx-btn-primary dshpx-btn-sm", disabled: status === "saving" || text === detail.instructions, onClick: () => void save(), children: t("instructions.save") })
    ] })
  ] });
}

// src/client/project/KnowledgeFiles.tsx
var import_react15 = require("react");
var import_dsh_client_ui_primitives9 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/format/formatBytes.ts
function formatBytes(n) {
  if (n < 1024) return n + " B";
  if (n < 1024 * 1024) return (n / 1024).toFixed(1) + " KB";
  if (n < 1024 ** 3) return (n / 1024 / 1024).toFixed(1) + " MB";
  return (n / 1024 ** 3).toFixed(2) + " GB";
}

// src/client/uploads/UploadPanel.tsx
var import_dsh_client_ui_primitives8 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/uploads/uploadConstants.ts
var UPLOAD_PIECE_BYTES = 8 * 1024 * 1024;
var UPLOAD_START_PARALLELISM = 3;
var UPLOAD_MAX_PARALLELISM = 8;
var UPLOAD_MAX_TRIES = 6;
var UPLOAD_STALL_MS = 45e3;
var UPLOAD_SERVER_WORK_MS = 10 * 6e4;

// src/client/uploads/sendWithXhr.ts
function sendWithXhr(url, body, onProgress, live) {
  return new Promise((resolve, reject) => {
    const x = new XMLHttpRequest();
    let timer;
    const arm = (ms) => {
      clearTimeout(timer);
      timer = setTimeout(() => x.abort(), ms);
    };
    const end = () => {
      clearTimeout(timer);
      live.delete(x);
    };
    live.add(x);
    x.open("POST", url);
    x.upload.onprogress = (e) => {
      arm(UPLOAD_STALL_MS);
      onProgress(e.loaded);
    };
    x.upload.onload = () => arm(UPLOAD_SERVER_WORK_MS);
    x.onerror = () => {
      end();
      reject(new Error("network error"));
    };
    x.onabort = () => {
      end();
      reject(new Error("stalled or cancelled"));
    };
    x.onload = () => {
      end();
      let json = null;
      try {
        json = JSON.parse(x.responseText);
      } catch {
      }
      resolve({ status: x.status, json });
    };
    arm(UPLOAD_STALL_MS);
    x.send(body);
  });
}

// src/client/uploads/uploadStore.ts
var import_react14 = require("react");
var _a;
var uploadStore = (_a = globalThis.__dshpxUploads) != null ? _a : globalThis.__dshpxUploads = { batches: /* @__PURE__ */ new Map(), refresh: /* @__PURE__ */ new Map(), listeners: /* @__PURE__ */ new Set(), version: 0, timer: null };
var uploadBatches = uploadStore.batches;
var uploadRefreshers = uploadStore.refresh;
var uploadListeners = uploadStore.listeners;
var emitUploadChange = () => {
  uploadStore.version++;
  uploadListeners.forEach((f) => f());
};
var emitUploadProgress = () => {
  if (uploadStore.timer) return;
  uploadStore.timer = setTimeout(() => {
    uploadStore.timer = null;
    emitUploadChange();
  }, 150);
};
var subscribeToUploads = (f) => {
  uploadListeners.add(f);
  return () => {
    uploadListeners.delete(f);
  };
};
function useUploads() {
  (0, import_react14.useSyncExternalStore)(subscribeToUploads, () => uploadStore.version, () => uploadStore.version);
  return Array.from(uploadBatches.values());
}

// src/client/uploads/BatchUploader.ts
var sleepMs = (ms) => new Promise((r) => setTimeout(r, ms));
var BatchUploader = class {
  constructor(batch) {
    __publicField(this, "batch", batch);
    __publicField(this, "jobs");
    __publicField(this, "progress", []);
    __publicField(this, "target", UPLOAD_START_PARALLELISM);
    __publicField(this, "streak", 0);
    __publicField(this, "active", 0);
    __publicField(this, "exhausted", false);
    __publicField(this, "cursor", 0);
    __publicField(this, "queue", []);
    __publicField(this, "chain", Promise.resolve());
    __publicField(this, "finishAll", () => {
    });
    this.jobs = batch.jobs;
  }
  async run() {
    await new Promise((resolve) => {
      this.finishAll = resolve;
      this.spawn();
    });
  }
  pieceCount(job) {
    return Math.ceil(this.jobs[job].size / UPLOAD_PIECE_BYTES);
  }
  urlFor(job, extra) {
    return apiUrl("knowledge-upload?slug=" + encodeURIComponent(this.batch.slug) + "&name=" + encodeURIComponent(this.jobs[job].path) + "&total=" + this.jobs[job].size + "&chunk=" + UPLOAD_PIECE_BYTES + "&v=" + this.jobs[job].file.lastModified + extra);
  }
  updateSent(job) {
    const progress = this.progress[job];
    let sent = progress.done;
    for (const n of progress.inflight.values()) sent += n;
    this.jobs[job].sent = Math.min(sent, this.jobs[job].size);
    emitUploadProgress();
  }
  failJob(job, error) {
    this.jobs[job].state = "err";
    this.jobs[job].err = (error == null ? void 0 : error.message) || "failed";
    if (this.progress[job]) this.progress[job].failed = true;
    emitUploadChange();
  }
  finishJob(job) {
    var _a2;
    this.jobs[job].state = "done";
    this.jobs[job].sent = this.jobs[job].size;
    emitUploadChange();
    (_a2 = uploadRefreshers.get(this.batch.slug)) == null ? void 0 : _a2();
  }
  onPieceOk() {
    if (++this.streak >= this.target * 2 && this.target < UPLOAD_MAX_PARALLELISM) {
      this.target++;
      this.streak = 0;
      this.spawn();
    }
  }
  onPieceFailed() {
    this.target = Math.max(1, this.target >> 1);
    this.streak = 0;
  }
  /** One request with retries. 4xx (except 408/429) is final; everything else backs off and retries. */
  async request(job, extra, body, onProgress = () => {
  }) {
    var _a2, _b;
    for (let fails = 0; ; ) {
      if (this.batch.cancel) throw new Error("cancelled");
      try {
        const r = await sendWithXhr(this.urlFor(job, extra), body, onProgress, this.batch.live);
        if ((_a2 = r.json) == null ? void 0 : _a2.ok) return r.json;
        const err = Object.assign(new Error(((_b = r.json) == null ? void 0 : _b.error) || "HTTP " + r.status), {
          fatal: r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429
        });
        throw err;
      } catch (e) {
        if (e.fatal || this.batch.cancel || ++fails >= UPLOAD_MAX_TRIES) throw e;
        this.onPieceFailed();
        await sleepMs(Math.min(1e3 * 2 ** fails, 15e3) * (0.5 + Math.random()));
      }
    }
  }
  /** Ask the server what it already has (resume), then list the pieces still to send. */
  async planJob(job) {
    var _a2;
    const file = this.jobs[job];
    file.state = "up";
    file.err = void 0;
    file.sent = 0;
    emitUploadChange();
    const n = this.pieceCount(job);
    let got = [];
    if (n > 1) {
      try {
        got = (_a2 = (await this.request(job, "&status=1", null)).got) != null ? _a2 : [];
      } catch (e) {
        this.failJob(job, e);
        return [];
      }
    }
    const have = new Set(got);
    let doneBytes = 0;
    for (const i of have) doneBytes += Math.min(UPLOAD_PIECE_BYTES, file.size - i * UPLOAD_PIECE_BYTES);
    this.progress[job] = { done: doneBytes, inflight: /* @__PURE__ */ new Map(), remaining: n - have.size, failed: false };
    this.updateSent(job);
    if (this.progress[job].remaining === 0) {
      try {
        await this.request(job, "&finish=1", null);
        this.finishJob(job);
      } catch (e) {
        this.failJob(job, e);
      }
      return [];
    }
    return Array.from({ length: n }, (_, i) => i).filter((i) => !have.has(i));
  }
  async sendPiece(job, idx) {
    const progress = this.progress[job];
    if (progress.failed) return;
    const start = idx * UPLOAD_PIECE_BYTES;
    const end = Math.min(start + UPLOAD_PIECE_BYTES, this.jobs[job].size);
    const single = this.pieceCount(job) === 1;
    try {
      await this.request(job, "&idx=" + idx + (single ? "&finish=1" : ""), this.jobs[job].file.slice(start, end), (x) => {
        progress.inflight.set(idx, x);
        this.updateSent(job);
      });
      progress.inflight.delete(idx);
      progress.done += end - start;
      this.updateSent(job);
      this.onPieceOk();
      if (single) this.finishJob(job);
      else if (--progress.remaining === 0) {
        await this.request(job, "&finish=1", null);
        this.finishJob(job);
      }
    } catch (e) {
      progress.inflight.delete(idx);
      this.failJob(job, e);
    }
  }
  /** Hand out pieces one at a time; moving to the next file asks the server about it (serialised). */
  takePiece() {
    const next = this.chain.then(async () => {
      while (!this.queue.length) {
        if (this.batch.cancel || this.cursor >= this.jobs.length) return null;
        const job = this.cursor++;
        if (this.jobs[job].state !== "wait") continue;
        this.queue = (await this.planJob(job)).map((i) => [job, i]);
      }
      return this.queue.shift();
    });
    this.chain = next.catch(() => null);
    return next;
  }
  async worker() {
    try {
      while (this.active <= this.target) {
        const piece = await this.takePiece();
        if (!piece) {
          this.exhausted = true;
          break;
        }
        await this.sendPiece(piece[0], piece[1]);
      }
    } finally {
      this.active--;
      if (this.exhausted && this.active === 0) this.finishAll();
      else this.spawn();
    }
  }
  spawn() {
    while (!this.exhausted && this.active < this.target) {
      this.active++;
      void this.worker();
    }
  }
};

// src/client/uploads/runUploadBatch.ts
function runUploadBatch(batch) {
  return new BatchUploader(batch).run();
}

// src/client/uploads/uploadActions.ts
async function runUploadsToCompletion(b) {
  var _a2;
  b.running = true;
  emitUploadChange();
  try {
    for (; ; ) {
      await runUploadBatch(b);
      if (!b.more.length) break;
      b.jobs.push(...b.more.splice(0));
    }
  } finally {
    if (b.cancel) {
      for (const j of b.jobs) if (j.state === "wait" || j.state === "up") {
        j.state = "err";
        j.err = "cancelled";
      }
    }
    b.cancel = false;
    b.running = false;
    emitUploadChange();
    (_a2 = uploadRefreshers.get(b.slug)) == null ? void 0 : _a2();
  }
}
function startUploads(slug, items) {
  const jobs = items.filter((i) => i.file.size > 0).map((i) => ({ path: i.path, size: i.file.size, sent: 0, state: "wait", file: i.file }));
  if (!jobs.length) return;
  const prev = uploadBatches.get(slug);
  if (prev == null ? void 0 : prev.running) {
    prev.more.push(...jobs);
    emitUploadChange();
    return;
  }
  const b = { slug, jobs, more: [], t0: Date.now(), running: false, cancel: false, live: /* @__PURE__ */ new Set() };
  uploadBatches.set(slug, b);
  void runUploadsToCompletion(b);
}
function retryUploads(slug) {
  const b = uploadBatches.get(slug);
  if (!b || b.running) return;
  for (const j of b.jobs) if (j.state === "err") {
    j.state = "wait";
    j.err = void 0;
  }
  b.t0 = Date.now();
  void runUploadsToCompletion(b);
}
function cancelUploads(slug) {
  const b = uploadBatches.get(slug);
  if (!(b == null ? void 0 : b.running)) return;
  b.cancel = true;
  b.live.forEach((x) => x.abort());
}
function clearUploads(slug) {
  var _a2;
  if (!((_a2 = uploadBatches.get(slug)) == null ? void 0 : _a2.running)) {
    uploadBatches.delete(slug);
    emitUploadChange();
  }
}

// src/client/uploads/uploadStats.ts
function formatEta(sec) {
  if (sec < 60) return Math.ceil(sec) + "s";
  if (sec < 3600) return Math.ceil(sec / 60) + " min";
  return Math.floor(sec / 3600) + " h " + Math.ceil(sec % 3600 / 60) + " min";
}
function batchStats(b) {
  const all = [...b.jobs, ...b.more];
  const size = all.reduce((a, j) => a + j.size, 0);
  const sent = all.reduce((a, j) => a + (j.state === "done" ? j.size : j.sent), 0);
  const secs = Math.max((Date.now() - b.t0) / 1e3, 1e-3);
  const speed = sent / secs;
  return {
    all,
    size,
    sent,
    speed,
    pct: size ? Math.floor(100 * sent / size) : 0,
    files: all.filter((j) => j.state === "done").length,
    failed: all.filter((j) => j.state === "err").length,
    eta: speed > 0 && b.running ? formatEta((size - sent) / speed) : ""
  };
}

// src/client/uploads/UploadPanel.tsx
var import_jsx_runtime13 = require("react/jsx-runtime");
function projectName(slug) {
  var _a2, _b;
  return (_b = (_a2 = moveTargets.find((p) => p.slug === slug)) == null ? void 0 : _a2.name) != null ? _b : slug;
}
function UploadPanel({ t, b, header }) {
  const s = batchStats(b);
  const idle = !b.running;
  return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dshpx-up", children: [
    header && /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dshpx-up-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("b", { children: (idle ? t("upload.titleDone") : t("upload.title")).replace("{name}", projectName(b.slug)) }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("span", { children: [
        t("upload.where"),
        b.running && ` \xB7 ${t("upload.bgShort")}`
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dshpx-up-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: `dshpx-bar dshpx-bar-all${idle && !s.failed ? " dshpx-bar-ok" : ""}`, children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("i", { style: { width: s.pct + "%" } }) }),
      /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("b", { className: `dshpx-up-big${idle && !s.failed ? " dshpx-ok" : ""}`, children: idle ? s.failed ? "\u26A0" : /* @__PURE__ */ (0, import_jsx_runtime13.jsx)(import_dsh_client_ui_primitives8.IconCheckOutlineRegular, { size: 18 }) : s.pct + "%" }),
      b.running && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("button", { className: "dshpx-btn dshpx-btn-ghost dshpx-btn-sm", onClick: () => cancelUploads(b.slug), children: t("upload.cancel") }),
      idle && s.failed > 0 && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("button", { className: "dshpx-btn dshpx-btn-ghost dshpx-btn-sm", onClick: () => retryUploads(b.slug), children: t("retry") }),
      idle && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("button", { className: "dshpx-btn dshpx-btn-ghost dshpx-btn-sm", onClick: () => clearUploads(b.slug), children: "\xD7" })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: "dshpx-up-sub", children: [
      s.files,
      "/",
      s.all.length,
      " ",
      t("upload.files"),
      " \xB7 ",
      formatBytes(s.sent),
      " / ",
      formatBytes(s.size),
      b.running && s.speed > 0 && ` \xB7 ${formatBytes(s.speed)}/s`,
      s.eta && ` \xB7 ~${s.eta} ${t("upload.left")}`,
      s.failed > 0 && ` \xB7 ${s.failed} ${t("upload.failed")}`
    ] }),
    b.running && !header && /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "dshpx-up-sub", children: t("upload.bg") }),
    s.all.filter((j) => j.state === "up" || j.state === "err").slice(0, 10).map((j) => {
      var _a2;
      return /* @__PURE__ */ (0, import_jsx_runtime13.jsxs)("div", { className: `dshpx-up-row${j.state === "err" ? " dshpx-up-err" : ""}`, children: [
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dshpx-up-name", title: j.path, children: j.path }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("div", { className: "dshpx-bar", children: /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("i", { style: { width: 100 * j.sent / j.size + "%" } }) }),
        /* @__PURE__ */ (0, import_jsx_runtime13.jsx)("span", { className: "dshpx-up-pct", children: j.state === "err" ? (_a2 = j.err) != null ? _a2 : "failed" : Math.floor(100 * j.sent / j.size) + "%" })
      ] }, j.path);
    })
  ] });
}

// src/client/uploads/droppedFiles.ts
async function collectDroppedFiles(dt) {
  var _a2;
  const entries = Array.from((_a2 = dt.items) != null ? _a2 : []).map((i) => {
    var _a3;
    return (_a3 = i.webkitGetAsEntry) == null ? void 0 : _a3.call(i);
  }).filter(Boolean);
  const items = [];
  if (entries.length) for (const en2 of entries) await walkEntry(en2, "", items);
  else for (const f of Array.from(dt.files)) items.push({ file: f, path: f.name });
  return items;
}
async function walkEntry(entry, prefix, out) {
  if (entry.isFile) {
    const file = await new Promise((res, rej) => entry.file(res, rej));
    out.push({ file, path: prefix + entry.name });
  } else if (entry.isDirectory) {
    const reader = entry.createReader();
    for (; ; ) {
      const batch = await new Promise((res, rej) => reader.readEntries(res, rej));
      if (!batch.length) break;
      for (const c of batch) await walkEntry(c, prefix + entry.name + "/", out);
    }
  }
}

// src/client/project/KnowledgeFiles.tsx
var import_jsx_runtime14 = require("react/jsx-runtime");
function KnowledgeFiles({
  t,
  detail,
  onChange
}) {
  const [dragOver, setDragOver] = (0, import_react15.useState)(false);
  const batch = useUploads().find((x) => x.slug === detail.slug);
  const busy = false;
  (0, import_react15.useEffect)(() => {
    uploadRefreshers.set(detail.slug, onChange);
    return () => {
      if (uploadRefreshers.get(detail.slug) === onChange) uploadRefreshers.delete(detail.slug);
    };
  }, [detail.slug, onChange]);
  const send = (items) => startUploads(detail.slug, items);
  const upload = (files) => send(Array.from(files != null ? files : []).map((f) => ({ file: f, path: f.webkitRelativePath || f.name })));
  const onDrop = async (e) => {
    e.preventDefault();
    setDragOver(false);
    if (!e.dataTransfer) return;
    void send(await collectDroppedFiles(e.dataTransfer));
  };
  const remove = async (name) => {
    await postJson("knowledge-delete?slug=" + encodeURIComponent(detail.slug) + "&name=" + encodeURIComponent(name)).catch(() => {
    });
    onChange();
  };
  return /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)(
    "section",
    {
      className: `dshpx-card${dragOver ? " dshpx-card-drag" : ""}`,
      onDragOver: (e) => {
        e.preventDefault();
        setDragOver(true);
      },
      onDragLeave: () => setDragOver(false),
      onDrop: (e) => void onDrop(e),
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("div", { className: "dshpx-row-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("h2", { className: "dshpx-h2", children: [
            t("section.knowledge"),
            " ",
            detail.knowledge.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { className: "dshpx-count", children: detail.knowledge.length })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "dshpx-btn dshpx-btn-ghost dshpx-btn-sm", style: { cursor: "pointer" }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(import_dsh_client_ui_primitives9.IconPlusOutlineRegular, { size: 13 }),
            " ",
            t("knowledge.upload"),
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
              "input",
              {
                type: "file",
                multiple: true,
                style: { display: "none" },
                disabled: busy,
                onChange: (e) => {
                  void upload(e.target.files);
                  e.target.value = "";
                }
              }
            )
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "dshpx-btn dshpx-btn-ghost dshpx-btn-sm", style: { cursor: "pointer" }, children: [
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(import_dsh_client_ui_primitives9.IconPlusOutlineRegular, { size: 13 }),
            " ",
            t("knowledge.uploadFolder"),
            /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(
              "input",
              {
                type: "file",
                multiple: true,
                style: { display: "none" },
                disabled: busy,
                ...{ webkitdirectory: "" },
                onChange: (e) => {
                  void upload(e.target.files);
                  e.target.value = "";
                }
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("p", { className: "dshpx-hint", children: t("knowledge.hint") }),
        batch && /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(UploadPanel, { t, b: batch }),
        detail.knowledge.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("label", { className: "dshpx-drop", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(import_dsh_client_ui_primitives9.IconDeliverDocRegular, { size: 20 }),
          t("knowledge.drop"),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("input", { type: "file", multiple: true, style: { display: "none" }, disabled: busy, onChange: (e) => {
            void upload(e.target.files);
            e.target.value = "";
          } })
        ] }) : /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("ul", { className: "dshpx-files", children: detail.knowledge.map((f) => /* @__PURE__ */ (0, import_jsx_runtime14.jsxs)("li", { className: "dshpx-file", children: [
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(import_dsh_client_ui_primitives9.IconDeliverDocRegular, { size: 15 }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { className: "dshpx-file-name", title: f.name, children: f.dir ? f.name + "/" : f.name }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("span", { className: "dshpx-file-size", children: formatBytes(f.size) }),
          /* @__PURE__ */ (0, import_jsx_runtime14.jsx)("button", { className: "dshpx-icon-btn dshpx-icon-btn-danger", title: t("knowledge.delete"), onClick: () => void remove(f.name), children: /* @__PURE__ */ (0, import_jsx_runtime14.jsx)(import_dsh_client_ui_primitives9.IconTrashOutlineRegular, { size: 13 }) })
        ] }, f.name)) })
      ]
    }
  );
}

// src/client/project/Memory.tsx
var import_react16 = require("react");
var import_dsh_client_ui_primitives10 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime15 = require("react/jsx-runtime");
function Memory({ t, slug, notes, onSaved }) {
  const [text, setText] = (0, import_react16.useState)("");
  const [draft, setDraft] = (0, import_react16.useState)(null);
  const [status, setStatus] = (0, import_react16.useState)("idle");
  const lines = notes.split("\n").filter((l) => l.trim());
  const count2 = lines.filter((l) => /^\s*[-*]\s/.test(l)).length;
  const send = async (path, body) => {
    var _a2;
    setStatus("saving");
    try {
      const d = await postJson(path + "?slug=" + encodeURIComponent(slug), body);
      if (!(d == null ? void 0 : d.ok)) {
        setStatus("error");
        return false;
      }
      onSaved((_a2 = d.notes) != null ? _a2 : "");
      setStatus("idle");
      return true;
    } catch {
      setStatus("error");
      return false;
    }
  };
  const add = async () => {
    if (text.trim() && status !== "saving" && await send("note", { text })) setText("");
  };
  const save = async () => {
    if (draft !== null && await send("notes", { text: draft })) setDraft(null);
  };
  return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("section", { className: "dshpx-card", children: [
    /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "dshpx-row-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("h2", { className: "dshpx-h2", children: [
        t("memory.title"),
        " ",
        count2 > 0 && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "dshpx-count", children: count2 })
      ] }),
      draft === null && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { className: "dshpx-btn dshpx-btn-ghost dshpx-btn-sm", onClick: () => setDraft(notes), children: t("memory.edit") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("p", { className: "dshpx-hint", children: t("memory.hint") }),
    draft !== null ? /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(import_jsx_runtime15.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("textarea", { className: "dshpx-textarea", value: draft, placeholder: t("memory.placeholder.edit"), onChange: (e) => setDraft(e.target.value), autoFocus: true }),
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "dshpx-btns", children: [
        status === "error" && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "dshpx-err", children: t("note.error") }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { className: "dshpx-btn dshpx-btn-ghost dshpx-btn-sm", onClick: () => {
          setDraft(null);
          setStatus("idle");
        }, children: t("create.cancel") }),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("button", { className: "dshpx-btn dshpx-btn-primary dshpx-btn-sm", disabled: status === "saving" || draft === notes, onClick: () => void save(), children: t("instructions.save") })
      ] })
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)(import_jsx_runtime15.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("div", { className: "dshpx-input-row", children: [
        /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(
          "input",
          {
            className: "dshpx-input",
            value: text,
            placeholder: t("note.placeholder"),
            maxLength: 2e3,
            onChange: (e) => setText(e.target.value),
            onKeyDown: (e) => {
              if (e.key === "Enter") void add();
            }
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("button", { className: "dshpx-btn dshpx-btn-primary", disabled: !text.trim() || status === "saving", onClick: () => void add(), children: [
          /* @__PURE__ */ (0, import_jsx_runtime15.jsx)(import_dsh_client_ui_primitives10.IconPlusOutlineRegular, { size: 14 }),
          " ",
          t("note.add")
        ] })
      ] }),
      status === "error" && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "dshpx-err", children: t("note.error") }),
      lines.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("p", { className: "dshpx-muted", children: t("note.empty") }) : /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("ul", { className: "dshpx-notes", children: lines.map((l, i) => {
        const h = /^(#{1,6})\s+(.*)$/.exec(l);
        if (h) return /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("li", { className: `dshpx-note-h dshpx-note-h${Math.min(h[1].length, 4)}`, children: h[2] }, i);
        const m = /^(.*?)\s*_\((\d{4}-\d\d-\d\d)\)_\s*$/.exec(l.replace(/^[-*]\s+/, ""));
        return /* @__PURE__ */ (0, import_jsx_runtime15.jsxs)("li", { className: "dshpx-note", children: [
          m ? m[1] : l.replace(/^[-*]\s+/, ""),
          m && /* @__PURE__ */ (0, import_jsx_runtime15.jsx)("span", { className: "dshpx-note-date", children: m[2] })
        ] }, i);
      }) })
    ] })
  ] });
}

// src/client/pages/ProjectModal.tsx
var import_jsx_runtime16 = require("react/jsx-runtime");
function ProjectModal({ t, modal, detail, notes, onNotesChange, onReload, onClose }) {
  return /* @__PURE__ */ (0, import_jsx_runtime16.jsxs)(
    import_dsh_client_ui_primitives11.Modal,
    {
      open: true,
      onClose: () => onClose(),
      closeLabel: t("delete.close"),
      className: "dshpx-modal",
      contentClassName: "dshpx-root",
      title: modal === "edit" ? t("menu.edit") : modal === "share" ? t("share.title") : modal === "instructions" ? t("section.instructions") : modal === "knowledge" ? t("section.knowledge") : t("memory.title"),
      children: [
        modal === "edit" && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(EditProject, { t, detail, onDone: () => onClose() }),
        modal === "share" && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(ShareDialog, { t, slug: detail.slug }),
        modal === "instructions" && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(InstructionsEditor, { t, detail, onChange: onReload }),
        modal === "knowledge" && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(KnowledgeFiles, { t, detail, onChange: onReload }),
        modal === "memory" && /* @__PURE__ */ (0, import_jsx_runtime16.jsx)(Memory, { t, slug: detail.slug, notes, onSaved: onNotesChange })
      ]
    }
  );
}

// src/client/pages/ProjectSideRows.tsx
var import_dsh_client_ui_primitives12 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/components/SideRow.tsx
var import_jsx_runtime17 = require("react/jsx-runtime");
function SideRow({ icon: icon2, label, meta, action, onClick }) {
  return /* @__PURE__ */ (0, import_jsx_runtime17.jsxs)("button", { type: "button", className: "dshpx-side-item", onClick, children: [
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "dshpx-side-item-icon", children: icon2 }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "dshpx-side-item-label", children: label }),
    meta && /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "dshpx-side-item-meta", children: meta }),
    /* @__PURE__ */ (0, import_jsx_runtime17.jsx)("span", { className: "dshpx-side-item-action", children: action })
  ] });
}

// src/client/pages/ProjectSideRows.tsx
var import_jsx_runtime18 = require("react/jsx-runtime");
function ProjectSideRows({ t, detail, memoryCount, onOpen }) {
  return /* @__PURE__ */ (0, import_jsx_runtime18.jsxs)("aside", { className: "dshpx-proj-side", children: [
    /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(SideRow, { icon: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(import_dsh_client_ui_primitives12.IconGoalOutlineRegular, { size: 16 }), label: t("goal.title"), meta: detail.goal ? "" : t("page.notSet"), action: t("memory.edit"), onClick: () => onOpen("edit") }),
    /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(SideRow, { icon: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(import_dsh_client_ui_primitives12.IconListPenOutlineRegular, { size: 16 }), label: t("page.instructions"), action: t("memory.edit"), onClick: () => onOpen("instructions") }),
    /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(SideRow, { icon: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(import_dsh_client_ui_primitives12.IconPaperclipOutlineRegular, { size: 16 }), label: t("page.knowledge"), meta: t("page.files").replace("{n}", String(detail.knowledge.length)), action: t("note.add"), onClick: () => onOpen("knowledge") }),
    /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(SideRow, { icon: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(import_dsh_client_ui_primitives12.IconThinkOutlineRegular, { size: 16 }), label: t("memory.title"), meta: memoryCount ? String(memoryCount) : "", action: t("page.view"), onClick: () => onOpen("memory") }),
    sharingEnabled && /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(SideRow, { icon: /* @__PURE__ */ (0, import_jsx_runtime18.jsx)(import_dsh_client_ui_primitives12.IconFolderOpenRegular, { size: 16 }), label: t("share.title"), action: t("share.manage"), onClick: () => onOpen("share") }),
    detail.goal && /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { className: "dshpx-side-goal", children: detail.goal }),
    detail.path && /* @__PURE__ */ (0, import_jsx_runtime18.jsx)("p", { className: "dshpx-path", children: detail.path })
  ] });
}

// src/client/components/MoreButton.tsx
var import_dsh_client_ui_primitives13 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime19 = require("react/jsx-runtime");
function MoreButton({ label, onClick }) {
  return /* @__PURE__ */ (0, import_jsx_runtime19.jsx)("button", { type: "button", className: "dshpx-icon-btn dshpx-more", title: label, "aria-label": label, "aria-haspopup": "menu", onClick, onKeyDown: (e) => e.stopPropagation(), children: /* @__PURE__ */ (0, import_jsx_runtime19.jsx)(import_dsh_client_ui_primitives13.IconEllipsisOutlineRegular, { size: 16 }) });
}

// src/client/format/shortDate.ts
function shortDate(ts) {
  const days = Math.floor((Date.now() - ts) / 864e5);
  if (days < 7) return new Intl.RelativeTimeFormat(void 0, { numeric: "auto" }).format(-days, "day");
  const d = new Date(ts);
  return d.toLocaleDateString(void 0, { day: "numeric", month: "short", year: d.getFullYear() === (/* @__PURE__ */ new Date()).getFullYear() ? void 0 : "numeric" });
}

// src/client/sessions/ChatStatusDot.tsx
var import_react17 = require("react");
var import_dsh_client_ui_primitives14 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime20 = require("react/jsx-runtime");
var NO_STATUS = /* @__PURE__ */ new Map();
var sessionStatusStore = {
  subscribe(cb) {
    var _a2, _b, _c;
    const src = (_b = (_a2 = appCtx) == null ? void 0 : _a2.get("uiSession")) == null ? void 0 : _b.sessionStatus;
    return (_c = src == null ? void 0 : src.subscribe(cb)) != null ? _c : (() => {
    });
  },
  getSnapshot() {
    var _a2, _b, _c, _d;
    return (_d = (_c = (_b = (_a2 = appCtx) == null ? void 0 : _a2.get("uiSession")) == null ? void 0 : _b.sessionStatus) == null ? void 0 : _c.getSnapshot()) != null ? _d : NO_STATUS;
  }
};
var sessionListStore = {
  subscribe(cb) {
    var _a2, _b, _c;
    return (_c = (_b = (_a2 = appCtx) == null ? void 0 : _a2.sessions.list) == null ? void 0 : _b.subscribe(cb)) != null ? _c : (() => {
    });
  },
  getSnapshot() {
    var _a2, _b, _c;
    return (_c = (_b = (_a2 = appCtx) == null ? void 0 : _a2.sessions.list) == null ? void 0 : _b.getSnapshot()) != null ? _c : EMPTY_SESSIONS;
  }
};
function ChatStatusDot({ sessionId }) {
  var _a2, _b, _c, _d, _e, _f;
  const statuses = (0, import_react17.useSyncExternalStore)(sessionStatusStore.subscribe, sessionStatusStore.getSnapshot);
  const list = (0, import_react17.useSyncExternalStore)(sessionListStore.subscribe, sessionListStore.getSnapshot);
  const runs = (id) => {
    var _a3, _b2, _c2;
    return ((_c2 = (_a3 = statuses.get(id)) == null ? void 0 : _a3.running) != null ? _c2 : (_b2 = list.byId[id]) == null ? void 0 : _b2.running) === true;
  };
  const s = statuses.get(sessionId);
  const pending = ["approval", "plan-review", "question"].includes((_b = (_a2 = s == null ? void 0 : s.pendingInteraction) == null ? void 0 : _a2.kind) != null ? _b : "");
  const subRunning = ((_f = (_e = (_d = (_c = list.projectionsBySession) == null ? void 0 : _c[sessionId]) == null ? void 0 : _d.values) == null ? void 0 : _e.subagentCatalog) != null ? _f : []).some((c) => runs(c.id));
  const state = pending ? "warning" : runs(sessionId) || subRunning ? "ongoing" : (s == null ? void 0 : s.completionUnread) ? "done" : null;
  return state ? /* @__PURE__ */ (0, import_jsx_runtime20.jsx)("span", { className: "dshpx-dot", children: /* @__PURE__ */ (0, import_jsx_runtime20.jsx)(import_dsh_client_ui_primitives14.StateDot, { state }) }) : null;
}

// src/client/pages/RecentChats.tsx
var import_jsx_runtime21 = require("react/jsx-runtime");
function RecentChats({ t, chats }) {
  return /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)(import_jsx_runtime21.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("h2", { className: "dshpx-recent-h", children: t("page.recent") }),
    chats.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("p", { className: "dshpx-muted", children: t("page.noChats") }),
    /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("div", { className: "dshpx-recent", children: chats.map((r) => /* @__PURE__ */ (0, import_jsx_runtime21.jsxs)(
      "div",
      {
        className: "dshpx-recent-row",
        role: "button",
        tabIndex: 0,
        onClick: () => openChat(r.id),
        onKeyDown: (e) => {
          if (e.key === "Enter") openChat(r.id);
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(ChatStatusDot, { sessionId: r.id }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dshpx-recent-title", children: sessionTitle(r, t) }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dshpx-recent-date", children: shortDate(r.updatedAt) }),
          /* @__PURE__ */ (0, import_jsx_runtime21.jsx)("span", { className: "dshpx-recent-more", children: /* @__PURE__ */ (0, import_jsx_runtime21.jsx)(MoreButton, { label: t("menu.more"), onClick: (e) => openChatMenu(e, r.id, sessionTitle(r, t)) }) })
        ]
      },
      r.id
    )) })
  ] });
}

// src/client/pages/ProjectPage.tsx
var import_jsx_runtime22 = require("react/jsx-runtime");
function ProjectPage({ t, slug, allSessions }) {
  const [detail, setDetail] = (0, import_react18.useState)(null);
  const [notes, setNotes] = (0, import_react18.useState)("");
  const [error, setError] = (0, import_react18.useState)(null);
  const [modal, setModal] = (0, import_react18.useState)(null);
  const [text, setText] = (0, import_react18.useState)("");
  const [sending, setSending] = (0, import_react18.useState)(false);
  const [sendErr, setSendErr] = (0, import_react18.useState)(false);
  const draftId = useDraftSession(detail == null ? void 0 : detail.path);
  const load = (0, import_react18.useCallback)(() => {
    setError(null);
    Promise.all([
      getJson("detail?slug=" + encodeURIComponent(slug)),
      getJson("notes?slug=" + encodeURIComponent(slug))
    ]).then(([d, n]) => {
      var _a2;
      if ((d == null ? void 0 : d.ok) && d.project) {
        setDetail(d.project);
        setNotes((_a2 = n == null ? void 0 : n.notes) != null ? _a2 : "");
      } else setError(t("error.generic"));
    }).catch(() => setError(t("error.generic")));
  }, [slug, t]);
  (0, import_react18.useEffect)(load, [load]);
  useOnProjectsChanged(load);
  const checkEdit = (0, import_react18.useCallback)(() => {
    if (pendingRequests.edit === slug) {
      pendingRequests.edit = null;
      setModal("edit");
    }
  }, [slug]);
  (0, import_react18.useEffect)(checkEdit, [checkEdit]);
  useOnProjectsChanged(checkEdit);
  const checkShare = (0, import_react18.useCallback)(() => {
    if (pendingRequests.share === slug) {
      pendingRequests.share = null;
      setModal("share");
    }
  }, [slug]);
  (0, import_react18.useEffect)(checkShare, [checkShare]);
  useOnProjectsChanged(checkShare);
  const send = async () => {
    const body = text.trim();
    if (!body || !(detail == null ? void 0 : detail.path) || sending) return;
    setSending(true);
    setSendErr(false);
    const ok = await sendProjectChat(detail.path, body, draftId).catch(() => false);
    setSending(false);
    if (ok) setText("");
    else setSendErr(true);
  };
  const togglePin = async () => {
    if (!detail) return;
    await postJson("star?slug=" + encodeURIComponent(detail.slug), { starred: !detail.starred }).catch(() => {
    });
    notifyProjectsChanged();
  };
  const chats = detail ? sessionsFor(detail, allSessions) : [];
  const memCount = notes.split("\n").filter((l) => /^\s*[-*]\s+\S/.test(l)).length;
  return /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)(import_jsx_runtime22.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(ProjectBreadcrumbs, { t, detail, onTogglePin: () => void togglePin() }),
    /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("div", { className: "dshpx-page-inner", children: [
      error && /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(ErrorBox, { t, message: error, onRetry: load }),
      !error && detail === null && /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("p", { className: "dshpx-muted", children: t("loading") }),
      !error && detail !== null && /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("div", { className: "dshpx-proj", children: [
        /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)("div", { className: "dshpx-proj-main", children: [
          /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("h1", { className: "dshpx-page-title", children: detail.name }),
          detail.description && /* @__PURE__ */ (0, import_jsx_runtime22.jsx)("p", { className: "dshpx-desc", children: detail.description }),
          detail.archived && /* @__PURE__ */ (0, import_jsx_runtime22.jsxs)(
            "button",
            {
              className: "dshpx-btn dshpx-btn-ghost dshpx-btn-sm",
              type: "button",
              style: { alignSelf: "flex-start" },
              onClick: async () => {
                await postJson("archive?slug=" + encodeURIComponent(detail.slug), { archived: false }).catch(() => {
                });
                notifyProjectsChanged();
              },
              children: [
                /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(import_dsh_client_ui_primitives15.IconUnarchiveOutlineRegular, { size: 14 }),
                " ",
                t("menu.unarchive")
              ]
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(
            ProjectComposer,
            {
              t,
              detail,
              text,
              onTextChange: setText,
              sending,
              sendFailed: sendErr,
              draftId,
              onSend: () => void send()
            }
          ),
          /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(RecentChats, { t, chats })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(ProjectSideRows, { t, detail, memoryCount: memCount, onOpen: setModal })
      ] })
    ] }),
    detail && modal && /* @__PURE__ */ (0, import_jsx_runtime22.jsx)(ProjectModal, { t, modal, detail, notes, onNotesChange: setNotes, onReload: load, onClose: () => setModal(null) })
  ] });
}

// src/client/pages/ProjectsGrid.tsx
var import_react20 = require("react");

// src/client/dialogs/CreateForm.tsx
var import_react19 = require("react");
var import_jsx_runtime23 = require("react/jsx-runtime");
function CreateForm({
  t,
  onDone,
  onCancel
}) {
  const [name, setName] = (0, import_react19.useState)("");
  const [description, setDescription] = (0, import_react19.useState)("");
  const [error, setError] = (0, import_react19.useState)(null);
  const [busy, setBusy] = (0, import_react19.useState)(false);
  const submit = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const d = await postJson("create", { name, description });
      if ((d == null ? void 0 : d.ok) && d.project) onDone(d.project);
      else setError(t("create.error"));
    } catch {
      setError(t("create.error"));
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)("div", { className: "dshpx-form", children: [
    /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)("label", { className: "dshpx-label", children: [
      t("create.name"),
      /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(
        "input",
        {
          className: "dshpx-input",
          value: name,
          maxLength: 60,
          autoFocus: true,
          placeholder: t("create.name.placeholder"),
          onChange: (e) => setName(e.target.value),
          onKeyDown: (e) => {
            if (e.key === "Enter") void submit();
          }
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)("label", { className: "dshpx-label", children: [
      t("create.description"),
      /* @__PURE__ */ (0, import_jsx_runtime23.jsx)(
        "input",
        {
          className: "dshpx-input",
          value: description,
          placeholder: t("create.description.placeholder"),
          onChange: (e) => setDescription(e.target.value),
          onKeyDown: (e) => {
            if (e.key === "Enter") void submit();
          }
        }
      )
    ] }),
    error && /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("span", { className: "dshpx-err", children: error }),
    /* @__PURE__ */ (0, import_jsx_runtime23.jsxs)("div", { className: "dshpx-btns", children: [
      /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("button", { className: "dshpx-btn dshpx-btn-primary", disabled: busy || !name.trim(), onClick: () => void submit(), children: t("create.submit") }),
      /* @__PURE__ */ (0, import_jsx_runtime23.jsx)("button", { className: "dshpx-btn dshpx-btn-ghost", onClick: onCancel, children: t("create.cancel") })
    ] })
  ] });
}

// src/client/pages/ProjectTile.tsx
var import_dsh_client_ui_primitives16 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime24 = require("react/jsx-runtime");
function ProjectTile({ t, project: p, lastActiveAt }) {
  return /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)(
    "div",
    {
      className: "dshpx-tile",
      role: "button",
      tabIndex: 0,
      onClick: () => selectProject(p.slug),
      onKeyDown: (e) => {
        if (e.key === "Enter") selectProject(p.slug);
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("span", { className: "dshpx-tile-icon", children: /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(import_dsh_client_ui_primitives16.IconGoalOutlineRegular, { size: 18 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime24.jsxs)("span", { className: "dshpx-tile-text", children: [
          /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("span", { className: "dshpx-tile-name", children: p.name }),
          /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("span", { className: "dshpx-tile-date", children: shortDate(lastActiveAt) })
        ] }),
        p.starred && /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(import_dsh_client_ui_primitives16.IconPinFillRegular, { size: 16, className: "dshpx-tile-pin" }),
        /* @__PURE__ */ (0, import_jsx_runtime24.jsx)("span", { className: "dshpx-tile-more", children: /* @__PURE__ */ (0, import_jsx_runtime24.jsx)(MoreButton, { label: t("menu.more"), onClick: (e) => openProjectMenu(e, p) }) })
      ]
    }
  );
}

// src/client/pages/ProjectsToolbar.tsx
var import_dsh_client_ui_primitives17 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime25 = require("react/jsx-runtime");
function ProjectsToolbar({ t, archived, onArchivedChange, filter, onFilterChange, byName, onToggleSort, onCreate }) {
  return /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "dshpx-toolbar", children: [
    /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "dshpx-tabs", role: "tablist", children: [
      /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("button", { type: "button", role: "tab", "aria-selected": !archived, className: "dshpx-tab", onClick: () => onArchivedChange(false), children: t("grid.yours") }),
      /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("button", { type: "button", role: "tab", "aria-selected": archived, className: "dshpx-tab", onClick: () => onArchivedChange(true), children: t("tree.archived") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("div", { className: "dshpx-toolbar-end", children: [
      filter !== null && /* @__PURE__ */ (0, import_jsx_runtime25.jsxs)("label", { className: "dshpx-search", children: [
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(import_dsh_client_ui_primitives17.IconSearchOutlineRegular, { size: 13 }),
        /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(
          "input",
          {
            autoFocus: true,
            value: filter,
            placeholder: t("tree.search"),
            onChange: (e) => onFilterChange(e.target.value),
            onKeyDown: (e) => {
              if (e.key === "Escape") onFilterChange(null);
            }
          }
        )
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("button", { type: "button", className: "dshpx-icon-btn", title: t("tree.search"), "aria-pressed": filter !== null, onClick: () => onFilterChange(filter === null ? "" : null), children: /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(import_dsh_client_ui_primitives17.IconSearchOutlineRegular, { size: 16 }) }),
      /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("button", { type: "button", className: "dshpx-icon-btn", title: byName ? t("grid.sort.name") : t("grid.sort.recent"), onClick: onToggleSort, children: /* @__PURE__ */ (0, import_jsx_runtime25.jsx)(import_dsh_client_ui_primitives17.IconChevronsUpDownOutlineRegular, { size: 16 }) }),
      /* @__PURE__ */ (0, import_jsx_runtime25.jsx)("button", { type: "button", className: "dshpx-btn dshpx-btn-primary dshpx-btn-sm", onClick: onCreate, children: t("create.title") })
    ] })
  ] });
}

// src/client/pages/SharedProjectTile.tsx
var import_dsh_client_ui_primitives18 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime26 = require("react/jsx-runtime");
function SharedProjectTile({ t, project: p }) {
  return /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)(
    "div",
    {
      className: "dshpx-tile",
      role: "button",
      tabIndex: 0,
      onClick: () => selectProject(p.ref),
      onKeyDown: (e) => {
        if (e.key === "Enter") selectProject(p.ref);
      },
      children: [
        /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("span", { className: "dshpx-tile-icon", children: /* @__PURE__ */ (0, import_jsx_runtime26.jsx)(import_dsh_client_ui_primitives18.IconGoalOutlineRegular, { size: 18 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime26.jsxs)("span", { className: "dshpx-tile-text", children: [
          /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("span", { className: "dshpx-tile-name", children: p.name }),
          /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("span", { className: "dshpx-tile-date", children: t("shared.by").replace("{owner}", p.owner) })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime26.jsx)("span", { className: "dshpx-badge", children: t("shared.badge") })
      ]
    }
  );
}

// src/client/pages/ProjectsGrid.tsx
var import_jsx_runtime27 = require("react/jsx-runtime");
function ProjectsGrid({ t, allSessions }) {
  const [rows, setRows] = (0, import_react20.useState)(null);
  const [shared, setShared] = (0, import_react20.useState)([]);
  const [error, setError] = (0, import_react20.useState)(null);
  const [filter, setFilter] = (0, import_react20.useState)(null);
  const [creating, setCreating] = (0, import_react20.useState)(false);
  const checkCreate = (0, import_react20.useCallback)(() => {
    if (pendingRequests.create) {
      pendingRequests.create = false;
      setCreating(true);
    }
  }, []);
  (0, import_react20.useEffect)(checkCreate, [checkCreate]);
  useOnProjectsChanged(checkCreate);
  const [archived, setArchived] = (0, import_react20.useState)(false);
  const [byName, setByName] = (0, import_react20.useState)(false);
  const load = (0, import_react20.useCallback)(() => {
    setError(null);
    getJson("list").then((d) => {
      setRows(Array.isArray(d == null ? void 0 : d.projects) ? d.projects : []);
      setShared(Array.isArray(d == null ? void 0 : d.shared) ? d.shared : []);
    }).catch(() => setError(t("error.generic")));
  }, [t]);
  (0, import_react20.useEffect)(load, [load]);
  useOnProjectsChanged(load);
  const f = (filter != null ? filter : "").trim().toLowerCase();
  const visible = (rows != null ? rows : []).filter((p) => !!p.archived === archived).filter((p) => {
    var _a2;
    return !f || p.name.toLowerCase().includes(f) || ((_a2 = p.description) != null ? _a2 : "").toLowerCase().includes(f);
  }).map((p) => ({ p, at: lastActive(p, allSessions) })).sort((a, b) => Number(!!b.p.starred) - Number(!!a.p.starred) || (byName ? a.p.name.localeCompare(b.p.name) : b.at - a.at));
  return /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)("div", { className: "dshpx-page-inner", children: [
    /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("h1", { className: "dshpx-page-title", children: t("tree.title") }),
    /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(
      ProjectsToolbar,
      {
        t,
        archived,
        onArchivedChange: setArchived,
        filter,
        onFilterChange: setFilter,
        byName,
        onToggleSort: () => setByName((v) => !v),
        onCreate: () => setCreating(true)
      }
    ),
    creating && /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(CreateForm, { t, onDone: (p) => {
      setCreating(false);
      notifyProjectsChanged();
      selectProject(p.slug);
    }, onCancel: () => setCreating(false) }),
    error && /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(ErrorBox, { t, message: error, onRetry: load }),
    !error && rows === null && /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("p", { className: "dshpx-muted", children: t("loading") }),
    !error && rows !== null && visible.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("p", { className: "dshpx-muted", children: rows.length === 0 ? t("empty.hint") : "\u2014" }),
    /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("div", { className: "dshpx-tiles", children: visible.map(({ p, at }) => /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(ProjectTile, { t, project: p, lastActiveAt: at }, p.slug)) }),
    sharingEnabled && !archived && shared.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime27.jsxs)(import_jsx_runtime27.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("h2", { className: "dshpx-recent-h", children: t("shared.title") }),
      /* @__PURE__ */ (0, import_jsx_runtime27.jsx)("div", { className: "dshpx-tiles", children: shared.filter((p) => !f || p.name.toLowerCase().includes(f)).map((p) => /* @__PURE__ */ (0, import_jsx_runtime27.jsx)(SharedProjectTile, { t, project: p }, p.ref)) })
    ] })
  ] });
}

// src/client/pages/SharedPage.tsx
var import_react21 = require("react");
var import_dsh_client_ui_primitives20 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/pages/SharedProjectSections.tsx
var import_dsh_client_ui_primitives19 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime28 = require("react/jsx-runtime");
function SharedProjectSections({ t, detail, lines }) {
  return /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)(import_jsx_runtime28.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("section", { className: "dshpx-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("h2", { className: "dshpx-h2", children: t("section.instructions") }),
      detail.instructions ? /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("p", { className: "dshpx-side-goal", style: { margin: 0 }, children: detail.instructions }) : /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("p", { className: "dshpx-muted", children: t("page.notSet") })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("section", { className: "dshpx-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("h2", { className: "dshpx-h2", children: t("memory.title") }),
      lines.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("p", { className: "dshpx-muted", children: t("note.empty") }) : /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("ul", { className: "dshpx-notes", children: lines.map((l, i) => {
        const h = /^(#{1,6})\s+(.*)$/.exec(l);
        return h ? /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("li", { className: `dshpx-note-h dshpx-note-h${Math.min(h[1].length, 4)}`, children: h[2] }, i) : /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("li", { className: "dshpx-note", children: l.replace(/^[-*]\s+/, "") }, i);
      }) })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("section", { className: "dshpx-card", children: [
      /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("h2", { className: "dshpx-h2", children: t("section.knowledge") }),
      detail.knowledge.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("p", { className: "dshpx-muted", children: t("page.files").replace("{n}", "0") }) : /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("ul", { className: "dshpx-files", children: detail.knowledge.map((f) => /* @__PURE__ */ (0, import_jsx_runtime28.jsxs)("li", { className: "dshpx-file", children: [
        /* @__PURE__ */ (0, import_jsx_runtime28.jsx)(import_dsh_client_ui_primitives19.IconDeliverDocRegular, { size: 15 }),
        /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("span", { className: "dshpx-file-name", title: f.name, children: f.dir ? f.name + "/" : f.name }),
        /* @__PURE__ */ (0, import_jsx_runtime28.jsx)("span", { className: "dshpx-file-size", children: formatBytes(f.size) })
      ] }, f.name)) })
    ] })
  ] });
}

// src/client/pages/SharedPage.tsx
var import_jsx_runtime29 = require("react/jsx-runtime");
function SharedPage({ t, refId }) {
  var _a2;
  const [detail, setDetail] = (0, import_react21.useState)(null);
  const [notes, setNotes] = (0, import_react21.useState)("");
  const [error, setError] = (0, import_react21.useState)(null);
  const cur = (0, import_react21.useRef)(refId);
  cur.current = refId;
  const load = (0, import_react21.useCallback)(() => {
    setError(null);
    const r = encodeURIComponent(refId);
    const stale = () => cur.current !== refId;
    Promise.all([getJson("detail?slug=" + r), getJson("notes?slug=" + r)]).then(([d, n]) => {
      var _a3;
      if (stale()) return;
      if ((d == null ? void 0 : d.ok) && d.project) {
        setDetail(d.project);
        setNotes((_a3 = n == null ? void 0 : n.notes) != null ? _a3 : "");
      } else setError((d == null ? void 0 : d.code) === "notFound" ? t("shared.gone") : t("error.generic"));
    }).catch(() => {
      if (!stale()) setError(t("error.generic"));
    });
  }, [refId, t]);
  (0, import_react21.useEffect)(() => {
    setDetail(null);
    setNotes("");
  }, [refId]);
  (0, import_react21.useEffect)(load, [load]);
  useOnProjectsChanged(load);
  const lines = notes.split("\n").filter((l) => l.trim());
  return /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)(import_jsx_runtime29.Fragment, { children: [
    /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: "dshpx-crumbs", children: [
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { type: "button", className: "dshpx-icon-btn dshpx-back", title: t("detail.back"), "aria-label": t("detail.back"), onClick: () => selectProject(null), children: /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(import_dsh_client_ui_primitives20.IconChevronLeftOutlineRegular, { size: 16 }) }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("button", { type: "button", className: "dshpx-crumb", onClick: () => selectProject(null), children: t("tree.title") }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("span", { className: "dshpx-crumb-sep", children: "/" }),
      /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("span", { className: "dshpx-crumb dshpx-crumb-cur", children: (_a2 = detail == null ? void 0 : detail.name) != null ? _a2 : refId })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: "dshpx-page-inner", children: [
      error && /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(ErrorBox, { t, message: error, onRetry: load }),
      !error && detail === null && /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { className: "dshpx-muted", children: t("loading") }),
      !error && detail !== null && /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: "dshpx-grid", children: [
        /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: "dshpx-head", children: [
          /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: "dshpx-head-row", children: [
            /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("h1", { className: "dshpx-h1", children: detail.name }),
            /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: "dshpx-head-actions", children: [
              /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("span", { className: "dshpx-badge", children: t("shared.badge") }),
              /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("button", { className: "dshpx-btn dshpx-btn-primary dshpx-btn-sm", type: "button", disabled: true, title: t("shared.noChat"), children: [
                /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(import_dsh_client_ui_primitives20.IconNewChatOutlineRegular, { size: 14 }),
                t("detail.newChat")
              ] })
            ] })
          ] }),
          /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("p", { className: "dshpx-desc", children: [
            t("shared.by").replace("{owner}", refId.slice(0, refId.indexOf(":"))),
            detail.description ? " \xB7 " + detail.description : ""
          ] }),
          detail.goal && /* @__PURE__ */ (0, import_jsx_runtime29.jsxs)("div", { className: "dshpx-goal", children: [
            /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("span", { className: "dshpx-goal-label", children: t("goal.title") }),
            /* @__PURE__ */ (0, import_jsx_runtime29.jsx)("p", { children: detail.goal })
          ] })
        ] }),
        /* @__PURE__ */ (0, import_jsx_runtime29.jsx)(SharedProjectSections, { t, detail, lines })
      ] })
    ] })
  ] });
}

// src/client/pages/ProjectsPanel.tsx
var import_jsx_runtime30 = require("react/jsx-runtime");
function ProjectsPanel() {
  useAssignments();
  const ctx = appCtx;
  if (!ctx) return null;
  const t = ctx.locale.bind("projects");
  const list = ctx.sessions.list;
  const snapshot = (0, import_react22.useSyncExternalStore)(
    (cb) => list.subscribe(cb),
    () => list.getSnapshot()
  );
  const allSessions = (0, import_react22.useMemo)(
    () => Object.values(snapshot.byId),
    [snapshot]
  );
  const selected = useSelection();
  return /* @__PURE__ */ (0, import_jsx_runtime30.jsx)("div", { className: "dshpx-root dshpx-page", children: isRef(selected) ? /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(SharedPage, { t, refId: selected }) : selected ? /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(ProjectPage, { t, slug: selected, allSessions }) : /* @__PURE__ */ (0, import_jsx_runtime30.jsx)(ProjectsGrid, { t, allSessions }) });
}

// src/client/project/ProjectHeaderButton.tsx
var import_react23 = require("react");
var import_dsh_client_ui_primitives21 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime31 = require("react/jsx-runtime");
function ProjectHeaderButton(props) {
  const t = props.t;
  const { sessionId, useSessions } = props;
  const row = useSessions((s) => s.byId[sessionId]);
  const [rows, setRows] = (0, import_react23.useState)(null);
  useAssignments();
  (0, import_react23.useEffect)(() => {
    let live = true;
    const load = () => {
      getJson("list").then((r) => {
        var _a2;
        if (live) setRows((r == null ? void 0 : r.ok) ? (_a2 = r.projects) != null ? _a2 : [] : null);
      }).catch(() => {
        if (live) setRows(null);
      });
    };
    load();
    projectsChangedListeners.add(load);
    return () => {
      live = false;
      projectsChangedListeners.delete(load);
    };
  }, []);
  const inProject = (0, import_react23.useMemo)(() => !!projectOfSession(rows != null ? rows : [], row), [rows, row]);
  if (!inProject) return null;
  return /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(
    "button",
    {
      className: "dshpx-header-btn",
      type: "button",
      title: t("header.open"),
      onClick: () => {
        var _a2;
        return (_a2 = appCtx) == null ? void 0 : _a2.sidebarRight.openTab("project");
      },
      children: /* @__PURE__ */ (0, import_jsx_runtime31.jsx)(import_dsh_client_ui_primitives21.IconFolderCloseRegular, { size: 16 })
    }
  );
}

// src/client/project/ProjectInfoBody.tsx
var import_react25 = require("react");

// src/client/project/ProjectContent.tsx
var import_react24 = require("react");

// src/client/project/ProjectHeader.tsx
var import_dsh_client_ui_primitives22 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime32 = require("react/jsx-runtime");
function ProjectHeader({ t, detail, compact, onEdit, onTogglePin, onRemove }) {
  return /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)("div", { className: "dshpx-head", children: [
    /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)("div", { className: "dshpx-head-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("h1", { className: "dshpx-h1", children: detail.name }),
      /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)("div", { className: "dshpx-head-actions", children: [
        detail.archived && /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)(
          "button",
          {
            className: "dshpx-btn dshpx-btn-ghost dshpx-btn-sm",
            type: "button",
            onClick: async () => {
              await postJson("archive?slug=" + encodeURIComponent(detail.slug), { archived: false }).catch(() => {
              });
              notifyProjectsChanged();
            },
            children: [
              /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(import_dsh_client_ui_primitives22.IconUnarchiveOutlineRegular, { size: 14 }),
              " ",
              t("menu.unarchive")
            ]
          }
        ),
        /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("button", { className: "dshpx-icon-btn", type: "button", title: t("menu.edit"), onClick: () => {
          var _a2, _b;
          return onEdit({ name: detail.name, description: (_a2 = detail.description) != null ? _a2 : "", goal: (_b = detail.goal) != null ? _b : "" });
        }, children: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(import_dsh_client_ui_primitives22.IconEditOutlineRegular, { size: 16 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("button", { className: "dshpx-icon-btn", type: "button", title: detail.starred ? t("detail.unstar") : t("detail.star"), onClick: () => onTogglePin(), children: detail.starred ? /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(import_dsh_client_ui_primitives22.IconPinFillRegular, { size: 16, className: "dshpx-pin-on" }) : /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(import_dsh_client_ui_primitives22.IconPinOutlineRegular, { size: 16 }) }),
        !compact && /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("button", { className: "dshpx-icon-btn dshpx-icon-btn-danger", type: "button", title: t("detail.delete"), onClick: () => onRemove(), children: /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(import_dsh_client_ui_primitives22.IconTrashOutlineRegular, { size: 16 }) }),
        /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)("button", { className: "dshpx-btn dshpx-btn-primary dshpx-btn-sm", type: "button", disabled: !detail.path, onClick: () => {
          if (detail.path) void startProjectChat(detail.path);
        }, children: [
          /* @__PURE__ */ (0, import_jsx_runtime32.jsx)(import_dsh_client_ui_primitives22.IconNewChatOutlineRegular, { size: 14 }),
          t("detail.newChat")
        ] })
      ] })
    ] }),
    detail.description && /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("p", { className: "dshpx-desc", children: detail.description }),
    detail.path && /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("p", { className: "dshpx-path", children: detail.path }),
    detail.goal ? /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)("div", { className: "dshpx-goal", children: [
      /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("span", { className: "dshpx-goal-label", children: t("goal.title") }),
      /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("p", { children: detail.goal })
    ] }) : /* @__PURE__ */ (0, import_jsx_runtime32.jsxs)("button", { type: "button", className: "dshpx-goal dshpx-goal-empty", onClick: () => {
      var _a2;
      return onEdit({ name: detail.name, description: (_a2 = detail.description) != null ? _a2 : "", goal: "" });
    }, children: [
      /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("span", { className: "dshpx-goal-label", children: t("goal.title") }),
      /* @__PURE__ */ (0, import_jsx_runtime32.jsx)("p", { children: t("goal.empty") })
    ] })
  ] });
}

// src/client/project/ProjectInlineEditor.tsx
var import_jsx_runtime33 = require("react/jsx-runtime");
function ProjectInlineEditor({ t, value, error, onChange, onSave, onEscape, onCancel }) {
  return /* @__PURE__ */ (0, import_jsx_runtime33.jsxs)("div", { className: "dshpx-head dshpx-edit", children: [
    /* @__PURE__ */ (0, import_jsx_runtime33.jsx)(
      "input",
      {
        className: "dshpx-input dshpx-edit-name",
        value: value.name,
        maxLength: 60,
        autoFocus: true,
        "aria-label": t("create.name"),
        onChange: (e) => onChange({ ...value, name: e.target.value }),
        onKeyDown: (e) => {
          if (e.key === "Enter") onSave();
          if (e.key === "Escape") onEscape();
        }
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime33.jsx)(
      "input",
      {
        className: "dshpx-input",
        value: value.description,
        placeholder: t("create.description.placeholder"),
        "aria-label": t("create.description"),
        onChange: (e) => onChange({ ...value, description: e.target.value }),
        onKeyDown: (e) => {
          if (e.key === "Enter") onSave();
          if (e.key === "Escape") onEscape();
        }
      }
    ),
    /* @__PURE__ */ (0, import_jsx_runtime33.jsxs)("label", { className: "dshpx-label", children: [
      t("goal.title"),
      /* @__PURE__ */ (0, import_jsx_runtime33.jsx)(
        "textarea",
        {
          className: "dshpx-textarea dshpx-goal-input",
          value: value.goal,
          placeholder: t("goal.placeholder"),
          maxLength: 2e3,
          onChange: (e) => onChange({ ...value, goal: e.target.value }),
          onKeyDown: (e) => {
            if (e.key === "Escape") onEscape();
          }
        }
      )
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime33.jsxs)("div", { className: "dshpx-btns", children: [
      error && /* @__PURE__ */ (0, import_jsx_runtime33.jsx)("span", { className: "dshpx-err", children: t("create.invalid") }),
      /* @__PURE__ */ (0, import_jsx_runtime33.jsx)("button", { className: "dshpx-btn dshpx-btn-ghost dshpx-btn-sm", onClick: onCancel, children: t("create.cancel") }),
      /* @__PURE__ */ (0, import_jsx_runtime33.jsx)("button", { className: "dshpx-btn dshpx-btn-primary dshpx-btn-sm", disabled: !value.name.trim(), onClick: () => onSave(), children: t("instructions.save") })
    ] })
  ] });
}

// src/client/project/ProjectContent.tsx
var import_jsx_runtime34 = require("react/jsx-runtime");
function ProjectContent({ t, slug, compact }) {
  const [detail, setDetail] = (0, import_react24.useState)(null);
  const [notes, setNotes] = (0, import_react24.useState)("");
  const [error, setError] = (0, import_react24.useState)(null);
  const load = (0, import_react24.useCallback)(() => {
    setError(null);
    Promise.all([
      getJson("detail?slug=" + encodeURIComponent(slug)),
      getJson("notes?slug=" + encodeURIComponent(slug))
    ]).then(([d, n]) => {
      var _a2;
      if ((d == null ? void 0 : d.ok) && d.project) {
        setDetail(d.project);
        setNotes((_a2 = n == null ? void 0 : n.notes) != null ? _a2 : "");
      } else setError(t("error.generic"));
    }).catch(() => setError(t("error.generic")));
  }, [slug, t]);
  (0, import_react24.useEffect)(load, [load]);
  const [editing, setEditing] = (0, import_react24.useState)(null);
  const [editErr, setEditErr] = (0, import_react24.useState)(false);
  const checkEdit = (0, import_react24.useCallback)(() => {
    var _a2, _b;
    if (pendingRequests.edit === slug && detail) {
      pendingRequests.edit = null;
      setEditing({ name: detail.name, description: (_a2 = detail.description) != null ? _a2 : "", goal: (_b = detail.goal) != null ? _b : "" });
    }
  }, [slug, detail]);
  (0, import_react24.useEffect)(checkEdit, [checkEdit]);
  useOnProjectsChanged(load);
  useOnProjectsChanged(checkEdit);
  (0, import_react24.useEffect)(() => {
    setEditing(null);
  }, [slug]);
  const saveEdit = async () => {
    if (!detail || !editing) return;
    const d = await postJson("rename?slug=" + encodeURIComponent(detail.slug), { name: editing.name, description: editing.description, goal: editing.goal }).catch(() => null);
    if (!(d == null ? void 0 : d.ok)) {
      setEditErr(true);
      return;
    }
    setEditErr(false);
    setEditing(null);
    notifyProjectsChanged();
  };
  const togglePin = async () => {
    if (!detail) return;
    await postJson("star?slug=" + encodeURIComponent(detail.slug), { starred: !detail.starred }).catch(() => {
    });
    notifyProjectsChanged();
  };
  const remove = async () => {
    if (!detail) return;
    if (!await confirmDelete(detail.name)) return;
    await postJson("delete?force=1&slug=" + encodeURIComponent(detail.slug)).catch(() => {
    });
    selectProject(null);
    notifyProjectsChanged();
  };
  return /* @__PURE__ */ (0, import_jsx_runtime34.jsxs)(import_jsx_runtime34.Fragment, { children: [
    error && /* @__PURE__ */ (0, import_jsx_runtime34.jsx)(ErrorBox, { t, message: error, onRetry: load }),
    !error && detail === null && /* @__PURE__ */ (0, import_jsx_runtime34.jsx)("p", { className: "dshpx-muted", children: t("loading") }),
    !error && detail !== null && /* @__PURE__ */ (0, import_jsx_runtime34.jsxs)(import_jsx_runtime34.Fragment, { children: [
      editing ? /* @__PURE__ */ (0, import_jsx_runtime34.jsx)(
        ProjectInlineEditor,
        {
          t,
          value: editing,
          error: editErr,
          onChange: setEditing,
          onSave: () => void saveEdit(),
          onEscape: () => setEditing(null),
          onCancel: () => {
            setEditing(null);
            setEditErr(false);
          }
        }
      ) : /* @__PURE__ */ (0, import_jsx_runtime34.jsx)(
        ProjectHeader,
        {
          t,
          detail,
          compact,
          onEdit: setEditing,
          onTogglePin: () => void togglePin(),
          onRemove: () => void remove()
        }
      ),
      /* @__PURE__ */ (0, import_jsx_runtime34.jsxs)("div", { className: "dshpx-grid", children: [
        /* @__PURE__ */ (0, import_jsx_runtime34.jsx)(Memory, { t, slug: detail.slug, notes, onSaved: setNotes }),
        /* @__PURE__ */ (0, import_jsx_runtime34.jsx)(KnowledgeFiles, { t, detail, onChange: load })
      ] }),
      /* @__PURE__ */ (0, import_jsx_runtime34.jsx)(InstructionsEditor, { t, detail, onChange: load })
    ] })
  ] });
}

// src/client/project/ProjectInfoBody.tsx
var import_jsx_runtime35 = require("react/jsx-runtime");
function ProjectInfoBody(props) {
  const t = props.t;
  const { sessionId, useSessions } = props;
  const row = useSessions((s) => s.byId[sessionId]);
  const [rows, setRows] = (0, import_react25.useState)(null);
  useAssignments();
  (0, import_react25.useEffect)(() => {
    let live = true;
    const load = () => {
      getJson("list").then((r) => {
        var _a2;
        if (live) setRows((r == null ? void 0 : r.ok) ? (_a2 = r.projects) != null ? _a2 : [] : null);
      }).catch(() => {
        if (live) setRows(null);
      });
    };
    load();
    projectsChangedListeners.add(load);
    return () => {
      live = false;
      projectsChangedListeners.delete(load);
    };
  }, []);
  const project = (0, import_react25.useMemo)(() => {
    var _a2;
    return (_a2 = projectOfSession(rows != null ? rows : [], row)) != null ? _a2 : null;
  }, [rows, row]);
  return /* @__PURE__ */ (0, import_jsx_runtime35.jsx)("div", { className: "dshpx-tabpane", children: /* @__PURE__ */ (0, import_jsx_runtime35.jsxs)("div", { className: "dshpx-detail-inner", children: [
    rows === null && /* @__PURE__ */ (0, import_jsx_runtime35.jsx)("p", { className: "dshpx-muted", children: t("loading") }),
    rows !== null && project === null && /* @__PURE__ */ (0, import_jsx_runtime35.jsxs)("div", { className: "dshpx-placeholder", children: [
      /* @__PURE__ */ (0, import_jsx_runtime35.jsx)("p", { className: "dshpx-h1", children: t("tab.project") }),
      /* @__PURE__ */ (0, import_jsx_runtime35.jsx)("p", { className: "dshpx-muted", children: t("tab.project.hint") })
    ] }),
    project !== null && /* @__PURE__ */ (0, import_jsx_runtime35.jsxs)(import_jsx_runtime35.Fragment, { children: [
      /* @__PURE__ */ (0, import_jsx_runtime35.jsx)("p", { className: "dshpx-hint", children: t("tab.project.hint") }),
      /* @__PURE__ */ (0, import_jsx_runtime35.jsx)(ProjectContent, { t, slug: project.slug, compact: true })
    ] })
  ] }) });
}

// src/client/plugin/registerProjectSurfaces.tsx
function registerProjectSurfaces(ctx, t) {
  ctx.effect(() => ctx.sidebarRightTabs.register({
    id: TAB_ID,
    kind: "project",
    multiple: true,
    priority: "extension",
    title: () => t("tab.project")
  }), "deep-projects: sidebar tab type");
  ctx.effect(() => {
    ctx.slots.inject(
      "sidebar.right.pane.tab",
      () => ctx.slots.register({ name: "sidebar.right.pane.tab", key: TAB_ID, locale: "projects" }, ProjectInfoBody)
    );
  }, "deep-projects: sidebar tab body");
  ctx.effect(() => {
    ctx.slots.inject(
      "sidebar.right.pane.tab.title",
      () => ctx.slots.register({ name: "sidebar.right.pane.tab.title", key: TAB_ID, locale: "projects" }, () => t("tab.project"))
    );
  }, "deep-projects: sidebar tab title");
  ctx.effect(() => {
    ctx.slots.inject(
      "conversation.session.header.utilities",
      () => ctx.slots.register({ name: "conversation.session.header.utilities", id: TAB_ID, order: 50, locale: "projects" }, ProjectHeaderButton)
    );
  }, "deep-projects: header button");
  ctx.effect(() => {
    ctx.slots.inject(
      "main",
      () => ctx.slots.register({ name: "main", key: PANEL_ID, locale: "projects" }, ProjectsPanel)
    );
  }, "deep-projects: main");
}

// src/client/components/ProjectsPanelIcon.tsx
var import_dsh_client_ui_primitives23 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime36 = require("react/jsx-runtime");
function ProjectsPanelIcon({ size }) {
  return /* @__PURE__ */ (0, import_jsx_runtime36.jsx)(import_dsh_client_ui_primitives23.IconGoalOutlineRegular, { size, className: "dshpx-nav-icon" });
}

// src/client/pages/PinnedProjectPanel.tsx
var import_react26 = require("react");
var import_jsx_runtime37 = require("react/jsx-runtime");
function PinnedProjectPanel({ slug }) {
  (0, import_react26.useEffect)(() => {
    selectProject(slug);
  }, [slug]);
  return /* @__PURE__ */ (0, import_jsx_runtime37.jsx)(ProjectsPanel, {});
}

// src/client/sidebar/mountSidebarSeat.tsx
var import_client2 = require("react-dom/client");

// src/client/sidebar/ProjectsSidebarGroup.tsx
var import_react27 = require("react");

// src/client/sidebar/SidebarProjectRow.tsx
var import_dsh_client_ui_primitives25 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/components/LeadSlot.tsx
var import_dsh_client_ui_primitives24 = require("@deepseek-ai/dsh-client-ui-primitives");
var import_jsx_runtime38 = require("react/jsx-runtime");
function LeadSlot({ open, onToggle, label }) {
  return /* @__PURE__ */ (0, import_jsx_runtime38.jsxs)("span", { className: "dshpx-lead", children: [
    /* @__PURE__ */ (0, import_jsx_runtime38.jsx)("span", { className: "dshpx-lead-folder", "aria-hidden": "true", children: /* @__PURE__ */ (0, import_jsx_runtime38.jsx)(import_dsh_client_ui_primitives24.IconGoalOutlineRegular, { size: 16 }) }),
    /* @__PURE__ */ (0, import_jsx_runtime38.jsx)(
      "button",
      {
        type: "button",
        className: "dshpx-lead-arrow",
        "aria-label": label,
        "aria-expanded": open,
        onClick: (e) => {
          e.stopPropagation();
          onToggle();
        },
        onKeyDown: (e) => e.stopPropagation(),
        children: /* @__PURE__ */ (0, import_jsx_runtime38.jsx)(import_dsh_client_ui_primitives24.IconTriangleRightFillRegular, { size: 12, className: open ? "dshpx-arrow-open" : void 0 })
      }
    )
  ] });
}

// src/client/sidebar/SidebarProjectRow.tsx
var import_jsx_runtime39 = require("react/jsx-runtime");
function SidebarProjectRow({ t, project: p, open, chats, onToggle }) {
  return /* @__PURE__ */ (0, import_jsx_runtime39.jsxs)("div", { children: [
    /* @__PURE__ */ (0, import_jsx_runtime39.jsxs)(
      "div",
      {
        className: `dshpx-side-row${open ? " dshpx-side-row-open" : ""}`,
        role: "button",
        tabIndex: 0,
        "aria-expanded": open,
        title: p.name,
        onClick: () => showProject(p.slug),
        onKeyDown: (e) => {
          if (e.key === "Enter") showProject(p.slug);
        },
        children: [
          /* @__PURE__ */ (0, import_jsx_runtime39.jsx)(LeadSlot, { open, onToggle, label: open ? t("tree.collapse") : t("tree.expand") }),
          /* @__PURE__ */ (0, import_jsx_runtime39.jsx)("span", { className: "dshpx-side-row-name", children: p.name }),
          /* @__PURE__ */ (0, import_jsx_runtime39.jsxs)("span", { className: "dshpx-side-actions", children: [
            /* @__PURE__ */ (0, import_jsx_runtime39.jsx)(MoreButton, { label: t("menu.more"), onClick: (e) => openProjectMenu(e, p) }),
            /* @__PURE__ */ (0, import_jsx_runtime39.jsx)(
              "button",
              {
                className: "dshpx-icon-btn",
                title: t("row.newChat"),
                disabled: !p.path,
                onClick: (e) => {
                  e.stopPropagation();
                  if (p.path) void startProjectChat(p.path);
                },
                children: /* @__PURE__ */ (0, import_jsx_runtime39.jsx)(import_dsh_client_ui_primitives25.IconNewChatOutlineRegular, { size: 16 })
              }
            )
          ] })
        ]
      }
    ),
    open && /* @__PURE__ */ (0, import_jsx_runtime39.jsxs)("div", { className: "dshpx-side-children", children: [
      chats.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime39.jsx)("span", { className: "dshpx-empty", children: t("sessions.empty") }),
      chats.map((r) => /* @__PURE__ */ (0, import_jsx_runtime39.jsxs)("div", { className: "dshpx-side-child", role: "button", tabIndex: 0, onClick: () => openChat(r.id), onKeyDown: (e) => {
        if (e.key === "Enter") openChat(r.id);
      }, title: sessionTitle(r, t), children: [
        /* @__PURE__ */ (0, import_jsx_runtime39.jsx)(ChatStatusDot, { sessionId: r.id }),
        /* @__PURE__ */ (0, import_jsx_runtime39.jsx)("span", { className: "dshpx-side-child-title", children: sessionTitle(r, t) }),
        /* @__PURE__ */ (0, import_jsx_runtime39.jsx)("span", { className: "dshpx-side-actions", children: /* @__PURE__ */ (0, import_jsx_runtime39.jsx)(MoreButton, { label: t("menu.more"), onClick: (e) => openChatMenu(e, r.id, sessionTitle(r, t)) }) })
      ] }, r.id))
    ] })
  ] });
}

// src/client/sidebar/ProjectsSidebarGroup.tsx
var import_jsx_runtime40 = require("react/jsx-runtime");
function ProjectsSidebarGroup() {
  var _a2, _b;
  useAssignments();
  const [rows, setRows] = (0, import_react27.useState)(null);
  const [error, setError] = (0, import_react27.useState)(null);
  const [expanded, setExpanded] = (0, import_react27.useState)(() => /* @__PURE__ */ new Set());
  const selected = useSelection();
  const t = (_a2 = appCtx) == null ? void 0 : _a2.locale.bind("projects");
  const load = (0, import_react27.useCallback)(() => {
    setError(null);
    getJson("list").then((d) => {
      const list2 = Array.isArray(d == null ? void 0 : d.projects) ? d.projects : [];
      list2.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setRows(list2.filter((p) => p.starred && !p.archived));
    }).catch(() => {
      if (t) setError(t("error.generic"));
      setRows([]);
    });
  }, [t]);
  (0, import_react27.useEffect)(() => {
    load();
  }, [load, selected]);
  useOnProjectsChanged(load);
  const list = (_b = appCtx) == null ? void 0 : _b.sessions.list;
  const snapshot = (0, import_react27.useSyncExternalStore)(
    (cb) => {
      var _a3;
      return (_a3 = list == null ? void 0 : list.subscribe(cb)) != null ? _a3 : (() => () => {
      });
    },
    () => {
      var _a3;
      return (_a3 = list == null ? void 0 : list.getSnapshot()) != null ? _a3 : EMPTY_SESSIONS;
    }
  );
  const allSessions = (0, import_react27.useMemo)(
    () => Object.values(snapshot.byId),
    [snapshot]
  );
  if (!t) return null;
  if (error) return /* @__PURE__ */ (0, import_jsx_runtime40.jsx)("span", { style: { padding: "2px 8px", fontSize: 12, opacity: 0.7 }, title: t("error.generic"), children: "\u26A0" });
  if (rows === null) return null;
  if (rows.length === 0) return null;
  const toggle = (slug) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  };
  return /* @__PURE__ */ (0, import_jsx_runtime40.jsx)("nav", { className: "dshpx-side", "aria-label": t("nav"), children: rows.map((p) => /* @__PURE__ */ (0, import_jsx_runtime40.jsx)(
    SidebarProjectRow,
    {
      t,
      project: p,
      open: expanded.has(p.slug),
      chats: sessionsFor(p, allSessions),
      onToggle: () => toggle(p.slug)
    },
    p.slug
  )) });
}

// src/client/sidebar/mountSidebarSeat.tsx
var import_jsx_runtime41 = require("react/jsx-runtime");
var seatMounted = false;
function setSeatMounted(mounted) {
  seatMounted = mounted;
}
function mountSidebarSeat() {
  const host = document.createElement("div");
  host.className = "dshpx-seat";
  const root = (0, import_client2.createRoot)(host);
  root.render(/* @__PURE__ */ (0, import_jsx_runtime41.jsx)(ProjectsSidebarGroup, {}));
  const started = Date.now();
  let warned = false;
  const place = () => {
    const region = document.querySelector('[class$="_regionArea"], [class*="_regionArea "]');
    if (!region || host.parentElement === region && region.firstElementChild === host) {
      if (!region && !warned && Date.now() - started > 1e4) {
        warned = true;
        console.warn(`deep-projects: sidebar seat could not find dsh's workspace region (class "*_regionArea") \u2014 pinned projects fall back to plain sidebar rows. A dsh update likely renamed it.`);
      }
      return;
    }
    region.prepend(host);
    if (!seatMounted) {
      setSeatMounted(true);
      notifyProjectsChanged();
    }
  };
  place();
  let raf = 0;
  const schedule = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      place();
    });
  };
  const mo = new MutationObserver(schedule);
  mo.observe(document.body, { childList: true, subtree: true });
  return () => {
    if (raf) cancelAnimationFrame(raf);
    mo.disconnect();
    root.unmount();
    host.remove();
    setSeatMounted(false);
  };
}

// src/client/uploads/mountUploadDock.tsx
var import_client3 = require("react-dom/client");

// src/client/uploads/UploadDock.tsx
var import_react29 = require("react");
var import_dsh_client_ui_primitives26 = require("@deepseek-ai/dsh-client-ui-primitives");

// src/client/uploads/RemoteUploadRow.tsx
var import_jsx_runtime42 = require("react/jsx-runtime");
function RemoteUploadRow({ t, upload: u, speed: sp }) {
  const done = Math.min(u.got * u.chunk, u.total);
  return /* @__PURE__ */ (0, import_jsx_runtime42.jsxs)("div", { className: "dshpx-up", children: [
    /* @__PURE__ */ (0, import_jsx_runtime42.jsxs)("div", { className: "dshpx-up-head", children: [
      /* @__PURE__ */ (0, import_jsx_runtime42.jsx)("b", { children: t("upload.title").replace("{name}", projectName(u.slug)) }),
      /* @__PURE__ */ (0, import_jsx_runtime42.jsxs)("span", { children: [
        t("upload.where"),
        " \xB7 ",
        t("upload.bgShort")
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime42.jsxs)("div", { className: "dshpx-up-row", children: [
      /* @__PURE__ */ (0, import_jsx_runtime42.jsx)("span", { className: "dshpx-up-name", title: u.name, children: u.name }),
      /* @__PURE__ */ (0, import_jsx_runtime42.jsx)("div", { className: "dshpx-bar", children: /* @__PURE__ */ (0, import_jsx_runtime42.jsx)("i", { style: { width: 100 * done / u.total + "%" } }) }),
      /* @__PURE__ */ (0, import_jsx_runtime42.jsxs)("span", { className: "dshpx-up-pct", children: [
        Math.floor(100 * done / u.total),
        "%"
      ] })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime42.jsxs)("div", { className: "dshpx-up-sub", children: [
      formatBytes(done),
      " / ",
      formatBytes(u.total),
      sp > 0 && ` \xB7 ${formatBytes(sp)}/s \xB7 ~${formatEta((u.total - done) / sp)} ${t("upload.left")}`
    ] })
  ] });
}

// src/client/uploads/useRemoteUploads.ts
var import_react28 = require("react");
function useRemoteUploads() {
  const [remote, setRemote] = (0, import_react28.useState)([]);
  const [speeds, setSpeeds] = (0, import_react28.useState)({});
  (0, import_react28.useEffect)(() => {
    let stop = false;
    const last = /* @__PURE__ */ new Map();
    const tick = async () => {
      const r = await getJson("uploads").catch(() => null);
      if (stop || !(r == null ? void 0 : r.ok)) return;
      const now = Date.now();
      const sp = {};
      for (const u of r.uploads) {
        const key = u.slug + "/" + u.name;
        const bytes = Math.min(u.got * u.chunk, u.total);
        const prev = last.get(key);
        if (prev && now > prev.at) sp[key] = Math.max(0, (bytes - prev.bytes) / ((now - prev.at) / 1e3));
        last.set(key, { bytes, at: now });
      }
      setRemote(r.uploads);
      setSpeeds(sp);
    };
    void tick();
    const id = setInterval(() => void tick(), 3e3);
    return () => {
      stop = true;
      clearInterval(id);
    };
  }, []);
  return { remote, speeds };
}

// src/client/uploads/UploadDock.tsx
var import_jsx_runtime43 = require("react/jsx-runtime");
function UploadDock({ t }) {
  const batches = useUploads();
  const [open, setOpen] = (0, import_react29.useState)(false);
  const [flash, setFlash] = (0, import_react29.useState)(false);
  const [leaving, setLeaving] = (0, import_react29.useState)(false);
  const wasActive = (0, import_react29.useRef)(false);
  const running = batches.filter((b) => b.running);
  const { remote, speeds } = useRemoteUploads();
  (0, import_react29.useEffect)(() => {
    if (!running.length) return;
    const warn = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [running.length]);
  (0, import_react29.useEffect)(() => {
    if (!running.length) return;
    const id = setInterval(emitUploadChange, 1e3);
    return () => clearInterval(id);
  }, [running.length]);
  const orphans = remote.filter((u) => !running.some((b) => b.slug === u.slug));
  const active = running.length > 0 || orphans.length > 0;
  const failed = batches.reduce((a, b) => a + batchStats(b).failed, 0);
  const finished = !active && failed === 0 && (batches.length > 0 || flash);
  (0, import_react29.useEffect)(() => {
    if (wasActive.current && !active && failed === 0 && batches.length === 0) setFlash(true);
    wasActive.current = active;
  }, [active, failed, batches.length]);
  (0, import_react29.useEffect)(() => {
    if (!finished || open) {
      setLeaving(false);
      return;
    }
    const a = setTimeout(() => setLeaving(true), 6e3);
    const b = setTimeout(() => {
      for (const x of uploadBatches.values()) if (!x.running) clearUploads(x.slug);
      setFlash(false);
      setLeaving(false);
    }, 6350);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [finished, open]);
  (0, import_react29.useEffect)(() => {
    if (!batches.length && !flash && !orphans.length) setOpen(false);
  }, [batches.length, flash, orphans.length]);
  if (!batches.length && !orphans.length && !flash) return null;
  const all = batches.map(batchStats);
  const size = all.reduce((a, s) => a + s.size, 0) + orphans.reduce((a, u) => a + u.total, 0);
  const sent = all.reduce((a, s) => a + s.sent, 0) + orphans.reduce((a, u) => a + Math.min(u.got * u.chunk, u.total), 0);
  const pct = size ? Math.floor(100 * sent / size) : 0;
  const label = active ? `${t("upload.dock")} ${pct}%` : failed ? `${failed} ${t("upload.failed")}` : t("upload.dockDone");
  return /* @__PURE__ */ (0, import_jsx_runtime43.jsxs)("div", { className: `dshpx-dock${leaving ? " dshpx-dock-leave" : ""}`, children: [
    open && /* @__PURE__ */ (0, import_jsx_runtime43.jsxs)("div", { className: "dshpx-dock-pop", children: [
      batches.map((b) => /* @__PURE__ */ (0, import_jsx_runtime43.jsx)(UploadPanel, { t, b, header: true }, b.slug)),
      orphans.map((u) => {
        var _a2;
        return /* @__PURE__ */ (0, import_jsx_runtime43.jsx)(RemoteUploadRow, { t, upload: u, speed: (_a2 = speeds[u.slug + "/" + u.name]) != null ? _a2 : 0 }, u.slug + "/" + u.name);
      })
    ] }),
    /* @__PURE__ */ (0, import_jsx_runtime43.jsxs)("button", { className: `dshpx-dock-chip${failed && !active ? " dshpx-dock-bad" : ""}${finished ? " dshpx-dock-ok" : ""}`, onClick: () => setOpen((o) => !o), children: [
      active && /* @__PURE__ */ (0, import_jsx_runtime43.jsx)("span", { className: "dshpx-dock-spin" }),
      finished && /* @__PURE__ */ (0, import_jsx_runtime43.jsx)(import_dsh_client_ui_primitives26.IconCheckOutlineRegular, { size: 15 }),
      /* @__PURE__ */ (0, import_jsx_runtime43.jsx)("span", { children: label }),
      !finished && /* @__PURE__ */ (0, import_jsx_runtime43.jsx)("span", { className: "dshpx-dock-mini", children: /* @__PURE__ */ (0, import_jsx_runtime43.jsx)("i", { style: { width: pct + "%" } }) })
    ] })
  ] });
}

// src/client/uploads/mountUploadDock.tsx
var import_jsx_runtime44 = require("react/jsx-runtime");
var dockRoot = null;
var dockHost = null;
function mountUploadDock() {
  const t = appCtx.locale.bind("projects");
  dockHost = document.body.appendChild(document.createElement("div"));
  dockRoot = (0, import_client3.createRoot)(dockHost);
  dockRoot.render(/* @__PURE__ */ (0, import_jsx_runtime44.jsx)(UploadDock, { t }));
  return () => {
    dockRoot == null ? void 0 : dockRoot.unmount();
    dockHost == null ? void 0 : dockHost.remove();
    dockRoot = null;
    dockHost = null;
  };
}

// src/client/plugin/registerSidebar.tsx
var import_jsx_runtime45 = require("react/jsx-runtime");
function registerSidebar(ctx, t) {
  ctx.effect(() => {
    ctx.slots.inject(
      "sidebar.panellist",
      () => ctx.slots.register(
        { name: "sidebar.panellist", id: PANEL_ID, order: 20, label: () => t("nav"), locale: "projects" },
        ProjectsPanelIcon
      )
    );
  }, "deep-projects: sidebar");
  ctx.effect(mountSidebarSeat, "deep-projects: sidebar projects");
  ctx.effect(mountUploadDock, "deep-projects: upload dock");
  ctx.effect(() => {
    const onClick = (e) => {
      var _a2, _b;
      const row = (_b = (_a2 = e.target) == null ? void 0 : _a2.closest) == null ? void 0 : _b.call(_a2, 'button, a, [role="button"], [role="menuitem"]');
      if (row == null ? void 0 : row.querySelector(".dshpx-nav-icon")) selectProject(null);
    };
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
    };
  }, "deep-projects: projects row resets to tiles");
  ctx.effect(() => ctx.slots.inject("sidebar.panellist", () => {
    let disposers = [];
    let live = true;
    const clear = () => {
      for (const off of disposers) off();
      disposers = [];
    };
    const sync = () => {
      getJson("list").then((d) => {
        if (!live) return;
        clear();
        if (seatMounted) return;
        const pinned = (Array.isArray(d == null ? void 0 : d.projects) ? d.projects : []).filter((p) => p.starred && !p.archived);
        pinned.forEach((p, i) => {
          const id = PANEL_ID + ":" + p.slug;
          const Panel = () => /* @__PURE__ */ (0, import_jsx_runtime45.jsx)(PinnedProjectPanel, { slug: p.slug });
          disposers.push(ctx.slots.register({ name: "main", key: id, locale: "projects" }, Panel));
          disposers.push(ctx.slots.register({ name: "sidebar.panellist", id, order: 21 + i, label: () => p.name, locale: "projects" }, ProjectsPanelIcon));
        });
      }).catch(() => {
      });
    };
    sync();
    projectsChangedListeners.add(sync);
    return () => {
      live = false;
      projectsChangedListeners.delete(sync);
      clear();
    };
  }), "deep-projects: sidebar rows (stock dsh)");
}

// src/client/plugin/registerSubmenuFit.ts
function registerSubmenuFit(ctx) {
  ctx.effect(() => {
    const fit = () => {
      for (const el2 of document.querySelectorAll('[role="menu"][class*="_submenu"]')) {
        let r = el2.getBoundingClientRect();
        if (r.top < 12) {
          el2.style.maxHeight = Math.max(120, r.bottom - 12) + "px";
          el2.style.overflowY = "auto";
          r = el2.getBoundingClientRect();
        }
        const wrap = el2.parentElement;
        if (!wrap) continue;
        const w = wrap.getBoundingClientRect();
        wrap.style.setProperty("--dshpx-row-h", w.height + "px");
        wrap.style.setProperty("--dshpx-tri-h", Math.max(w.height, w.bottom - r.top) + "px");
      }
    };
    const track = (e) => {
      var _a2, _b;
      const wrap = (_b = (_a2 = e.target) == null ? void 0 : _a2.closest) == null ? void 0 : _b.call(_a2, '[class*="_itemWrap"]');
      if (!(wrap == null ? void 0 : wrap.querySelector(':scope > [class*="_submenu"]'))) return;
      const r = wrap.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom || e.clientX > r.right) return;
      wrap.style.setProperty("--dshpx-tri-x", Math.max(0, e.clientX - r.left) + "px");
    };
    document.addEventListener("pointermove", track, true);
    let raf = 0;
    const schedule = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        fit();
      });
    };
    const mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      if (raf) cancelAnimationFrame(raf);
      mo.disconnect();
      document.removeEventListener("pointermove", track, true);
    };
  }, "deep-projects: submenu fit");
}

// src/client/plugin/syncChatAssignments.ts
function syncChatAssignments(ctx) {
  ctx.effect(() => {
    const loadAssignments = () => {
      getJson("assignments").then((r) => {
        if ((r == null ? void 0 : r.ok) && Array.isArray(r.assignments)) setAssignments(r.assignments);
      }).catch(() => {
      });
    };
    loadAssignments();
    projectsChangedListeners.add(loadAssignments);
    return () => {
      projectsChangedListeners.delete(loadAssignments);
    };
  }, "deep-projects: chat assignments");
  ctx.effect(() => {
    let lastPrune = 0;
    let inflight = false;
    const maybePrune = () => {
      var _a2, _b;
      if (assignments.size === 0 || inflight) return;
      const now = Date.now();
      if (now - lastPrune < 6e4) return;
      lastPrune = now;
      const rows = Object.keys((_b = (_a2 = appCtx) == null ? void 0 : _a2.sessions.list.getSnapshot().byId) != null ? _b : {});
      if (rows.length === 0) return;
      inflight = true;
      postJson("assignments-prune", { live: rows }).then((r) => {
        if (r == null ? void 0 : r.ok) {
          lastPrune = Date.now();
          loadAssignmentsOnce();
        }
      }).catch(() => {
      }).finally(() => {
        inflight = false;
      });
    };
    const loadAssignmentsOnce = () => {
      getJson("assignments").then((r) => {
        if ((r == null ? void 0 : r.ok) && Array.isArray(r.assignments)) setAssignments(r.assignments);
      }).catch(() => {
      });
    };
    const off = ctx.sessions.list.subscribe(maybePrune);
    maybePrune();
    return off;
  }, "deep-projects: assignment prune");
}

// src/client/plugin/syncMoveTargets.ts
function syncMoveTargets(ctx) {
  ctx.effect(() => {
    const loadTargets = () => {
      getJson("list").then((r) => {
        var _a2;
        setMoveTargets((r == null ? void 0 : r.ok) ? (_a2 = r.projects) != null ? _a2 : [] : []);
      }).catch(() => {
      });
    };
    loadTargets();
    projectsChangedListeners.add(loadTargets);
    return () => {
      projectsChangedListeners.delete(loadTargets);
    };
  }, "deep-projects: move targets");
}

// src/client/styles.ts
var STYLE_ID2 = "dshpx-styles";
var CSS2 = `
.dshpx-root {
  --dshpx-line: color-mix(in srgb, var(--dsw-alias-label-primary) 9%, transparent);
  --dshpx-fill: var(--dsw-alias-bg-skeleton);
  --dshpx-hover: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-skeleton));
  font-family: inherit; color: var(--dsw-alias-label-primary);
}
.dshpx-side, .dshpx-tabpane { --dshpx-line: color-mix(in srgb, var(--dsw-alias-label-primary) 9%, transparent);
  --dshpx-fill: var(--dsw-alias-bg-skeleton); --dshpx-hover: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-skeleton)); }
.dshpx-root svg, .dshpx-side svg, .dshpx-tabpane svg, .dshpx-header-btn svg { fill: currentColor; }
.dshpx-root button, .dshpx-tabpane button { font-family: inherit; }

.dshpx-search {
  display: flex; align-items: center; gap: 8px; padding: 7px 12px;
  background: var(--dshpx-fill); border: 1px solid transparent; border-radius: 10px;
  color: var(--dsw-alias-label-caption); transition: border-color 120ms ease;
}
.dshpx-search:focus-within { border-color: var(--dshpx-line); }
.dshpx-search input {
  flex: 1; min-width: 0; border: none; outline: none; background: transparent;
  font-size: 13px; color: var(--dsw-alias-label-primary); font-family: inherit;
}
.dshpx-search input::placeholder { color: var(--dsw-alias-label-caption); }

.dshpx-list { display: flex; flex-direction: column; gap: 1px; }
.dshpx-row {
  display: flex; align-items: center; gap: 8px; width: 100%; box-sizing: border-box;
  padding: 7px 8px; border: none; border-radius: 8px; background: transparent;
  cursor: pointer; font-size: 13.5px; color: var(--dsw-alias-label-primary); text-align: left;
  font-family: inherit; transition: background 120ms ease;
}
.dshpx-row:hover { background: var(--dshpx-hover); }
.dshpx-row-active, .dshpx-row-active:hover { background: var(--dshpx-fill); font-weight: 550; }
.dshpx-row-actions { display: inline-flex; flex: none; gap: 2px; opacity: 0; transition: opacity 100ms ease; }
.dshpx-row:hover .dshpx-row-actions, .dshpx-row:focus-within .dshpx-row-actions { opacity: 1; }
.dshpx-icon-btn {
  display: inline-flex; align-items: center; justify-content: center;
  border: none; background: transparent; cursor: pointer; padding: 5px; border-radius: 6px;
  color: var(--dsw-alias-label-caption); transition: background 120ms ease, color 120ms ease;
}
.dshpx-icon-btn:hover { background: var(--dshpx-hover); color: var(--dsw-alias-label-primary); }
.dshpx-icon-btn-danger:hover { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
.dshpx-pin-on { color: var(--dsw-alias-label-primary); }
.dshpx-count {
  flex: none; min-width: 18px; padding: 1px 7px; border-radius: 999px; text-align: center;
  font-size: 11px; font-weight: 500; font-variant-numeric: tabular-nums;
  color: var(--dsw-alias-label-caption); background: var(--dshpx-fill);
}
.dshpx-empty { font-size: 12.5px; padding: 4px 8px; color: var(--dsw-alias-label-caption); }
.dshpx-muted { margin: 0; color: var(--dsw-alias-label-caption); font-size: 13px; }
.dshpx-notice {
  display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 10px 14px;
  border-radius: 10px; font-size: 13px; color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);
}

/* ---- right: detail ---- */
.dshpx-detail { flex: 1; min-width: 0; overflow-y: auto; padding: 32px 40px; display: flex; justify-content: center; }
.dshpx-detail-inner { display: flex; flex-direction: column; gap: 20px; max-width: 920px; width: 100%; }
.dshpx-placeholder {
  flex: 1; display: flex; flex-direction: column; gap: 8px;
  align-items: center; justify-content: center; padding: 48px 24px; text-align: center;
}
.dshpx-h1 { font-size: 26px; font-weight: 650; letter-spacing: -0.01em; margin: 0; color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; }
.dshpx-h2 { font-size: 14px; font-weight: 600; margin: 0; color: var(--dsw-alias-label-primary); display: flex; align-items: center; gap: 8px; }
.dshpx-desc { margin: 0; font-size: 14px; color: var(--dsw-alias-label-secondary); line-height: 1.5; }
.dshpx-path {
  align-self: flex-start; margin: 0; padding: 2px 8px; border-radius: 6px; font-size: 12px; word-break: break-all;
  color: var(--dsw-alias-label-caption); background: var(--dshpx-fill); font-family: var(--ds-font-family-code, ui-monospace, monospace);
}
.dshpx-head { display: flex; flex-direction: column; gap: 8px; padding-bottom: 4px; }
.dshpx-head-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.dshpx-head-actions { display: flex; align-items: center; gap: 6px; flex: none; }
.dshpx-grid { display: flex; flex-direction: column; gap: 20px; }
.dshpx-card {
  border: 1px solid var(--dshpx-line); border-radius: 14px; padding: 18px 20px;
  display: flex; flex-direction: column; gap: 12px; min-width: 0;
}
.dshpx-card-accent { background: var(--dshpx-fill); border-color: transparent; }
.dshpx-card-head { display: flex; flex-direction: column; gap: 4px; }
.dshpx-hint { margin: 0; font-size: 12.5px; color: var(--dsw-alias-label-caption); line-height: 1.5; }
.dshpx-row-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.dshpx-input-row { display: flex; gap: 8px; align-items: center; }
.dshpx-input {
  flex: 1; min-width: 0; box-sizing: border-box;
  background: var(--dsw-alias-bg-base); border: 1px solid var(--dshpx-line);
  border-radius: 10px; padding: 9px 12px; font-size: 13.5px; color: var(--dsw-alias-label-primary); font-family: inherit;
  outline: none; transition: border-color 120ms ease, box-shadow 120ms ease;
}
.dshpx-input:focus, .dshpx-textarea:focus {
  border-color: color-mix(in srgb, var(--dsw-alias-label-primary) 30%, transparent);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
}
.dshpx-input::placeholder, .dshpx-textarea::placeholder { color: var(--dsw-alias-label-caption); }
.dshpx-textarea {
  width: 100%; min-height: 200px; resize: vertical; box-sizing: border-box;
  background: var(--dsw-alias-bg-base); border: 1px solid var(--dshpx-line);
  border-radius: 10px; padding: 12px 14px; font-size: 13px; line-height: 1.6;
  color: var(--dsw-alias-label-primary); font-family: var(--ds-font-family-code, ui-monospace, monospace);
  outline: none; transition: border-color 120ms ease, box-shadow 120ms ease;
}
.dshpx-notes { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; max-height: 420px; overflow-y: auto; }
.dshpx-note {
  font-size: 13px; color: var(--dsw-alias-label-secondary); line-height: 1.5; overflow-wrap: anywhere;
  padding: 3px 10px; border-radius: 6px;
}
.dshpx-note-h { margin: 10px 0 2px; padding: 0 10px; font-size: 12.5px; font-weight: 600; color: var(--dsw-alias-label-primary); }
.dshpx-note-h:first-child { margin-top: 0; }
.dshpx-note-h1, .dshpx-note-h2 { font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--dsw-alias-label-caption); }
.dshpx-note-h4 { font-weight: 550; color: var(--dsw-alias-label-secondary); }
.dshpx-note-date { margin-left: 8px; font-size: 11px; color: var(--dsw-alias-label-caption); white-space: nowrap; }
.dshpx-note:hover { background: var(--dshpx-hover); }
.dshpx-files { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
.dshpx-file { display: flex; align-items: center; gap: 10px; padding: 6px 6px 6px 10px; border-radius: 8px; font-size: 13px; }
.dshpx-file:hover { background: var(--dshpx-hover); }
.dshpx-file > svg { flex: none; color: var(--dsw-alias-label-caption); }
.dshpx-file-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-primary); }
.dshpx-file-size { flex: none; font-size: 11.5px; color: var(--dsw-alias-label-caption); font-variant-numeric: tabular-nums; }
.dshpx-up { display: flex; flex-direction: column; gap: 4px; margin: 2px 0 6px; }
.dshpx-dock-pop .dshpx-up + .dshpx-up { margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--dshpx-line); }
.dshpx-up-head { display: flex; flex-direction: column; gap: 1px; margin-bottom: 2px; }
.dshpx-up-head b { font-size: 12.5px; font-weight: 600; color: var(--dsw-alias-label-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-up-head span { font-size: 11px; color: var(--dsw-alias-label-caption); }
.dshpx-up-row { display: flex; align-items: center; gap: 8px; font-size: 12px; }
.dshpx-up-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-primary); }
.dshpx-up-pct { flex: none; width: 56px; text-align: right; font-size: 11.5px; color: var(--dsw-alias-label-caption); font-variant-numeric: tabular-nums; }
.dshpx-dock { position: fixed; right: 18px; bottom: 18px; z-index: 2147483000; display: flex; flex-direction: column; align-items: flex-end; gap: 8px; font-size: 13px; }
.dshpx-dock-chip { display: inline-flex; align-items: center; gap: 8px; padding: 8px 14px; border-radius: 999px; cursor: pointer;
  border: 1px solid var(--dshpx-line); background: var(--dsw-alias-bg-base); color: var(--dsw-alias-label-primary);
  box-shadow: 0 4px 18px rgba(0,0,0,.18); font: inherit; font-variant-numeric: tabular-nums; }
.dshpx-dock-chip:hover { background: var(--dshpx-hover); }
.dshpx-dock { transition: opacity 320ms ease, transform 320ms ease; }
.dshpx-dock-leave { opacity: 0; transform: translateY(8px); pointer-events: none; }
.dshpx-dock-ok { position: relative; color: var(--dsw-alias-state-success-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 14%, var(--dsw-alias-bg-base));
  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 45%, transparent);
  animation: dshpx-pop 420ms cubic-bezier(.2,.9,.3,1.3); }
.dshpx-dock-ok::after { content: ''; position: absolute; inset: -1px; border-radius: inherit; pointer-events: none;
  border: 2px solid var(--dsw-alias-state-success-primary); animation: dshpx-ring 1.1s ease-out 2; }
@keyframes dshpx-pop { 0% { transform: scale(.88); } 60% { transform: scale(1.07); } 100% { transform: scale(1); } }
@keyframes dshpx-ring { from { opacity: .8; transform: scale(1); } to { opacity: 0; transform: scale(1.25, 1.7); } }
.dshpx-bar-ok > i { background: var(--dsw-alias-state-success-primary); }
.dshpx-ok { color: var(--dsw-alias-state-success-primary); display: inline-flex; justify-content: center; }
@media (prefers-reduced-motion: reduce) { .dshpx-dock-ok, .dshpx-dock-ok::after { animation: none; } }
.dshpx-dock-bad { color: var(--dsw-alias-state-error-primary, #d33); }
.dshpx-dock-mini { width: 54px; height: 5px; border-radius: 3px; background: var(--dshpx-fill); overflow: hidden; }
.dshpx-dock-mini > i { display: block; height: 100%; background: currentColor; transition: width 200ms linear; }
.dshpx-dock-spin { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--dshpx-line); border-top-color: currentColor; animation: dshpx-spin 0.8s linear infinite; }
@keyframes dshpx-spin { to { transform: rotate(360deg); } }
.dshpx-dock-pop { width: 300px; max-width: calc(100vw - 36px); max-height: 50vh; overflow: auto; padding: 10px 12px; border-radius: 12px;
  border: 1px solid var(--dshpx-line); background: var(--dsw-alias-bg-base); box-shadow: 0 8px 30px rgba(0,0,0,.25); }
.dshpx-dock-proj { font-weight: 600; margin-bottom: 4px; color: var(--dsw-alias-label-primary); }
.dshpx-up-err .dshpx-up-pct { width: auto; max-width: 130px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-state-error-primary, #d33); }
.dshpx-bar { flex: none; width: 80px; height: 5px; border-radius: 3px; background: var(--dshpx-fill); overflow: hidden; }
.dshpx-bar > i { display: block; height: 100%; background: var(--dsw-alias-label-primary); transition: width 200ms linear; }
.dshpx-bar-all { width: auto; flex: 1; height: 8px; border-radius: 4px; }
.dshpx-bar-all > i { border-radius: 4px; background: linear-gradient(90deg, var(--dsw-alias-label-primary), var(--dsw-alias-label-caption)); }
.dshpx-up-big { flex: none; min-width: 36px; text-align: right; font-size: 13px; font-variant-numeric: tabular-nums; }
.dshpx-up-sub { font-size: 11.5px; color: var(--dsw-alias-label-caption); font-variant-numeric: tabular-nums; }
.dshpx-drop {
  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px;
  padding: 22px 16px; border: 1.5px dashed var(--dshpx-line); border-radius: 12px;
  font-size: 13px; color: var(--dsw-alias-label-caption); text-align: center; cursor: pointer;
  transition: border-color 120ms ease, background 120ms ease;
}
.dshpx-drop:hover { background: var(--dshpx-hover); }
.dshpx-card-drag { border-color: var(--dsw-alias-label-caption); background: var(--dshpx-fill); }
.dshpx-card-drag .dshpx-drop { border-color: var(--dsw-alias-label-caption); }

/* ---- buttons ---- */
.dshpx-btn {
  display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap;
  border-radius: 10px; padding: 8px 14px; font-size: 13px; font-weight: 550; line-height: 1.2;
  cursor: pointer; border: 1px solid transparent; font-family: inherit;
  transition: background 120ms ease, opacity 120ms ease, color 120ms ease;
}
.dshpx-btn:disabled { opacity: 0.4; cursor: default; }
.dshpx-btn-primary {
  background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-label-primary));
  color: var(--dsw-alias-label-primary-inverted, var(--dsw-alias-bg-base));
}
.dshpx-btn-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, var(--dsw-alias-label-primary)); }
.dshpx-btn-ghost { background: transparent; color: var(--dsw-alias-label-secondary); border-color: var(--dshpx-line); }
.dshpx-btn-ghost:hover:not(:disabled) { background: var(--dshpx-hover); color: var(--dsw-alias-label-primary); }
.dshpx-btn-danger { background: transparent; color: var(--dsw-alias-state-error-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent); }
.dshpx-btn-danger:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
.dshpx-btn-sm { padding: 6px 11px; font-size: 12.5px; border-radius: 8px; }
.dshpx-btns { display: flex; gap: 10px; align-items: center; justify-content: flex-end; flex-wrap: wrap; }

/* ---- create form ---- */
.dshpx-form { display: flex; flex-direction: column; gap: 10px; padding: 14px; border-radius: 12px; background: var(--dshpx-fill); }
.dshpx-label { display: flex; flex-direction: column; gap: 5px; font-size: 12px; color: var(--dsw-alias-label-secondary); font-weight: 550; }

/* ---- status texts ---- */
.dshpx-ok { color: var(--dsw-alias-state-success-primary); font-size: 12.5px; }
.dshpx-err { color: var(--dsw-alias-state-error-primary); font-size: 12.5px; }

/* ---- leading slot (matches dsh workspace rows) ---- */
.dshpx-lead { position: relative; flex: none; width: 16px; height: 20px; display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-caption)); }
.dshpx-lead-folder { display: inline-flex; }
.dshpx-lead-arrow {
  display: none; position: absolute; inset: -2px -4px; align-items: center; justify-content: center;
  border: none; background: transparent; color: inherit; padding: 0; border-radius: 4px; cursor: pointer;
}
.dshpx-lead-arrow svg { transition: transform 150ms ease-in-out; }
.dshpx-lead-arrow .dshpx-arrow-open { transform: rotate(90deg); }
.dshpx-lead-arrow:hover { color: var(--dsw-alias-label-primary); }
@media (hover: hover) {
  .dshpx-row:hover .dshpx-lead-arrow, .dshpx-side-row:hover .dshpx-lead-arrow { display: inline-flex; }
  .dshpx-row:hover .dshpx-lead-folder, .dshpx-side-row:hover .dshpx-lead-folder { visibility: hidden; }
}
@media (hover: none) { .dshpx-lead-arrow { display: inline-flex; } .dshpx-lead-folder { visibility: hidden; } }

/* ---- sidebar group (own seat above the workspace list): mirrors dsh workspace rows ---- */
.dshpx-seat { flex: none; max-height: 40vh; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: thin; }
:is([class$="_collapsed"], [class*="_collapsed "]) .dshpx-seat { display: none; }
.dshpx-side { display: flex; flex-direction: column; margin: 4px 0 8px; }
.dshpx-side-row {
  display: flex; align-items: center; gap: var(--dsh-sidebar-label-gap, 10px); width: 100%; box-sizing: border-box;
  height: 34px; padding: 0 8px; padding-inline-start: calc(var(--dsh-sidebar-row-padding, 12px) - var(--dsh-sidebar-paint-inset, 4px));
  border-inline: var(--dsh-sidebar-paint-inset, 4px) solid transparent; background-clip: padding-box;
  border-radius: var(--dsw-radius-md, 8px); background-color: transparent;
  color: var(--dsw-alias-label-primary); cursor: pointer; user-select: none; -webkit-user-select: none;
}
.dshpx-side-row:hover, .dshpx-side-row:focus-visible { background-color: var(--dsw-alias-interactive-bg-hover); outline: none; }
.dshpx-side-row-name { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-side-actions { display: inline-flex; flex: none; opacity: 0; }
.dshpx-side-row:hover .dshpx-side-actions, .dshpx-side-row:focus-within .dshpx-side-actions { opacity: 1; }
.dshpx-side-children { display: flex; flex-direction: column; }
.dshpx-side-child {
  display: block; width: 100%; box-sizing: border-box; height: 32px; line-height: 32px;
  padding: 0 8px; padding-inline-start: calc(var(--dsh-sidebar-row-padding, 12px) - var(--dsh-sidebar-paint-inset, 4px) + 16px + var(--dsh-sidebar-label-gap, 10px));
  border: none; border-inline: var(--dsh-sidebar-paint-inset, 4px) solid transparent; background-clip: padding-box;
  border-radius: var(--dsw-radius-md, 8px); background-color: transparent; color: var(--dsw-alias-label-primary);
  font: inherit; text-align: left; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.dshpx-side-child:hover { background-color: var(--dsw-alias-interactive-bg-hover); }
.dshpx-side .dshpx-empty { padding-inline-start: calc(var(--dsh-sidebar-row-padding, 12px) + 16px + var(--dsh-sidebar-label-gap, 10px)); }

.dshpx-side-child { display: flex; align-items: center; gap: 6px; }
.dshpx-dot { display: inline-flex; align-items: center; justify-content: center; width: 14px; flex: none; }
.dshpx-side-child-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-side-child .dshpx-side-actions { opacity: 0; }
.dshpx-side-child:hover .dshpx-side-actions, .dshpx-side-child:focus-within .dshpx-side-actions { opacity: 1; }
.dshpx-more { width: 24px; height: 24px; padding: 0; color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-caption)); }
.dshpx-edit { gap: 10px; }
.dshpx-edit-name { font-size: 20px; font-weight: 650; padding: 8px 12px; }


.dshpx-goal {
  margin-top: 6px; padding: 12px 16px; border-radius: 12px; text-align: left; font: inherit;
  background: var(--dshpx-fill); border: 1px solid transparent; display: flex; flex-direction: column; gap: 4px;
}
.dshpx-goal p { margin: 0; font-size: 14px; line-height: 1.55; color: var(--dsw-alias-label-primary); white-space: pre-wrap; }
.dshpx-goal-label { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.05em; color: var(--dsw-alias-label-caption); }
.dshpx-goal-empty { cursor: pointer; background: transparent; border: 1.5px dashed var(--dshpx-line); }
.dshpx-goal-empty p { color: var(--dsw-alias-label-caption); }
.dshpx-goal-empty:hover { background: var(--dshpx-hover); }
.dshpx-goal-input { min-height: 90px; font-family: inherit; font-size: 13.5px; }

/* ---- right-sidebar tab body + header button ---- */
.dshpx-tabpane {
  width: 100%; height: 100%; min-height: 0; overflow-y: auto; box-sizing: border-box;
  padding: 16px; display: flex; flex-direction: column; gap: 14px;
}
.dshpx-tabpane .dshpx-detail-inner { max-width: none; gap: 14px; }
.dshpx-tabpane .dshpx-grid { gap: 14px; }
.dshpx-tabpane .dshpx-h1 { font-size: 20px; }
.dshpx-tabpane .dshpx-card { padding: 14px 16px; }
/* New-chat hero: our picker chip replaces dsh's workspace chip and takes its seat.
   Styles copy dsh's chip (HeroShell .workspace). */
[class$="_heroWorkspaceRow"]:has(.dshpx-hero-chip) > button[aria-haspopup="menu"]:not(.dshpx-hero-chip) { display: none; }
:has(> [data-slot="conversation.hero.options"] .dshpx-hero-chip) { order: -1; margin-left: 0 !important; }
.dshpx-hero-chip {
  display: inline-flex; align-items: center; gap: 4px; max-width: min(100%, 360px); min-height: 28px; padding: 0 8px;
  border: none; border-radius: var(--dsw-radius-sm); background: transparent; cursor: pointer;
  color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 20px; font-weight: 500;
}
.dshpx-hero-chip[aria-expanded="true"], .dshpx-hero-chip:hover { background: var(--dsw-alias-interactive-bg-hover); }
.dshpx-hero-chip span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-hero-chip svg { flex: none; fill: currentColor; }
.dshpx-hero-chip .dshpx-hero-chevron { color: var(--dsw-alias-label-caption); }
.dshpx-danger-btn { --dsw-alias-button-primary-fill: var(--dsw-alias-state-error-primary); --dsw-alias-button-primary-hover: var(--dsw-alias-state-error-primary); }
.dshpx-header-btn {
  display: inline-flex; align-items: center; justify-content: center;
  background: transparent; border: none; border-radius: 6px; padding: 4px; cursor: pointer;
  color: var(--dsw-alias-label-caption); transition: background 120ms ease, color 120ms ease;
}
.dshpx-header-btn:hover { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-skeleton)); color: var(--dsw-alias-label-primary); }


/* ---- projects page (grid + project page) ---- */
.dshpx-page { height: 100%; overflow-y: auto; display: flex; flex-direction: column; }
.dshpx-page-inner { width: 100%; max-width: 1080px; margin: 0 auto; box-sizing: border-box; padding: 32px 40px 48px; display: flex; flex-direction: column; gap: 16px; }
.dshpx-page-title { margin: 0; font-size: 28px; font-weight: 600; letter-spacing: -0.01em; color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; }
.dshpx-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.dshpx-toolbar-end { display: flex; align-items: center; gap: 6px; }
.dshpx-toolbar-end .dshpx-search { padding: 5px 10px; }
.dshpx-tabs { display: flex; gap: 4px; }
.dshpx-tab { border: none; background: transparent; padding: 6px 12px; border-radius: 8px; cursor: pointer; font-size: 13.5px; color: var(--dsw-alias-label-secondary); }
.dshpx-tab:hover { background: var(--dshpx-hover); color: var(--dsw-alias-label-primary); }
.dshpx-tab[aria-selected="true"] { background: var(--dshpx-fill); color: var(--dsw-alias-label-primary); }
.dshpx-icon-btn[aria-pressed="true"] { color: var(--dsw-alias-label-primary); }
.dshpx-tiles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.dshpx-tile {
  display: flex; align-items: center; gap: 14px; padding: 14px 16px; border-radius: 12px; cursor: pointer;
  background: var(--dshpx-fill); border: 1px solid transparent; transition: border-color 120ms ease, background 120ms ease;
}
.dshpx-tile:hover, .dshpx-tile:focus-visible { border-color: var(--dshpx-line); background: var(--dshpx-hover); outline: none; }
.dshpx-tile-icon { flex: none; width: 36px; height: 36px; border-radius: 8px; display: inline-flex; align-items: center; justify-content: center; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-base); }
.dshpx-tile-text { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.dshpx-tile-name { font-size: 14.5px; color: var(--dsw-alias-label-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-badge { flex: none; font-size: 11px; padding: 2px 8px; border-radius: 999px; background: var(--dshpx-fill); color: var(--dsw-alias-label-secondary); }
.dshpx-tile-date { font-size: 12.5px; color: var(--dsw-alias-label-caption); }
.dshpx-tile-pin { flex: none; color: var(--dsw-alias-label-primary); }
.dshpx-tile-more { flex: none; display: none; }
.dshpx-tile:hover .dshpx-tile-more, .dshpx-tile:focus-within .dshpx-tile-more { display: inline-flex; }
.dshpx-crumbs { flex: none; display: flex; align-items: center; gap: 4px; padding: 10px 16px; border-bottom: 1px solid var(--dshpx-line); }
.dshpx-crumb { display: inline-flex; align-items: center; gap: 4px; border: none; background: transparent; padding: 4px 8px; border-radius: 6px; cursor: pointer; font-size: 14px; color: var(--dsw-alias-label-secondary); max-width: 50vw; }
.dshpx-crumb:hover { background: var(--dshpx-hover); color: var(--dsw-alias-label-primary); }
.dshpx-crumb-cur { color: var(--dsw-alias-label-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-crumb-sep { color: var(--dsw-alias-label-caption); }
.dshpx-crumbs-end { margin-left: auto; display: flex; gap: 4px; }
.dshpx-proj { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 48px; align-items: start; }
.dshpx-proj-main { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.dshpx-composer { margin-top: 8px; border: 1px solid var(--dshpx-line); border-radius: 16px; background: var(--dshpx-fill); padding: 12px 14px 8px; display: flex; flex-direction: column; gap: 4px; }
.dshpx-composer:focus-within { border-color: color-mix(in srgb, var(--dsw-alias-label-primary) 25%, transparent); }
.dshpx-composer textarea { border: none; outline: none; resize: none; background: transparent; font: inherit; font-size: 14.5px; line-height: 1.5; color: var(--dsw-alias-label-primary); min-height: 44px; }
.dshpx-composer textarea::placeholder { color: var(--dsw-alias-label-caption); }
.dshpx-composer-foot { display: flex; align-items: center; justify-content: flex-end; gap: 10px; }
.dshpx-send { width: 32px; height: 32px; border-radius: 999px; border: none; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;
  background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-label-primary)); color: var(--dsw-alias-label-primary-inverted, var(--dsw-alias-bg-base)); }
.dshpx-send:disabled { opacity: 0.35; cursor: default; }
.dshpx-recent-h { margin: 24px 0 0; font-size: 13px; font-weight: 500; color: var(--dsw-alias-label-caption); }
.dshpx-recent { display: flex; flex-direction: column; }
.dshpx-recent-row { display: flex; align-items: center; gap: 12px; height: 48px; box-sizing: border-box; padding: 0 10px; border-radius: 10px; cursor: pointer; font-size: 14px; position: relative; }
.dshpx-recent-row + .dshpx-recent-row::before { content: ''; position: absolute; top: 0; left: 10px; right: 10px; border-top: 1px solid var(--dshpx-line); }
.dshpx-recent-row:hover, .dshpx-recent-row:focus-visible { background: var(--dshpx-hover); outline: none; }
.dshpx-recent-row:hover::before, .dshpx-recent-row:hover + .dshpx-recent-row::before { border-color: transparent; }
.dshpx-recent-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--dsw-alias-label-primary); }
.dshpx-recent-date { flex: none; font-size: 13px; color: var(--dsw-alias-label-caption); }
.dshpx-recent-more { flex: none; display: none; }
.dshpx-recent-row:hover .dshpx-recent-more, .dshpx-recent-row:focus-within .dshpx-recent-more { display: inline-flex; }
.dshpx-recent-row:hover .dshpx-recent-date, .dshpx-recent-row:focus-within .dshpx-recent-date { display: none; }
.dshpx-proj-side { display: flex; flex-direction: column; padding-top: 64px; }
.dshpx-side-item { display: flex; align-items: center; gap: 12px; height: 48px; box-sizing: border-box; padding: 0 10px; border: none; border-radius: 10px; background: transparent; cursor: pointer; text-align: left; font-size: 14px; color: var(--dsw-alias-label-primary); }
.dshpx-side-item:hover { background: var(--dshpx-hover); }
.dshpx-side-item-icon { flex: none; display: inline-flex; color: var(--dsw-alias-label-secondary); }
.dshpx-side-item-label { flex: none; }
.dshpx-side-item-meta { flex: 1; font-size: 12px; color: var(--dsw-alias-label-caption); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dshpx-side-item-action { margin-left: auto; flex: none; font-size: 13.5px; color: var(--dsw-alias-label-secondary); }
.dshpx-side-goal { margin: 14px 4px 0; font-size: 13px; line-height: 1.5; color: var(--dsw-alias-label-secondary); white-space: pre-wrap; }
.dshpx-proj-side .dshpx-path { margin: 10px 4px 0; }
/* Safe triangle: dsh closes a submenu as soon as the pointer leaves its row,
   and the submenu grows upward, so a diagonal move crossed the rows above.
   This invisible triangle sits above the row, from the pointer's spot on the
   row's top edge up to the submenu's full height (sizes + pointer x set by the submenu-fit effect). */
[class*="_itemWrap"]:has(> [class*="_submenu"])::after {
  content: ''; position: absolute; left: var(--dshpx-tri-x, 50%); right: -12px; bottom: 100%;
  height: calc(var(--dshpx-tri-h, 0px) - var(--dshpx-row-h, 0px));
  clip-path: polygon(0 100%, 100% 0, 100% 100%);
}
/* Row-level bridge across the gap (dsh's own bridge is clipped by our scroll cap).
   Neither piece covers the row, so its hover highlight still works. */
[class*="_itemWrap"]:has(> [class*="_submenu"])::before {
  content: ''; position: absolute; top: 0; bottom: 0; left: 100%; width: 12px;
}
.dshpx-back { margin-right: 4px; }
.dshpx-modal { width: min(640px, 92vw); max-width: none; }
.dshpx-modal .dshpx-card { border: none; padding: 0; }
.dshpx-modal .dshpx-card > .dshpx-card-head > .dshpx-h2, .dshpx-modal .dshpx-row-head > .dshpx-h2 { display: none; }

/* ---- mobile: single pane (JS decides which pane; CSS keeps it full-bleed) ---- */
@media (max-width: 820px) {
  .dshpx-tiles { grid-template-columns: minmax(0, 1fr); }
  .dshpx-proj { grid-template-columns: minmax(0, 1fr); gap: 24px; }
  .dshpx-proj-side { padding-top: 0; }
  .dshpx-page-inner { padding: 20px 16px 32px; }
  .dshpx-detail { padding: 16px; }
  .dshpx-h1 { font-size: 22px; }
}
`;
function ensureStyles() {
  if (typeof document === "undefined") return;
  if (!document.getElementById(STYLE_ID2)) {
    const el2 = document.createElement("style");
    el2.id = STYLE_ID2;
    el2.textContent = CSS2;
    document.head.appendChild(el2);
  }
}

// src/client/plugin/applyPlugin.tsx
function apply(ctx) {
  try {
    applyInner(ctx);
  } catch (e) {
    console.error("deep-projects: apply failed", e);
    throw e;
  }
}
function applyInner(ctx) {
  setAppContext(ctx);
  ensureStyles();
  const t = ctx.locale.bind("projects");
  ctx.effect(() => ctx.locale.register("projects", { en, zh }), "deep-projects: locales");
  ctx.effect(() => registerUpdateNotice(ctx, "deep-projects"), "deep-projects: update notice");
  registerProjectMenu(ctx, t);
  registerHeroPicker(ctx);
  registerMoveChatMenu(ctx, t);
  registerSubmenuFit(ctx);
  syncMoveTargets(ctx);
  syncChatAssignments(ctx);
  registerSidebar(ctx, t);
  registerProjectSurfaces(ctx, t);
  keepViewAcrossReloads(ctx);
}

// src/client/index.tsx
var inject = ["slots", "locale", "layout", "sessions", "sidebarRight", "sidebarRightTabs", "contextMenus", "remote", "remote:pluginManager"];

return module.exports;
}});
