/* The one group chat of SIB. Data: group_messages + private bucket group-files. Permissions are enforced by RLS. */
(function (w, d) {
  'use strict';
  var URLS = new Map();
  function el(tag, cls, text) { var e = d.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(cls, text, fn, label) { var b = el('button', cls, text); b.type = 'button'; if (fn) b.onclick = fn; if (label) { b.setAttribute('aria-label', label); b.title = label; } return b; }
  var LINK = /https?:\/\/[^\s<>"']+/g;
  var PH = ['صورة', 'ملف مرفق', 'رسالة صوتية', 'Image', 'Fichier joint', 'Attachment', 'File', 'Voice message', 'Message vocal'];

  function mount(root, o) {
    var sb = o.sb, T = w.SIBT, uid = o.uid, gid = o.gid;
    var rows = [], names = o.members || {}, filter = 'all', query = '', reply = null, editing = null, file = null, rec = null, channel = null, dead = false, more = false;
    var COLS = 'id,user_id,body,created_at,message_type,attachment_path,attachment_name,attachment_mime,attachment_size,reply_to,edited_at,pinned_at';
    root.replaceChildren(); root.className = 'gchat';

    var tools = el('div', 'gc-tools'), chips = el('div', 'gc-filters'), sin = el('input');
    sin.type = 'search'; sin.placeholder = T('searchChat'); sin.setAttribute('aria-label', T('searchChat'));
    [['all', 'all'], ['msgs', 'fMsgs'], ['files', 'fFiles'], ['links', 'fLinks'], ['pinned', 'fPinned']].forEach(function (f) {
      var b = btn('chip' + (f[0] === 'all' ? ' on' : ''), T(f[1]), function () {
        filter = f[0]; chips.querySelectorAll('button').forEach(function (x) { x.classList.toggle('on', x === b); }); draw(filter === 'all');
      });
      chips.append(b);
    });
    var find = btn('gc-find', '🔍', function () { tools.classList.toggle('searching'); if (tools.classList.contains('searching')) sin.focus(); else { sin.value = query = ''; draw(false); } }, T('searchChat'));
    tools.append(chips, find, sin);
    var pins = el('button', 'gc-pinbar'); pins.type = 'button'; pins.hidden = true;
    var feed = el('div', 'gc-feed'), list = el('div', 'gc-list'); feed.append(list); list.append(el('div', 'gc-empty', T('loading')));
    var foot = el('form', 'gc-foot'); feed.setAttribute('role', 'log');
    var ctx = el('div', 'gc-ctx'), ment = el('div', 'gc-mentions'), prev = el('div', 'gc-prev'), phiL = el('label', 'gc-phi'), phi = el('input');
    ctx.hidden = ment.hidden = prev.hidden = phiL.hidden = true; phi.type = 'checkbox'; phiL.append(phi, el('span', null, T('phi')));
    var bar = el('div', 'gc-bar'), fin = el('input'); fin.type = 'file'; fin.hidden = true;
    var clip = btn('gc-ic', '📎', function () { fin.click(); }, T('attach'));
    var mic = btn('gc-ic', '🎤', toggleRec, T('record'));
    var ta = el('textarea'); ta.rows = 1; ta.maxLength = 5000; ta.placeholder = T('message'); ta.setAttribute('aria-label', T('message'));
    var go = el('button', 'gc-send', T('send')); go.type = 'submit';
    bar.append(clip, mic, ta, go); foot.append(ment, ctx, prev, phiL, bar, fin);
    root.append(tools, pins, feed, foot);

    function fit() {
      if (dead || !root.isConnected) return;
      var vh = w.visualViewport ? w.visualViewport.height : w.innerHeight;
      var top = root.getBoundingClientRect().top + w.scrollY;
      root.style.height = Math.max(380, Math.round(vh - Math.min(top, vh * 0.45))) + 'px';
    }
    w.addEventListener('resize', fit); if (w.visualViewport) w.visualViewport.addEventListener('resize', fit);

    function person(id) { return names[id] || { name: T('member') }; }
    async function loadNames(ids) {
      var miss = ids.filter(function (x, n) { return !names[x] && ids.indexOf(x) === n; });
      if (!miss.length) return;
      var r = await sb.from('profiles').select('id,full_name,avatar_url').in('id', miss);
      (r.data || []).forEach(function (p) { names[p.id] = { name: p.full_name || T('member'), avatar: p.avatar_url }; });
    }
    async function fetchRows(before) {
      var q = sb.from('group_messages').select(COLS).eq('group_id', gid);
      if (before) q = q.lt('created_at', before);
      var r = await q.order('created_at', { ascending: false }).limit(200);
      if (r.error) throw r.error;
      var got = (r.data || []).reverse(); await loadNames(got.map(function (m) { return m.user_id; }));
      return got;
    }
    async function load(stick) {
      try {
        var got = await fetchRows(); if (dead) return;
        var older = got.length ? rows.filter(function (m) { return m.created_at < got[0].created_at; }) : [];
        if (!rows.length) more = got.length === 200;
        rows = older.concat(got); draw(stick);
      } catch (e) { list.replaceChildren(el('div', 'gc-empty', T('loadErr'))); }
    }

    async function signed(path) {
      var c = URLS.get(path); if (c && c.t > Date.now()) return c.u;
      var r = await sb.storage.from('group-files').createSignedUrl(path, 3600);
      var u = r.data && r.data.signedUrl; if (u) URLS.set(path, { u: u, t: Date.now() + 3000000 }); return u;
    }
    function rich(text) {
      var box = el('div', 'gc-text'); box.dir = 'auto';
      var tags = Object.keys(names).map(function (k) { return '@' + names[k].name; }).filter(function (x) { return x.length > 2; });
      var esc = function (s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); };
      var re = new RegExp('(' + LINK.source + (tags.length ? '|' + tags.sort(function (a, b) { return b.length - a.length; }).map(esc).join('|') : '') + ')', 'g');
      String(text).split(re).forEach(function (part, n) {
        if (!part) return;
        if (n % 2 === 0) { box.append(part); return; }
        if (part.charAt(0) === '@') { box.append(el('mark', null, part)); return; }
        var a = el('a', null, part); a.href = part; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.dir = 'ltr'; box.append(a);
      });
      return box;
    }
    function attachment(m) {
      var mime = m.attachment_mime || '', name = m.attachment_name || T('fileWord'), box = el('div', 'gc-att');
      var isImg = m.message_type === 'image' || mime.indexOf('image/') === 0, isAu = m.message_type === 'voice' || mime.indexOf('audio/') === 0;
      var node = isImg ? el('img') : isAu ? el('audio') : el('a', 'gc-file');
      if (isImg) { node.alt = name; node.onclick = function () { if (node.src) lightbox(node.src); }; }
      else if (isAu) { node.controls = true; node.preload = 'metadata'; }
      else { node.target = '_blank'; node.rel = 'noopener'; node.append(el('span', null, '📄'), el('b', null, name), el('small', null, m.attachment_size ? (m.attachment_size / 1048576).toFixed(2) + ' MB' : '')); }
      box.append(node);
      signed(m.attachment_path).then(function (u) { if (!u) return; if (isImg || isAu) node.src = u; else node.href = u; });
      return box;
    }
    function lightbox(u) { var l = el('div', 'gc-light'), i = el('img'); i.src = u; i.alt = ''; l.append(i); l.onclick = function () { l.remove(); }; d.body.append(l); }
    function snippet(m) { return m ? (m.attachment_name || m.body || '').slice(0, 90) : '…'; }
    function jump(id) {
      if (filter !== 'all' || query) { filter = 'all'; query = ''; sin.value = ''; chips.querySelectorAll('button').forEach(function (x, n) { x.classList.toggle('on', !n); }); draw(false); }
      var n = list.querySelector('[data-id="' + id + '"]'); if (n) { n.scrollIntoView({ block: 'center' }); n.classList.add('flash'); setTimeout(function () { n.classList.remove('flash'); }, 1500); }
    }

    function row(m, prevM) {
      var mine = m.user_id === uid, p = person(m.user_id);
      var cont = prevM && prevM.user_id === m.user_id && new Date(m.created_at) - new Date(prevM.created_at) < 300000 && !m.reply_to;
      var r = el('div', 'gc-row' + (mine ? ' own' : '') + (cont ? ' cont' : '') + (m.pinned_at ? ' pinned' : '')); r.dataset.id = m.id;
      var av = el('span', 'gc-av');
      if (p.avatar && /^https:\/\//.test(p.avatar)) { var i = el('img'); i.src = p.avatar; i.alt = ''; av.append(i); } else av.textContent = (p.name || '?').trim().charAt(0).toUpperCase();
      var b = el('div', 'gc-bubble');
      if (!cont) { var who = el('div', 'gc-who'); who.append(el('b', null, p.name)); if (p.verified) who.append(el('span', 'vbadge', '✓')); else if (p.verified === false) who.append(el('small', 'gc-unv', T('unverified'))); b.append(who); }
      if (m.reply_to) { var src = rows.find(function (x) { return x.id === m.reply_to; }); var q = btn('gc-quote', null, function () { jump(m.reply_to); }); q.append(el('b', null, src ? person(src.user_id).name : ''), el('span', null, snippet(src))); b.append(q); }
      if (m.attachment_path) b.append(attachment(m));
      if (m.body && !(m.attachment_path && PH.indexOf(m.body) >= 0)) b.append(rich(m.body));
      var meta = el('div', 'gc-meta'); var tm = el('time', null, T.time(m.created_at)); tm.title = T.dateTime(m.created_at); meta.append(tm);
      if (m.edited_at) meta.append(el('span', null, T('edited'))); if (m.pinned_at) meta.append(el('span', null, '📌'));
      var dots = btn('gc-dots', '⋯', function (e) { e.stopPropagation(); menu(m, b); }, T('more')); meta.append(dots);
      b.append(meta); r.append(av, b); return r;
    }
    function menu(m, bubble) {
      var open = bubble.querySelector('.gc-menu'); list.querySelectorAll('.gc-menu').forEach(function (x) { x.remove(); }); if (open) return;
      var box = el('div', 'gc-menu'), mine = m.user_id === uid;
      var add = function (k, fn, cls) { box.append(btn(cls || '', T(k), function () { box.remove(); fn(); })); };
      if (!foot.hidden) add('reply', function () { editing = null; reply = m; context(); ta.focus(); });
      if (mine && m.message_type === 'text' && !foot.hidden) add('edit', function () { reply = null; editing = m; ta.value = m.body; context(); grow(); ta.focus(); });
      if (o.isManager) add(m.pinned_at ? 'unpin' : 'pin', async function () { var r = await sb.rpc('sib_pin_message', { p_id: m.id, p_pin: !m.pinned_at }); if (r.error) o.notice(T('failed'), true); else load(false); });
      if (!mine && o.report) add('report', function () { o.report(m.id); });
      if (mine || o.isManager) add('del', async function () {
        if (!w.confirm(T('delMsg'))) return;
        var r = await sb.from('group_messages').delete().eq('id', m.id).select('id');
        if (r.error || !r.data || !r.data.length) { o.notice(T('failed'), true); return; }
        if (m.attachment_path && mine) sb.storage.from('group-files').remove([m.attachment_path]);
        rows = rows.filter(function (x) { return x.id !== m.id; }); draw(false);
      }, 'danger');
      bubble.append(box); box.scrollIntoView({ block: 'nearest' });
    }
    function draw(stick) {
      var near = stick || feed.scrollHeight - feed.scrollTop - feed.clientHeight < 120, keep = feed.scrollTop;
      var pinned = rows.filter(function (m) { return m.pinned_at; });
      pins.hidden = !pinned.length || filter === 'pinned';
      if (pinned.length) { var last = pinned[pinned.length - 1]; pins.replaceChildren(el('span', null, '📌'), el('span', 'gc-pintext', snippet(last)), el('b', null, String(pinned.length))); pins.onclick = function () { jump(last.id); }; }
      var q = query.toLowerCase();
      var shown = rows.filter(function (m) {
        if (filter === 'files' && !m.attachment_path) return false;
        if (filter === 'links' && !(m.body || '').match(LINK)) return false;
        if (filter === 'pinned' && !m.pinned_at) return false;
        if (filter === 'msgs' && m.attachment_path) return false;
        return !q || ((m.body || '') + ' ' + (m.attachment_name || '') + ' ' + person(m.user_id).name).toLowerCase().indexOf(q) >= 0;
      });
      var nodes = [], day = '', prevM = null;
      if (more) nodes.push(btn('gc-older', T('older'), async function () { var got = await fetchRows(rows[0].created_at); more = got.length === 200; rows = got.concat(rows); draw(false); }));
      shown.forEach(function (m) {
        var k = new Date(m.created_at).toDateString();
        if (k !== day) { day = k; prevM = null; nodes.push(el('div', 'gc-day', T.day(m.created_at))); }
        nodes.push(row(m, filter === 'all' && !q ? prevM : null)); prevM = m;
      });
      if (!shown.length) nodes.push(el('div', 'gc-empty', T(rows.length ? 'noResult' : 'noMsgs')));
      list.replaceChildren.apply(list, nodes);
      feed.scrollTop = near ? feed.scrollHeight : keep;
    }
    sin.oninput = function () { query = sin.value.trim(); draw(false); };
    feed.addEventListener('load', function (e) { if (e.target.tagName === 'IMG' && feed.scrollHeight - feed.scrollTop - feed.clientHeight < 420) feed.scrollTop = feed.scrollHeight; }, true);

    function context() {
      ctx.hidden = !(reply || editing); if (ctx.hidden) return;
      ctx.replaceChildren(el('span', null, (editing ? T('editing') : T('replyTo', { n: person(reply.user_id).name })) + ': ' + snippet(editing || reply)),
        btn('gc-x', '✕', function () { if (editing) ta.value = ''; reply = editing = null; context(); grow(); }, T('cancel')));
    }
    function setFile(f) {
      file = f; prev.hidden = phiL.hidden = !f; phi.checked = false; if (!f) { fin.value = ''; return; }
      prev.replaceChildren(el('span', null, '📎 ' + f.name + ' · ' + (f.size / 1048576).toFixed(2) + ' MB'), btn('gc-x', '✕', function () { setFile(null); }, T('cancel')));
    }
    fin.onchange = function () { var f = fin.files[0]; if (!f) return; if (f.size > 15 * 1048576) { o.notice(T('tooBig'), true); fin.value = ''; return; } setFile(f); };
    async function toggleRec() {
      if (rec && rec.state === 'recording') { rec.stop(); return; }
      try {
        var stream = await navigator.mediaDevices.getUserMedia({ audio: true }), chunks = [];
        var mime = ['audio/webm', 'audio/mp4'].find(function (t) { return w.MediaRecorder.isTypeSupported(t); });
        rec = new w.MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
        rec.ondataavailable = function (e) { if (e.data.size) chunks.push(e.data); };
        rec.onstop = function () { stream.getTracks().forEach(function (t) { t.stop(); }); mic.classList.remove('rec'); mic.textContent = '🎤';
          if (dead || !chunks.length) return; var type = (rec.mimeType || 'audio/webm').split(';')[0];
          setFile(new File(chunks, 'sib-voice-' + Date.now() + (type.indexOf('mp4') > 0 ? '.m4a' : '.webm'), { type: type })); };
        rec.start(); mic.classList.add('rec'); mic.textContent = '■'; mic.title = T('stop');
      } catch (e) { o.notice(T('noMic'), true); }
    }
    function grow() { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 130) + 'px'; }
    function mentions() {
      var m = ta.value.slice(0, ta.selectionStart).match(/(^|\s)@([^@\n]{0,30})$/);
      ment.replaceChildren(); ment.hidden = true; if (!m) return;
      var q = m[2].toLowerCase();
      Object.keys(names).filter(function (k) { return k !== uid && names[k].member && names[k].name.toLowerCase().indexOf(q) >= 0; }).slice(0, 6).forEach(function (k) {
        ment.append(btn('', '@' + names[k].name, function () {
          var at = ta.selectionStart, start = at - m[2].length - 1;
          ta.value = ta.value.slice(0, start) + '@' + names[k].name + ' ' + ta.value.slice(at); ment.hidden = true; ta.focus(); grow();
        }));
      });
      ment.hidden = !ment.childNodes.length;
    }
    ta.oninput = function () { grow(); mentions(); };
    ta.onkeydown = function (e) { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && w.matchMedia('(pointer:fine)').matches) { e.preventDefault(); foot.requestSubmit(); } };
    foot.onsubmit = async function (e) {
      e.preventDefault();
      var body = ta.value.trim(); if (go.disabled || (!body && !file)) return;
      if (file && !phi.checked) { o.notice(T('phiNeed'), true); return; }
      go.disabled = true;
      try {
        if (editing) {
          if (!body) return;
          var er = await sb.rpc('sib_edit_message', { p_id: editing.id, p_body: body }); if (er.error) throw er.error;
        } else {
          var payload = { group_id: gid, user_id: uid, body: body };
          if (reply) payload.reply_to = reply.id;
          if (file) {
            var type = file.type || 'application/octet-stream', kind = type.indexOf('audio/') === 0 ? 'voice' : type.indexOf('image/') === 0 ? 'image' : 'file';
            var path = gid + '/chat/' + w.crypto.randomUUID() + '-' + file.name.replace(/[^\w.\-\u0600-\u06FF]/g, '_').slice(0, 100);
            var up = await sb.storage.from('group-files').upload(path, file, { upsert: false, contentType: type }); if (up.error) throw up.error;
            Object.assign(payload, { message_type: kind, attachment_path: path, attachment_name: file.name, attachment_mime: type, attachment_size: file.size });
            if (!body) payload.body = T(kind === 'voice' ? 'voiceWord' : kind === 'image' ? 'imageWord' : 'fileWord');
          }
          var ins = await sb.from('group_messages').insert(payload);
          if (ins.error) { if (payload.attachment_path) sb.storage.from('group-files').remove([payload.attachment_path]); throw ins.error; }
        }
        ta.value = ''; reply = editing = null; setFile(null); context(); grow(); ment.hidden = true; await load(true);
      } catch (err) { o.notice(T('sendErr') + ' ' + (err.message || ''), true); }
      finally { go.disabled = false; }
    };

    async function gate() {
      if (!o.rules || o.isOwner) return;
      var r = await sb.from('group_rule_accepts').select('group_id').eq('group_id', gid).eq('user_id', uid).maybeSingle();
      if (dead || (!r.error && r.data)) return;
      var box = el('div', 'gc-gate'); box.append(el('b', null, T('rules')), el('p', null, o.rules), btn('primary', T('agree'), async function () {
        var x = await sb.from('group_rule_accepts').insert({ group_id: gid, user_id: uid });
        if (x.error && x.error.code !== '23505') { o.notice(T('failed'), true); return; }
        box.remove(); foot.hidden = false;
      }));
      foot.hidden = true; foot.before(box);
    }
    channel = sb.channel('group-chat-' + gid)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'group_messages', filter: 'group_id=eq.' + gid }, function () { load(false); })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'group_messages', filter: 'group_id=eq.' + gid }, function () { load(false); })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'group_messages' }, function (p) {
        var n = rows.length; rows = rows.filter(function (x) { return x.id !== p.old.id; }); if (rows.length !== n) draw(false); })
      .subscribe();
    fit(); gate(); load(true);
    return {
      reload: function () { return load(false); },
      destroy: function () { dead = true; if (rec && rec.state === 'recording') rec.stop(); sb.removeChannel(channel); w.removeEventListener('resize', fit); if (w.visualViewport) w.visualViewport.removeEventListener('resize', fit); }
    };
  }
  w.SIBChat = { mount: mount };
})(window, document);
