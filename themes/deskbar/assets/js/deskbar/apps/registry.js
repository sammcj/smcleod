// Window apps. Extension point: an app is a module in this folder that calls defineApp() and is imported once
// from apps/index.js; nothing else needs editing. A page opens in an app when its <main> carries that kind,
// which a page sets with `window: <kind>` in front matter (see _partials/deskbar/window.html).
//
// defineApp({
//   kind: 'photos',                            // the data-window value this app handles
//   key: page => 'photos',                     // optional; one window per key, default one per app
//   geometry: (desk, tabH, page) => ({ w, h, x, y }), // optional default size and position of a new window;
//                                              // a page's windowWidth/windowHeight front matter overrides it
//   size: 'large',                             // optional, instead of geometry: an application's default size
//   tile: true,                                // optional; its new windows tile beside the others of the app
//   stack: true,                               // optional; a new view is a tab in the app's window, not a window
//   create: (key, page) => view,               // optional; default view is <div class="view app app-<kind>">
//   mount: (view, page, { hash, from, fresh }) => {}, // show page in view.el; fresh: the view is new
// })
//
// view.page, view.url and view.title follow the latest page before mount runs. To show the page's own
// content call mountContent(root, page, view) from ../content.js after inserting page.content(), so its
// scripts and onMounted hooks run. view.teardown(), if set, runs when the view closes.
//
// D12 anchors work the same in every window: a deep link's #hash, and an in-page link to a heading, scroll the
// view showing that page to the element with that id. A view can set scrollTo(id) to do this its own way.
import { h } from '../lib/dom.js';
import { safeDecode } from '../lib/format.js';
import { createWindow, addView, findView, focusView, renderTabs, deskRect, tabH, allViews, activeView, iconsRight, clearOfIcons, retile, postsHome, isPhone, snapTo } from '../wm/windows.js';
import { S } from '../wm/state.js';
import { snapRect, GAP } from '../wm/snap.js';
import * as router from '../router.js';

export function scrollToAnchor(v, id) {
  if (!id) return;
  if (v.scrollTo) return v.scrollTo(id);
  v.el.querySelector('#' + CSS.escape(id))?.scrollIntoView({ block: 'start' });
}

// A same-page link (the address only gained a #hash): the view showing that page scrolls, the focused one first.
// Tracker names its place by route() alone, so a link to the address it shows raises it too (the Posts icon, D36).
router.register('hash', r => {
  const key = router.pageKey(r), shows = v => v?.url === key || v?.route?.() === key;
  const v = [S.focused && activeView(S.focused)].find(shows) || allViews().find(shows);
  if (!v) return;
  focusView(v);
  scrollToAnchor(v, safeDecode(r.hash.slice(1)));
});

// size: 'large', for applications: about 80% of the desk, starting right of the desktop icon column so the icons
// stay in reach, and centred in the room left. Phones show every window full screen whatever its size (D17).
function large(d, th) {
  const edge = iconsRight(), left = edge ? edge + 12 : 10;
  const room = d.w - left - 10, w = Math.min(room, Math.round(d.w * 0.8)), h = Math.round((d.h - th) * 0.9);
  return { w, h, x: left + (room - w) / 2, y: th + (d.h - th - h) / 2 };
}

// Front matter windowWidth and windowHeight replace the app's default size for that page, re-centred on the desk.
// windowBesidePosts caps the height at the Posts window's and opens it just right of that window's home spot, top
// edges level, when the width fits there. A window that would cover the desktop icons starts just right of them
// instead, when it fits there. windowTile (a percentage) tiles it to the left instead: full height, from just right of
// the icons to that share of the desk's width, like a left snap that leaves the icons in reach.
function geometry(app, page) {
  const d = deskRect(), th = tabH(), g = (app.size === 'large' ? large : app.geometry)?.(d, th, page) || {};
  if (page.tile) {
    const s = snapRect('l', page.tile / 100, d, th), edge = iconsRight(), x = Math.max(s.x, edge ? edge + GAP : 0);
    return { ...s, x, w: Math.max(Math.min(d.w - x - GAP, 320), s.x + s.w - x) };
  }
  if (page.width || page.height) {
    const p = page.besidePosts && postsHome(), x = p && p.x + p.w + 12;
    g.w = Math.min(d.w - 20, page.width || g.w || 680);
    g.h = Math.min(d.h - th - 16, page.height || g.h || 460, p ? p.h : Infinity);
    Object.assign(g, p && x + g.w <= d.w - 10 ? { x, y: p.y } : { x: Math.max(10, (d.w - g.w) / 2), y: Math.max(th + 10, (d.h - g.h) / 2) });
  }
  if (g.w && g.x != null) g.x = clearOfIcons(g.x, g.w, d);
  return g;
}

function open(app, page, opts) {
  const key = app.key ? app.key(page) : app.kind;
  let v = findView(key);
  const fresh = !v;
  if (fresh) {
    // home is the address a dock item links to, which lights its running dot (panel.js); deep links add a query
    v = app.create ? app.create(key, page) : { el: h('div', { class: `view app app-${app.kind}` }), home: page.url.split('?')[0] };
    Object.assign(v, { key, icon: v.icon || page.icon || 'doc' });
    v.route ||= () => v.url;
    if (app.stack) v.stack = app.kind;
  }
  Object.assign(v, { page, url: page.url, title: page.title });
  // a stacking app's new view joins the frontmost window holding one of its views, as a tab. Phones show one window
  // at a time (D17), so there it gets a window of its own, as it does at start-up: a shared layout (main.js
  // restoreLayout) names each window it reopens, and folding them into one would lose all but the last one's place.
  const kin = fresh && app.stack && !S.booting && !isPhone() && S.wins.filter(w => w.views.some(x => x.stack === app.kind)).sort((a, b) => b.z - a.z)[0];
  if (kin) {
    addView(kin, v);
    focusView(v);
    kin.tabsEl.querySelector('.tab.on .tt')?.focus({ preventScroll: true });
  } else if (fresh) {
    createWindow(v, geometry(app, page));
    // windowMaximised: Restore goes back to the size above. Phones show every window full screen anyway (D17)
    if (page.maximised && !isPhone()) snapTo(v.win, 'max');
    // side by side rather than piled up, and clear of an open Posts window (wm/windows.js retile)
    if (app.tile) {
      v.tile = app.kind;
      retile({ animate: false });
    }
  } else focusView(v);
  app.mount(v, page, { ...opts, fresh });
  renderTabs(v.win);
  scrollToAnchor(v, opts.hash);
}

export function defineApp(app) {
  router.register(app.kind, (page, opts) => open(app, page, opts));
}
