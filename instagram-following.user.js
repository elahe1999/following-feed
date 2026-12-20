// ==UserScript==
// @name         Instagram Following Only
// @description  Chronological Following feed only. Hides Reels, Explore, suggested and sponsored posts.
// @version      1.5
// @match        *://www.instagram.com/*
// @match        *://instagram.com/*
// @run-at       document-start
// @inject-into  content
// @updateURL    https://raw.githubusercontent.com/elahe1999/following-feed/main/instagram-following.user.js
// @downloadURL  https://raw.githubusercontent.com/elahe1999/following-feed/main/instagram-following.user.js
// ==/UserScript==
// Generated from filter.js by scripts/build-userscript.js. Don't edit by hand.
(function feedFilter(options) {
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

  var SEARCH_URL = '/explore/search/';

  // Pages that are pure algorithm. Single posts (/p/...), single reels
  // from people you follow (/reel/...), search, hashtags and places stay
  // allowed. Only the Explore grid and the Reels tab are blocked.
  function isBlockedPath(path) {
    return (
      /^\/reels\/?$/.test(path) ||
      /^\/reels\/(?!audio)/.test(path) ||
      /^\/explore\/?$/.test(path) ||
      /^\/explore\/(?!search|tags|locations)/.test(path)
    );
  }

  // "Stories mode": Instagram's normal Home page, which has the stories
  // row, with suggested posts and ads still hidden. Lasts until you tap
  // "Following" again or close the tab.
  function storiesMode() {
    try { return sessionStorage.getItem('ff-mode') === 'stories'; } catch (e) { return false; }
  }
  function setStoriesMode(on) {
    try {
      if (on) sessionStorage.setItem('ff-mode', 'stories');
      else sessionStorage.removeItem('ff-mode');
    } catch (e) {}
  }

  function needsFollowingRedirect() {
    var p = window.location.pathname;
    var q = window.location.search;
    if (p === '/' && q.indexOf('variant=following') === -1 && !storiesMode()) return true;
    return isBlockedPath(p);
  }

  function goToFollowing() {
    setStoriesMode(false);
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
    'a[href^="/explore/"]:not([href^="/explore/search"]):not([href^="/explore/tags"]):not([href^="/explore/locations"]):not(.ff-search)',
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

  // The Search button points at the Explore grid: send it to search instead.
  function fixSearchLinks() {
    var links = document.querySelectorAll('a[href="/explore/"]:not(.ff-search)');
    for (var i = 0; i < links.length; i++) {
      links[i].setAttribute('href', SEARCH_URL);
      links[i].classList.add('ff-search');
    }
  }

  function hideUnwanted() {
    fixSearchLinks();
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
      // Never hide anything that holds the stories row.
      if (box && box.querySelector('a[href^="/stories/"], [role="menu"] canvas, canvas')) continue;
      // Never hide a block that holds real posts (it would blank the feed).
      if (box && !box.closest('article') && box.querySelector('article')) continue;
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
      if (href === '/explore/') {
        e.preventDefault();
        e.stopPropagation();
        window.location.assign(SEARCH_URL);
        return;
      }
      if (href === '/' && storiesMode()) return;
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

  // ---- 4. Stories row on the Following feed ----
  // Instagram's Following page has no stories row, so we load the same
  // stories list Instagram's home page uses (only accounts you follow)
  // and draw our own row of profile pictures at the top.
  var trayData = null;      // list of {username, pic, seen}
  var trayLoading = false;

  function onFollowingPage() {
    return location.pathname === '/' && location.search.indexOf('variant=following') !== -1;
  }

  function loadTray() {
    if (trayData || trayLoading || !window.fetch) return;
    trayLoading = true;
    fetch('/api/v1/feed/reels_tray/', {
      credentials: 'include',
      headers: { 'X-IG-App-ID': '936619743392459', 'X-Requested-With': 'XMLHttpRequest' },
    })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (json) {
        var list = (json && json.tray) || [];
        trayData = [];
        for (var i = 0; i < list.length; i++) {
          var it = list[i];
          var u = it && it.user;
          if (!u || !u.username) continue;
          trayData.push({
            username: u.username,
            pic: u.profile_pic_url || '',
            seen: !!(it.seen && it.latest_reel_media && it.seen >= it.latest_reel_media),
          });
        }
        // Unwatched stories first, like Instagram.
        trayData.sort(function (a, b) { return a.seen - b.seen; });
        drawTray();
      })
      .catch(function () { trayData = []; });
  }

  function drawTray() {
    if (!onFollowingPage() || !trayData || !trayData.length) return;
    if (document.getElementById('ff-tray')) return;
    // Only add the row while you're at the top. Adding it while you
    // scroll would push everything down and make the page jump.
    if (window.scrollY > 100) return;
    var main = document.querySelector('main');
    var firstPost = main && main.querySelector('article');
    if (!main || !firstPost) return;  // wait until the feed is on screen
    // Instagram adds and removes posts as you scroll, so never attach the
    // row to a post. Put it above the whole feed block instead: the
    // ancestor of the posts that sits directly inside <main>.
    var feedBlock = firstPost;
    while (feedBlock.parentNode && feedBlock.parentNode !== main) feedBlock = feedBlock.parentNode;
    if (feedBlock.parentNode !== main) return;

    var row = document.createElement('div');
    row.id = 'ff-tray';
    row.setAttribute('style', 'display:flex;gap:14px;overflow-x:auto;padding:10px 12px;' +
      'border-bottom:1px solid #dbdbdb;background:#fff;-webkit-overflow-scrolling:touch;' +
      'scrollbar-width:none;width:100%;box-sizing:border-box;');
    trayData.forEach(function (st) {
      var a = document.createElement('a');
      a.href = '/stories/' + encodeURIComponent(st.username) + '/';
      a.setAttribute('style', 'flex:0 0 auto;width:66px;text-align:center;text-decoration:none;color:#262626;');
      var ring = document.createElement('div');
      ring.setAttribute('style', 'width:62px;height:62px;margin:0 auto;border-radius:50%;padding:2px;box-sizing:border-box;' +
        (st.seen ? 'background:#dbdbdb;' : 'background:linear-gradient(45deg,#f9ce34,#ee2a7b,#6228d7);'));
      var img = document.createElement('img');
      img.src = st.pic;
      img.alt = '';
      img.setAttribute('style', 'width:100%;height:100%;border-radius:50%;border:2px solid #fff;box-sizing:border-box;object-fit:cover;display:block;');
      ring.appendChild(img);
      var name = document.createElement('div');
      name.textContent = st.username;
      name.setAttribute('style', 'font:12px -apple-system,sans-serif;margin-top:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;');
      a.appendChild(ring);
      a.appendChild(name);
      row.appendChild(a);
    });
    main.insertBefore(row, feedBlock);
  }

  function updateTray() {
    if (!onFollowingPage()) return;
    if (!trayData) loadTray();
    else drawTray();  // re-adds the row if Instagram redraws the page
  }

  // Two small buttons (Safari version): "Following" feed and "Stories".
  // They also show that the filter is running.
  function addBadge() {
    if (!opts.badge || document.getElementById('ff-badge')) return;
    var bar = document.createElement('div');
    bar.id = 'ff-badge';
    bar.setAttribute('style', 'position:fixed;bottom:70px;right:10px;z-index:2147483647;' +
      'display:flex;gap:6px;font:600 12px -apple-system,sans-serif;');
    function pill(label, active, onTap) {
      var b = document.createElement('button');
      b.textContent = label;
      b.setAttribute('style', 'border:0;padding:6px 10px;border-radius:14px;' +
        'font:inherit;opacity:.9;' + (active ? 'background:#262626;color:#fff;' : 'background:#efefef;color:#262626;'));
      b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); onTap(); });
      return b;
    }
    var stories = storiesMode() && location.pathname === '/';
    bar.appendChild(pill('Following \u2713', !stories, goToFollowing));
    bar.appendChild(pill('Stories', stories, function () {
      setStoriesMode(true);
      window.location.assign('/');
    }));
    document.body.appendChild(bar);
  }

  function start() {
    addStyle();
    addBadge();
    hideUnwanted();
    updateTray();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return;
      pending = true;
      setTimeout(function () { pending = false; hideUnwanted(); updateTray(); }, 150);
    }).observe(document.body, { childList: true, subtree: true });
  }

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})({ badge: true });
