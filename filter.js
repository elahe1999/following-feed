// Runs INSIDE the Instagram mobile website (injected by the WebView).
// Goal: Following-only, chronological feed. No Reels tab, no Explore, no
// suggested or sponsored posts.
//
// Instagram's CSS class names are scrambled and change often, so this
// relies only on stable things: link URLs (href) and visible text.

function feedFilter(options) {
  var opts = options || {};
  var FOLLOWING_URL = '/?variant=following';

  // Text Instagram puts on posts that you did not ask for.
  var UNWANTED_LABELS = [
    'Suggested for you',
    'Suggested posts',
    'Suggested reels',
    'Suggested threads',
    'Sponsored',
    'Paid partnership',
  ];

  // Pages that are pure algorithm. Single posts (/p/...) and single
  // reels from people you follow (/reel/...) stay allowed.
  function isBlockedPath(path) {
    return (
      /^\/reels\/?$/.test(path) ||
      /^\/reels\/(?!audio)/.test(path) ||
      /^\/explore(\/|$)/.test(path)
    );
  }

  function needsFollowingRedirect() {
    var p = window.location.pathname;
    var q = window.location.search;
    if (p === '/' && q.indexOf('variant=following') === -1) return true;
    return isBlockedPath(p);
  }

  function goToFollowing() {
    window.location.replace(FOLLOWING_URL);
  }

  function notify(type, data) {
    if (window.ReactNativeWebView) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: type, data: data }));
    }
  }

  // ---- 1. CSS: hide the Reels and Explore buttons everywhere ----
  var css = [
    'a[href="/reels/"]',
    'a[href^="/reels/"]:not([href^="/reels/audio"])',
    'a[href="/explore/"]',
    'a[href^="/explore/"]',
    '.ff-hidden',
  ].join(',') + '{display:none !important;}';

  function addStyle() {
    var root = document.head || document.documentElement;
    if (!root || document.getElementById('ff-style')) return;
    var s = document.createElement('style');
    s.id = 'ff-style';
    s.textContent = css;
    root.appendChild(s);
  }

  // ---- 2. Hide suggested / sponsored posts and carousels ----
  function hasUnwantedLabel(el) {
    // Only the short text nodes, not the whole post caption, so a caption
    // that happens to say "sponsored" doesn't hide a friend's post.
    var nodes = el.querySelectorAll('span, a, div, h2, h3');
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (n.children.length > 0) continue;
      var t = (n.textContent || '').trim();
      if (t.length > 40) continue;
      for (var j = 0; j < UNWANTED_LABELS.length; j++) {
        if (t === UNWANTED_LABELS[j]) return true;
      }
    }
    return false;
  }

  function hideUnwanted() {
    var removed = 0;
    // Posts in the feed are <article> elements.
    var posts = document.querySelectorAll('article:not(.ff-checked)');
    for (var i = 0; i < posts.length; i++) {
      var post = posts[i];
      if (hasUnwantedLabel(post)) {
        post.classList.add('ff-hidden');
        removed++;
      }
      // Re-check later: Instagram sometimes fills in the label after load.
      if (post.querySelector('header')) post.classList.add('ff-checked');
    }
    // "Suggested for you" blocks that aren't articles (account carousels).
    var heads = document.querySelectorAll('main span, main h2, main div');
    for (var k = 0; k < heads.length; k++) {
      var h = heads[k];
      if (h.children.length > 0) continue;
      if ((h.textContent || '').trim() !== 'Suggested for you') continue;
      var box = h.closest('article') || h.parentElement && h.parentElement.parentElement && h.parentElement.parentElement.parentElement;
      if (box && box.tagName !== 'MAIN' && !box.classList.contains('ff-hidden')) {
        box.classList.add('ff-hidden');
        removed++;
      }
    }
    if (removed) notify('hidden', removed);
  }

  // ---- 3. Keep navigation on the Following feed ----
  function watchNavigation() {
    ['pushState', 'replaceState'].forEach(function (fn) {
      var orig = history[fn];
      history[fn] = function () {
        var r = orig.apply(this, arguments);
        if (needsFollowingRedirect()) goToFollowing();
        return r;
      };
    });
    window.addEventListener('popstate', function () {
      if (needsFollowingRedirect()) goToFollowing();
    });
    // Safari extensions run in a separate "world" where patching history
    // doesn't see Instagram's own navigation, so also watch the URL.
    var lastUrl = location.href;
    setInterval(function () {
      if (location.href === lastUrl) return;
      lastUrl = location.href;
      if (needsFollowingRedirect()) goToFollowing();
    }, 300);
    // The Home button / logo point at "/" (the algorithm feed): reroute.
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a) return;
      var href = a.getAttribute('href');
      if (href === '/' || isBlockedPath(href.split('?')[0])) {
        e.preventDefault();
        e.stopPropagation();
        goToFollowing();
      }
    }, true);
  }

  // ---- Start ----
  if (window.__ffInstalled) return;
  window.__ffInstalled = true;

  if (!opts.noRedirect && needsFollowingRedirect()) {
    goToFollowing();
    return;
  }

  addStyle();
  watchNavigation();

  // Small label so you can see the filter is running (Safari version).
  function addBadge() {
    if (!opts.badge || document.getElementById('ff-badge')) return;
    var b = document.createElement('div');
    b.id = 'ff-badge';
    b.textContent = 'Following only \u2713';
    b.setAttribute('style', 'position:fixed;bottom:70px;right:10px;z-index:2147483647;' +
      'background:#262626;color:#fff;font:600 12px -apple-system,sans-serif;' +
      'padding:5px 9px;border-radius:12px;opacity:.85;pointer-events:none;');
    document.body.appendChild(b);
  }

  function start() {
    addStyle();
    addBadge();
    hideUnwanted();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; hideUnwanted(); }, 150);
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
}

// String the WebView injects. The trailing `true;` is required by
// react-native-webview on iOS.
const FILTER_SCRIPT = '(' + feedFilter.toString() + ')();\ntrue;';

module.exports = { feedFilter, FILTER_SCRIPT };
