# WebTerm handoff
**What:** single-page VS Code-style IDE (index.html) + v86 Alpine Linux (i686) VM (8 GB RAM). No hosting, no SharedArrayBuffer.
**Files:** libv86.js, v86.wasm, seabios.bin, vgabios.bin, bzimage, initrd.img (stock external-sandbox-v86 Alpine image + appended `init-shell` cpio that mounts 9p at /mnt, HOME=/mnt, starts bash via `setsid` - NOT cttyhack, which crashes v86).
**UI:** activity bar, Explorer (lists /mnt via emu.fs9p.read_dir, polls 1.5s), Monaco tabs (CDN, textarea fallback), bottom panel w/ xterm.js on serial0, status bar. Ctrl+S/B/J/` shortcuts.
**FS API (verified):** emu.create_file(path,u8) overwrites; emu.read_file; fs9p.read_dir/SearchPath/IsDirectory/CreateDirectory(name,parentId)/Unlink(parentId,name). RecursiveDelete does not work - delete is a manual recursive Unlink.
**Loading:** fetch() of sibling files, falling back to a "Select VM files" picker (Chrome blocks file:// fetch).
**Added:** up to 4 terminals (serial0-3), rename, search-in-files, autosave of /mnt to IndexedDB (50 MB cap).
**Network:** virtio_net + Wisp relay (default wisps://wisp.mercurywork.shop/, TCP only), falls back to v86 "fetch" (HTTP, CORS only). Override with localStorage.relay. Kernel lacks AF_PACKET, so no DHCP / wsproxy relays. ping is stubbed.
**Codespaces page:** index.html first shows "Your codespaces" (create/edit/open/delete). Each has its own IndexedDB (webterm = the original one, webterm-<id> for new), ports keys (ports:<id>, portMeta:<id>), memory and relay. List is in localStorage.codespaces. Status-bar "Codespaces: <name>" autosaves and reloads back to the page.
**Not done / ideas:** extensions, gcc.
**Usage rules:** user is on free tier - small edits, few tool calls; deliver zip + the html separately.
**Ports (like Codespaces forwarding):** sidebar "Ports" view (activity bar, old Run slot). vm-sw.js (service worker) maps <app folder>/__vm/<port>/... to the page, which opens a real TCP connection into the VM via network_adapter.connect(port) and speaks HTTP/1.1. Needs the app served over http(s) (GitHub Pages / localhost), not file://. libv86.js is patched: one line adds $b.prototype.connect (Wisp adapter) next to the fetch one. Limits: no WebSockets, no Set-Cookie, HTTP only. Tested headless (VM + nc server): pages, absolute/relative assets, links, 404, refused.
