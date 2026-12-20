// Builds instagram-following.user.js (the Safari version) from filter.js.
// Run: node scripts/build-userscript.js
// Bump VERSION on every change: Userscripts only installs an update when
// the version at the update URL is higher than the one on the phone.
const fs = require('fs');
const path = require('path');
const { feedFilter } = require('../filter.js');

const VERSION = '1.5';
const RAW = 'https://raw.githubusercontent.com/elahe1999/following-feed/main/instagram-following.user.js';

const header = `// ==UserScript==
// @name         Instagram Following Only
// @description  Chronological Following feed only. Hides Reels, Explore, suggested and sponsored posts.
// @version      ${VERSION}
// @match        *://www.instagram.com/*
// @match        *://instagram.com/*
// @run-at       document-start
// @inject-into  content
// @updateURL    ${RAW}
// @downloadURL  ${RAW}
// ==/UserScript==
// Generated from filter.js by scripts/build-userscript.js. Don't edit by hand.
`;

const out = path.join(__dirname, '..', 'instagram-following.user.js');
fs.writeFileSync(out, header + '(' + feedFilter.toString() + ')({ badge: true });\n');
console.log('Wrote', out, 'version', VERSION);
