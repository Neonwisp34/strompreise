/* NTFS-like in-memory file system: case-insensitive paths, attributes, owners, inherited ACLs, zone identifiers. */
(function (G) {
  'use strict';
  const B = G.BREACH, U = B.U;
  const RIGHTS = { R: 1, W: 2, X: 4, D: 8, F: 15, M: 15, RX: 5 };
  const DEF_ACL = [{ who: 'NT AUTHORITY\\SYSTEM', r: 'F' }, { who: 'BUILTIN\\Administrators', r: 'F' }, { who: 'BUILTIN\\Users', r: 'RX' }];

  class Node {
    constructor(name, dir, t) { this.name = name; this.dir = dir; this.parent = null; this.kids = dir ? new Map() : null; this.size = 0; this.ctime = t; this.mtime = t; this.attrs = dir ? 'D' : 'A'; this.owner = 'BUILTIN\\Administrators'; this.acl = null; this.content = null; this.signer = null; this.sha = null; this.motw = null; this.enc = false; this._mal = null; }
    get hidden() { return this.attrs.includes('H'); }
    get path() { return this.parent ? (this.parent.parent ? this.parent.path + '\\' + this.name : this.parent.name + '\\' + this.name) : this.name + '\\'; }
    get ext() { const i = this.name.lastIndexOf('.'); return this.dir || i < 1 ? '' : this.name.slice(i + 1).toLowerCase(); }
  }

  class VFS {
    /** @param now ()=>Date */
    constructor(now) { this.now = now; this.root = new Node('C:', true, now()); this.root.acl = DEF_ACL; this.free = 312 * 1073741824; this.total = 476 * 1073741824; this.onchange = null; }
    static norm(p) { p = String(p).replace(/\//g, '\\').replace(/\\+/g, '\\').replace(/^\\\\\?\\/, ''); if (/^[a-z]:$/i.test(p)) p += '\\'; if (p.length > 3) p = p.replace(/\\$/, ''); return p; }
    static resolve(cwd, p) {
      p = String(p || '').trim().replace(/^["']|["']$/g, '').replace(/\//g, '\\');
      if (!p) return cwd;
      if (/^[a-z]:/i.test(p)) { if (p.length === 2) p += '\\'; } else if (p[0] === '\\') p = cwd.slice(0, 2) + p; else p = cwd.replace(/\\$/, '') + '\\' + p;
      const out = []; for (const s of p.slice(3).split('\\')) { if (!s || s === '.') continue; if (s === '..') out.pop(); else out.push(s); }
      return p.slice(0, 2).toUpperCase() + '\\' + out.join('\\');
    }
    static dirname(p) { const i = p.lastIndexOf('\\'); return i <= 2 ? p.slice(0, 3) : p.slice(0, i); }
    static basename(p) { return p.slice(p.lastIndexOf('\\') + 1); }
    get(p) { p = VFS.norm(p); if (!/^c:/i.test(p)) return null; let n = this.root; for (const s of p.slice(3).split('\\')) { if (!s) continue; if (!n.dir) return null; n = n.kids.get(s.toLowerCase()); if (!n) return null; } return n; }
    exists(p) { return !!this.get(p); }
    /** Create directories as needed. */
    mkdir(p, o) { p = VFS.norm(p); let n = this.root; for (const s of p.slice(3).split('\\')) { if (!s) continue; let k = n.kids.get(s.toLowerCase()); if (!k) { k = new Node(s, true, (o && o.t) || this.now()); k.parent = n; n.kids.set(s.toLowerCase(), k); } n = k; } if (o) this._opts(n, o); return n; }
    _opts(n, o) { for (const k of ['size', 'owner', 'acl', 'signer', 'content', 'attrs', 'sha', 'motw', '_mal', 'desc', 'company', 'ver']) if (o[k] !== undefined) n[k] = o[k]; if (o.t) { n.ctime = o.t; n.mtime = o.t; } if (o.mtime) n.mtime = o.mtime; if (o.content != null && o.size === undefined) n.size = o.content.length; }
    /** Create or overwrite a file. o: {content,size,owner,signer,attrs,sha,motw,t,mtime} */
    write(p, o = {}) {
      p = VFS.norm(p); const d = this.mkdir(VFS.dirname(p)); const name = VFS.basename(p); let n = d.kids.get(name.toLowerCase());
      if (!n) { n = new Node(name, false, this.now()); n.parent = d; d.kids.set(name.toLowerCase(), n); } else n.mtime = this.now();
      this._opts(n, o); if (!n.sha) n.sha = U.fakeHash(p.toLowerCase() + '|' + (n.content || n.size)); this._ch(n); return n;
    }
    _ch(n) { if (this.onchange) this.onchange(n); }
    remove(p) { const n = this.get(p); if (!n || !n.parent) return null; n.parent.kids.delete(n.name.toLowerCase()); this._ch(n); n._deleted = true; return n; }
    rename(p, newName) { const n = this.get(p); if (!n || !n.parent) return null; n.parent.kids.delete(n.name.toLowerCase()); n.name = newName; n.parent.kids.set(newName.toLowerCase(), n); this._ch(n); return n; }
    move(p, destDir) { const n = this.get(p), d = this.get(destDir); if (!n || !d || !d.dir) return null; n.parent.kids.delete(n.name.toLowerCase()); n.parent = d; d.kids.set(n.name.toLowerCase(), n); this._ch(n); return n; }
    copy(p, dest) { const n = this.get(p); if (!n || n.dir) return null; return this.write(dest, { content: n.content, size: n.size, signer: n.signer, sha: n.sha, motw: n.motw, _mal: n._mal, owner: n.owner, attrs: n.attrs }); }
    list(p, all) { const n = this.get(p); if (!n || !n.dir) return null; return [...n.kids.values()].filter(k => all || !k.hidden).sort((a, b) => (b.dir - a.dir) || a.name.localeCompare(b.name, 'en', { sensitivity: 'base', numeric: true })); }
    walk(p, fn) { const n = typeof p === 'string' ? this.get(p) : p; if (!n) return; const st = [n]; while (st.length) { const x = st.pop(); if (fn(x) === false) continue; if (x.dir) for (const k of x.kids.values()) st.push(k); } }
    files(p, f) { const out = []; this.walk(p, n => { if (!n.dir && (!f || f(n))) out.push(n); }); return out; }
    /** Effective ACL: nearest explicit ancestor plus own. */
    aclOf(n) { while (n) { if (n.acl) return n.acl; n = n.parent; } return DEF_ACL; }
    /** principals: array of names/groups the caller holds. right: 'R','W','D' */
    can(n, principals, right) { if (typeof n === 'string') n = this.get(n); if (!n) return false; const need = RIGHTS[right]; let ok = false; const ps = principals.map(s => s.toLowerCase()); for (const a of this.aclOf(n)) { if (!ps.includes(a.who.toLowerCase()) && a.who !== 'Everyone') continue; if (a.deny && (RIGHTS[a.r] & need)) return false; if ((RIGHTS[a.r] & need) === need) ok = true; } return ok; }
  }
  VFS.Node = Node; VFS.RIGHTS = RIGHTS; B.VFS = VFS;

  /* ---------------- Registry ---------------- */
  const HIVES = { HKLM: 'HKEY_LOCAL_MACHINE', HKCU: 'HKEY_CURRENT_USER', HKCR: 'HKEY_CLASSES_ROOT', HKU: 'HKEY_USERS', HKCC: 'HKEY_CURRENT_CONFIG' };
  class Key { constructor(name) { this.name = name; this.kids = new Map(); this.vals = new Map(); this.parent = null; } get path() { return this.parent && this.parent.parent !== undefined && this.parent.name ? this.parent.path + '\\' + this.name : this.name; } }
  class Registry {
    constructor() { this.root = new Key(''); for (const h of Object.values(HIVES)) this._add(this.root, h); }
    _add(p, name) { const k = new Key(name); k.parent = p; p.kids.set(name.toLowerCase(), k); return k; }
    static norm(p) { p = String(p).trim().replace(/^["']|["']$/g, '').replace(/^Computer\\/i, '').replace(/^Registry::/i, '').replace(/^(HK\w+):\\?/i, '$1\\').replace(/\//g, '\\').replace(/\\+/g, '\\').replace(/\\$/, ''); const i = p.indexOf('\\'); const h = (i < 0 ? p : p.slice(0, i)).toUpperCase(); return (HIVES[h] || h) + (i < 0 ? '' : p.slice(i)); }
    key(p, create) { p = Registry.norm(p); let k = this.root; for (const s of p.split('\\')) { if (!s) continue; let c = k.kids.get(s.toLowerCase()); if (!c) { if (!create || k === this.root) return null; c = this._add(k, s); } k = c; } return k; }
    /** Set a value. type: REG_SZ, REG_DWORD (number), REG_EXPAND_SZ, REG_BINARY, REG_MULTI_SZ */
    set(p, name, data, type, meta) { const k = this.key(p, true); if (!k) return null; const v = { name, type: type || (typeof data === 'number' ? 'REG_DWORD' : 'REG_SZ'), data, _mal: (meta && meta._mal) || null }; k.vals.set(name.toLowerCase(), v); return v; }
    getv(p, name) { const k = this.key(p); return k ? k.vals.get(String(name).toLowerCase()) || null : null; }
    delv(p, name) { const k = this.key(p); if (!k) return null; const v = k.vals.get(String(name).toLowerCase()); if (v) k.vals.delete(String(name).toLowerCase()); return v || null; }
    delk(p) { const k = this.key(p); if (!k || k.parent === this.root) return null; k.parent.kids.delete(k.name.toLowerCase()); return k; }
    static fmt(v) { if (v.type === 'REG_DWORD') return '0x' + (v.data >>> 0).toString(16).padStart(8, '0') + ' (' + (v.data >>> 0) + ')'; if (Array.isArray(v.data)) return v.data.join(' '); return v.data === '' ? '' : String(v.data); }
  }
  Registry.HIVES = HIVES; Registry.Key = Key; B.Registry = Registry;
})(typeof globalThis !== 'undefined' ? globalThis : window);
