/* Workspace home, team header and members. Uses the existing tables; access is decided by RLS. */
(function (w, d) {
  'use strict';
  w.SIBCollab = function (c) {
    var sb = c.sb, state = c.state, esc = c.esc, T = w.SIBT;
    var $ = function (id) { return d.getElementById(id); };
    var mine = [], section = 'teams', iAmVerified = false;
    var av = function (name, url) { return '<span class="cw-av">' + (url && /^https:\/\//.test(url) ? '<img src="' + esc(url) + '" alt="">' : esc((name || '?').trim().charAt(0).toUpperCase())) + '</span>'; };
    var empty = function (k) { return '<div class="cw-empty">' + esc(T(k)) + '</div>'; };
    var vis = function (v) { return '<span class="cw-chip">' + esc(T(v || 'private')) + '</span>'; };
    var bind = function (root, sel, fn) { root.querySelectorAll(sel).forEach(function (b) { b.onclick = function () { fn(b, b.dataset); }; }); };
    var me = function () { return state.user.id; };
    var myRow = function (g) { return mine.find(function (m) { return m.group_id === g; }); };
    var myGroupIds = function () { return mine.filter(function (m) { return m.status === 'accepted'; }).map(function (m) { return m.group_id; }); };
    var managed = function () { return mine.filter(function (m) { return m.status === 'accepted' && (m.role === 'owner' || m.role === 'admin'); }).map(function (m) { return m.group_id; }); };
    var title = function (g) { var x = state.groups.find(function (y) { return y.id === g; }); return x ? x.title : ''; };
    var pendingApprovals = [];

    async function load() {
      var r = await Promise.all([
        sb.from('research_groups').select('id,title,description,visibility,is_private,category,specialty,language,country,tags,rules,avatar_url,created_at,created_by').order('created_at', { ascending: false }),
        sb.from('research_group_members').select('id,group_id,role,status,invited_by').eq('user_id', me()),
        sb.rpc('sib_group_directory'), c.verifiedSet([me()])]);
      if (r[0].error || r[1].error) { $('cwBody').innerHTML = empty('loadErr'); return; }
      state.groups = r[0].data || []; mine = r[1].data || []; iAmVerified = r[3].has(me());
      state.memberGroupIds = myGroupIds(); state.pendingGroupIds = mine.filter(function (m) { return m.status === 'pending'; }).map(function (m) { return m.group_id; });
      state.members = Object.fromEntries((r[2].data || []).map(function (x) { return [x.id, x.members]; }));
      pendingApprovals = [];
      if (managed().length) {
        var p = await sb.from('research_group_members').select('id,group_id,user_id,invited_by').in('group_id', managed()).eq('status', 'pending');
        pendingApprovals = (p.data || []).filter(function (x) { return x.invited_by === x.user_id; });
      }
      var n = pendingApprovals.length + mine.filter(function (m) { return m.status === 'pending' && m.invited_by !== me(); }).length;
      $('cwBadge').textContent = n; $('cwBadge').hidden = !n;
      $('createNote').hidden = iAmVerified;
      await show(section);
    }

    var seq = 0;
    async function show(s) {
      section = s; var k = ++seq;
      d.querySelectorAll('#cwNav button').forEach(function (b) { b.classList.toggle('on', b.dataset.s === s); });
      var body = $('cwBody'); body.innerHTML = empty('loading');
      var html = await { projects: projects, teams: teams, invites: invites, files: files, activity: activity }[s]();
      if (k !== seq) return;
      body.innerHTML = html.html; if (html.bind) html.bind(body);
    }

    async function projects() {
      var ids = myGroupIds(); if (!ids.length) return { html: empty('emptyProjects') };
      var r = await sb.from('group_research_documents').select('id,group_id,title,status,updated_at').in('group_id', ids).order('updated_at', { ascending: false }).limit(100);
      if (r.error) return { html: empty('loadErr') };
      if (!r.data.length) return { html: empty('emptyProjects') };
      return { html: '<div class="cw-grid">' + r.data.map(function (p) {
        return '<button type="button" class="cw-card cw-click" data-doc="' + p.id + '" data-g="' + p.group_id + '"><b dir="auto">' + esc(p.title) + '</b><span class="cw-sub">' + esc(title(p.group_id)) + '</span><span class="cw-row"><span class="cw-chip">' + esc(c.docStatus(p.status)) + '</span><small>' + esc(T.date(p.updated_at)) + '</small></span></button>';
      }).join('') + '</div>', bind: function (root) { bind(root, '[data-doc]', function (b, ds) { c.openProject(ds.g, ds.doc); }); } };
    }

    function teamCard(g) {
      var m = myRow(g.id), member = m && m.status === 'accepted', n = state.members[g.id];
      var action = member ? '<button type="button" class="primary" data-open="' + g.id + '">' + esc(T('open')) + '</button>'
        : g.visibility === 'public' && iAmVerified ? '<button type="button" class="primary" data-join="' + g.id + '" data-st="accepted">' + esc(T('joinNow')) + '</button>'
          : g.visibility === 'approval' && iAmVerified ? '<button type="button" data-join="' + g.id + '" data-st="pending">' + esc(T('askJoin')) + '</button>'
            : '<small class="cw-sub">' + esc(T('needVerified')) + '</small>';
      return '<article class="cw-card"><div class="cw-row cw-top">' + av(g.title, g.avatar_url) + '<div class="cw-grow"><b dir="auto">' + esc(g.title) + '</b><span class="cw-row">' + vis(g.visibility) + (member && m.role !== 'member' ? '<span class="cw-chip accent">' + esc(c.roleName(m.role)) + '</span>' : '') + (n != null ? '<small>' + esc(T('members1', { n: n })) + '</small>' : '') + '</span></div></div><p class="cw-desc" dir="auto">' + esc(g.description || '') + '</p>' + action + '</article>';
    }
    async function teams() {
      var ids = myGroupIds();
      var own = state.groups.filter(function (g) { return ids.indexOf(g.id) >= 0; });
      var other = state.groups.filter(function (g) { return !myRow(g.id) && (g.visibility === 'public' || g.visibility === 'approval'); });
      return { html: '<input type="search" id="cwSearch" placeholder="' + esc(T('search')) + '"><h3>' + esc(T('myTeams')) + ' <span class="cw-count">' + own.length + '</span></h3><div id="cwMine"></div><h3>' + esc(T('discover')) + ' <span class="cw-count">' + other.length + '</span></h3><div id="cwOther"></div>',
        bind: function (root) {
          var draw = function () {
            var q = $('cwSearch').value.trim().toLowerCase();
            var hit = function (g) { return !q || [g.title, g.description, g.specialty].concat(g.tags || []).join(' ').toLowerCase().indexOf(q) >= 0; };
            [['cwMine', own, 'emptyTeams'], ['cwOther', other, 'noResult']].forEach(function (x) {
              var list = x[1].filter(hit), box = $(x[0]);
              box.innerHTML = list.length ? '<div class="cw-grid">' + list.map(teamCard).join('') + '</div>' : empty(q ? 'noResult' : x[2]);
              bind(box, '[data-open]', function (b, ds) { c.openGroup(ds.open); });
              bind(box, '[data-join]', function (b, ds) { b.disabled = true; c.joinGroup(ds.join, ds.st); });
            });
          };
          $('cwSearch').oninput = draw; draw();
        } };
    }

    async function invites() {
      var forMe = mine.filter(function (m) { return m.status === 'pending' && m.invited_by !== me(); });
      var req = mine.filter(function (m) { return m.status === 'pending' && m.invited_by === me(); });
      var ids = forMe.concat(req).map(function (m) { return m.group_id; }), names = {};
      if (ids.length) { var g = await sb.from('research_groups').select('id,title').in('id', ids); (g.data || []).forEach(function (x) { names[x.id] = x.title; }); }
      var people = await c.profileMap(pendingApprovals.map(function (x) { return x.user_id; }));
      var ver = await c.verifiedSet(pendingApprovals.map(function (x) { return x.user_id; }));
      var row = function (main, sub, actions) { return '<div class="cw-line"><div class="cw-grow"><b dir="auto">' + main + '</b>' + (sub ? '<span class="cw-sub">' + sub + '</span>' : '') + '</div>' + actions + '</div>'; };
      var block = function (k, list) { return '<h3>' + esc(T(k)) + ' <span class="cw-count">' + list.length + '</span></h3>' + (list.length ? '<div class="cw-card">' + list.join('') + '</div>' : empty('nothing')); };
      return { html: block('forMe', forMe.map(function (m) { return row(esc(names[m.group_id] || title(m.group_id)), '', '<button type="button" class="primary" data-acc="' + m.id + '" data-g="' + m.group_id + '">' + esc(T('accept')) + '</button><button type="button" data-dec="' + m.id + '">' + esc(T('reject')) + '</button>'); }))
        + block('toApprove', pendingApprovals.map(function (x) { return row(esc((people[x.user_id] || {}).full_name || T('researcher')) + ' ' + badge(ver.has(x.user_id)), esc(title(x.group_id)), '<button type="button" class="primary" data-ok="' + x.id + '">' + esc(T('accept')) + '</button><button type="button" data-no="' + x.user_id + '" data-g="' + x.group_id + '">' + esc(T('reject')) + '</button>'); }))
        + block('myReq', req.map(function (m) { return row(esc(names[m.group_id] || title(m.group_id) || T('private')), '', '<button type="button" data-dec="' + m.id + '">' + esc(T('withdraw')) + '</button>'); })),
        bind: function (root) {
          var done = async function (r) { if (r.error || (r.data && !r.data.length)) c.status(T('failed'), true); await load(); };
          bind(root, '[data-acc]', async function (b, ds) { b.disabled = true; var r = await sb.from('research_group_members').update({ status: 'accepted' }).eq('id', ds.acc).select('id'); await done(r); if (!r.error && r.data.length) c.openGroup(ds.g); });
          bind(root, '[data-dec]', async function (b, ds) { b.disabled = true; done(await sb.from('research_group_members').delete().eq('id', ds.dec).eq('user_id', me()).select('id')); });
          bind(root, '[data-ok]', async function (b, ds) { b.disabled = true; done(await sb.from('research_group_members').update({ status: 'accepted' }).eq('id', ds.ok).select('id')); });
          bind(root, '[data-no]', async function (b, ds) { b.disabled = true; var r = await sb.rpc('sib_remove_member', { p_group: ds.g, p_user: ds.no, p_ban: false }); done({ error: r.error }); });
        } };
    }
    function badge(ok) { return ok ? '<span class="vbadge" title="' + esc(T('verified')) + '">✓</span>' : '<span class="cw-chip warn">' + esc(T('unverified')) + '</span>'; }

    async function files() {
      var ids = myGroupIds(); if (!ids.length) return { html: empty('emptyFiles') };
      var r = await Promise.all([
        sb.from('group_files').select('id,group_id,name,storage_path,uploaded_by,created_at').in('group_id', ids).order('created_at', { ascending: false }).limit(200),
        sb.from('group_messages').select('id,group_id,user_id,attachment_path,attachment_name,attachment_mime,created_at').in('group_id', ids).in('message_type', ['image', 'file', 'voice']).order('created_at', { ascending: false }).limit(200)]);
      if (r[0].error || r[1].error) return { html: empty('loadErr') };
      var all = r[0].data.map(function (f) { return { g: f.group_id, name: f.name, path: f.storage_path, by: f.uploaded_by, at: f.created_at }; })
        .concat(r[1].data.map(function (m) { return { g: m.group_id, name: m.attachment_name, path: m.attachment_path, by: m.user_id, at: m.created_at, mime: m.attachment_mime }; }))
        .sort(function (a, b) { return b.at < a.at ? -1 : 1; });
      var kind = function (f) { var m = f.mime || ''; return m.indexOf('audio/') === 0 ? 'audio' : (m.indexOf('image/') === 0 || /\.(png|jpe?g|webp|gif)$/i.test(f.name)) ? 'images' : 'docs'; };
      var people = await c.profileMap(all.map(function (f) { return f.by; }));
      if (!all.length) return { html: empty('emptyFiles') };
      return { html: '<div class="cw-filters" id="cwKinds">' + ['all', 'docs', 'images', 'audio'].map(function (k, n) { return '<button type="button" class="chip' + (n ? '' : ' on') + '" data-k="' + k + '">' + esc(T(k)) + '</button>'; }).join('') + '</div><div class="cw-card" id="cwFiles"></div>',
        bind: function (root) {
          var draw = function (k) {
            var box = $('cwFiles'), list = all.filter(function (f) { return k === 'all' || kind(f) === k; });
            box.innerHTML = list.map(function (f) { return '<button type="button" class="cw-line cw-click" data-p="' + esc(f.path) + '"><span class="cw-ficon">' + ({ docs: '📄', images: '🖼️', audio: '🎧' })[kind(f)] + '</span><span class="cw-grow"><b dir="auto">' + esc(f.name) + '</b><span class="cw-sub">' + esc(title(f.g)) + ' · ' + esc(T('by', { n: (people[f.by] || {}).full_name || T('member') })) + ' · ' + esc(T.date(f.at)) + '</span></span></button>'; }).join('') || empty('nothing');
            bind(box, '[data-p]', async function (b, ds) { var win = w.open('', '_blank'); var s = await sb.storage.from('group-files').createSignedUrl(ds.p, 300); if (s.error) { if (win) win.close(); c.status(T('fileErr'), true); return; } if (win) { win.opener = null; win.location.href = s.data.signedUrl; } else location.href = s.data.signedUrl; });
          };
          bind(root, '#cwKinds button', function (b, ds) { root.querySelectorAll('#cwKinds button').forEach(function (x) { x.classList.toggle('on', x === b); }); draw(ds.k); });
          draw('all');
        } };
    }

    async function activity() {
      var ids = myGroupIds(); if (!ids.length) return { html: empty('emptyTeams') };
      var r = await Promise.all([
        sb.from('group_tasks').select('id,group_id,title,status').in('group_id', ids).eq('assigned_to', me()).order('created_at', { ascending: false }),
        sb.from('group_meetings').select('id,group_id,title,starts_at').in('group_id', ids).order('starts_at', { ascending: true }),
        sb.from('group_audit_logs').select('id,group_id,action_type,details,created_at').eq('actor_id', me()).order('created_at', { ascending: false }).limit(15)]);
      var block = function (k, res, list, tab, line) {
        return '<h3>' + esc(T(k)) + '</h3>' + (res.error ? empty('loadErr') : !list.length ? empty('nothing') : '<div class="cw-card">' + list.map(function (x) { var l = line(x); return '<button type="button" class="cw-line cw-click" data-g="' + x.group_id + '" data-t="' + tab + '"><span class="cw-grow"><b dir="auto">' + esc(l[0]) + '</b><span class="cw-sub">' + esc(l[1]) + '</span></span></button>'; }).join('') + '</div>');
      };
      var now = Date.now() - 36e5;
      return { html: block('myTasks', r[0], (r[0].data || []).filter(function (x) { return x.status !== 'done'; }), 'tasks', function (x) { return [x.title, title(x.group_id)]; })
        + block('upcoming', r[1], (r[1].data || []).filter(function (x) { return new Date(x.starts_at) > now; }), 'meetings', function (x) { return [x.title, T.dateTime(x.starts_at) + ' · ' + title(x.group_id)]; })
        + block('recent', r[2], r[2].data || [], 'discussion', function (x) { return [c.auditName(x.action_type) || x.details || x.action_type, T.dateTime(x.created_at) + ' · ' + title(x.group_id)]; }),
        bind: function (root) { bind(root, '[data-g]', function (b, ds) { c.openGroup(ds.g, ds.t); }); } };
    }

    async function header(g) {
      var r = await sb.from('research_group_members').select('user_id,role').eq('group_id', g.id).eq('status', 'accepted');
      var rows = r.data || [], lead = rows.find(function (x) { return x.role === 'owner'; });
      var ids = rows.map(function (x) { return x.user_id; });
      var people = await c.profileMap(ids), ver = await c.verifiedSet(ids);
      var lp = lead ? people[lead.user_id] || {} : {};
      $('gAv').innerHTML = g.avatar_url && /^https:\/\//.test(g.avatar_url) ? '<img src="' + esc(g.avatar_url) + '" alt="">' : esc((g.title || '?').trim().charAt(0).toUpperCase());
      $('activeTitle').textContent = g.title; $('activeDesc').textContent = g.description || '';
      $('gMeta').innerHTML = vis(g.visibility) + '<span>' + esc(T('members1', { n: rows.length })) + '</span>' + (lead ? '<span class="cw-lead">' + esc(T('leader')) + ': <b>' + esc(lp.full_name || T('member')) + '</b>' + (ver.has(lead.user_id) ? ' <span class="vbadge" title="' + esc(T('verified')) + '">✓</span>' : '') + '</span>' : '') + (ver.has(me()) ? '' : '<span class="cw-chip warn">' + esc(T('unverified')) + '</span>');
      var map = {}; ids.forEach(function (id) { var p = people[id] || {}; map[id] = { name: p.full_name || T('member'), avatar: p.avatar_url, verified: ver.has(id), member: true }; });
      var own = rows.find(function (x) { return x.user_id === me(); });
      return { map: map, ids: ids, role: own ? own.role : null };
    }

    async function members() {
      var gid = state.active, body = $('panelBody'), g = state.groups.find(function (x) { return x.id === gid; });
      var role = await c.myRole(), mgr = role === 'owner' || role === 'admin', owner = role === 'owner';
      var q = sb.from('research_group_members').select('id,user_id,role,status,invited_by').eq('group_id', gid);
      if (!mgr) q = q.eq('status', 'accepted');
      var r = await q.order('created_at');
      if (r.error) { body.innerHTML = empty('loadErr'); return; }
      var rows = r.data, bans = mgr ? (await sb.from('group_bans').select('user_id').eq('group_id', gid)).data || [] : [];
      var people = await c.profileMap(rows.concat(bans).map(function (x) { return x.user_id; })), ver = await c.verifiedSet(rows.map(function (x) { return x.user_id; }));
      var code = owner ? await sb.from('group_invite_codes').select('code,expires_at').eq('group_id', gid).maybeSingle() : null;
      if (gid !== state.active || state.tab !== 'members') return;
      var name = function (id) { return (people[id] || {}).full_name || T('researcher'); };
      var act = function (k, attr, cls) { return '<button type="button" class="' + (cls || '') + '" ' + attr + '>' + esc(T(k)) + '</button>'; };
      var line = function (m) {
        var self = m.user_id === me(), other = !self && m.role !== 'owner', can = other && mgr && (owner || m.role !== 'admin');
        var request = m.status === 'pending' && m.invited_by === m.user_id;
        var opts = (owner && other && m.status === 'accepted' ? act(m.role === 'admin' ? 'unAdmin' : 'makeAdmin', 'data-role="' + (m.role === 'admin' ? 'member' : 'admin') + '" data-u="' + m.user_id + '"') : '')
          + (can && m.status === 'accepted' ? act('remove', 'data-rm="' + m.user_id + '"', 'danger') : '')
          + (can && m.status === 'pending' && !request ? act('cancelInvite', 'data-ci="' + m.user_id + '"') : '')
          + (can ? act('ban', 'data-ban="' + m.user_id + '"', 'danger') : '')
          + (self && m.role !== 'owner' ? act('leave', 'data-leave="' + m.id + '"', 'danger') : '');
        var p = people[m.user_id] || {};
        return '<div class="cw-line cw-wrap">' + av(p.full_name, p.avatar_url) + '<div class="cw-grow"><b>' + esc(name(m.user_id)) + '</b> ' + badge(ver.has(m.user_id)) + '<span class="cw-sub">' + esc(c.roleName(m.role)) + (m.status === 'pending' ? ' · ' + esc(T(request ? 'requested' : 'waiting')) : '') + '</span></div>'
          + (request && mgr && !self ? act('accept', 'data-ok="' + m.id + '"', 'primary') + act('reject', 'data-no="' + m.user_id + '"') : '')
          + (opts ? '<details class="cw-menu"><summary aria-label="' + esc(T('manage')) + '">⋯</summary><div>' + opts + '</div></details>' : '') + '</div>';
      };
      var codeCard = !owner ? '' : '<div class="cw-card"><h3>' + esc(T('inviteCode')) + '</h3>' + (code.error ? '<p class="cw-sub">' + esc(T('codeOff')) + '</p>'
        : (code.data && new Date(code.data.expires_at) > new Date() ? '<div class="cw-row"><code class="cw-code" dir="ltr">' + esc(code.data.code) + '</code>' + act('copy', 'id="cwCopy"') + '<small>' + esc(T.date(code.data.expires_at)) + '</small></div>' : '')
        + '<p class="cw-sub">' + esc(T('codeHelp')) + '</p><div class="cw-row">' + act(code.data ? 'newCode' : 'makeCode', 'id="cwMake"', 'primary') + (code.data ? act('revoke', 'id="cwRevoke"') : '') + '</div>') + '</div>';
      body.innerHTML = '<div class="cw-card">' + rows.map(line).join('') + '</div>' + codeCard
        + (owner ? '<div class="cw-card"><h3>' + esc(T('invite')) + '</h3><form id="inviteForm" class="cw-form"><input id="inviteQuery" required placeholder="' + esc(T('inviteQ')) + '"><select id="inviteRole"><option value="member">' + esc(T('member')) + '</option><option value="reviewer">' + esc(T('rReviewer')) + '</option></select><button class="primary">' + esc(T('find')) + '</button></form><div id="inviteResults"></div></div>' : '')
        + '<div class="cw-card"><h3>' + esc(T('rules')) + '</h3><p class="rules-text" dir="auto">' + esc(g.rules || T('noRules')) + '</p>' + (owner ? '<details class="more"><summary>' + esc(T('editRules')) + '</summary><form id="rulesForm"><textarea id="rulesText" maxlength="2000" dir="auto">' + esc(g.rules || c.defaultRules) + '</textarea><button class="primary">' + esc(T('save')) + '</button></form></details>' : '') + '</div>'
        + (mgr && bans.length ? '<div class="cw-card"><h3>' + esc(T('banned')) + '</h3>' + bans.map(function (b) { return '<div class="cw-line"><b class="cw-grow">' + esc(name(b.user_id)) + '</b>' + act('unban', 'data-ub="' + b.user_id + '"') + '</div>'; }).join('') + '</div>' : '');

      var after = async function (error, action, details) { if (error) { await members(); c.notice(T('failed') + ' ' + (error.message || ''), true); return; } if (action) await c.log(action, details); await members(); await header(g); };
      var remove = async function (user, ban, action) { var x = await sb.rpc('sib_remove_member', { p_group: gid, p_user: user, p_ban: ban }); await after(x.error, action, action); };
      var confirmFirst = function (b, fn) { if (b.dataset.sure) { b.disabled = true; fn(); } else { b.dataset.sure = 1; b.textContent = T('sure'); } };
      bind(body, '[data-ok]', async function (b, ds) { b.disabled = true; var x = await sb.from('research_group_members').update({ status: 'accepted' }).eq('id', ds.ok).select('id'); await after(x.error || (x.data.length ? null : {}), 'approve_join_request', 'approve_join_request'); });
      bind(body, '[data-no]', function (b, ds) { b.disabled = true; remove(ds.no, false, 'decline_join_request'); });
      bind(body, '[data-ci]', function (b, ds) { b.disabled = true; remove(ds.ci, false, 'cancel_invite'); });
      bind(body, '[data-rm]', function (b, ds) { confirmFirst(b, function () { remove(ds.rm, false, 'remove_member'); }); });
      bind(body, '[data-ban]', function (b, ds) { confirmFirst(b, function () { remove(ds.ban, true, 'ban_member'); }); });
      bind(body, '[data-leave]', function (b, ds) { confirmFirst(b, async function () { var x = await sb.from('research_group_members').delete().eq('id', ds.leave).select('id'); if (x.error || !x.data.length) c.notice(T('failed'), true); else c.goHome(); }); });
      bind(body, '[data-role]', async function (b, ds) { b.disabled = true; var x = await sb.rpc('sib_set_role', { p_group: gid, p_user: ds.u, p_role: ds.role }); await after(x.error, 'set_role', 'set_role'); });
      bind(body, '[data-ub]', async function (b, ds) { b.disabled = true; var x = await sb.from('group_bans').delete().eq('group_id', gid).eq('user_id', ds.ub).select('user_id'); await after(x.error || (x.data.length ? null : {}), 'unban_member', 'unban_member'); });
      if ($('cwMake')) $('cwMake').onclick = async function () { var x = await sb.rpc('sib_group_code_create', { p_group: gid }); await after(x.error); };
      if ($('cwRevoke')) $('cwRevoke').onclick = async function () { var x = await sb.from('group_invite_codes').delete().eq('group_id', gid); await after(x.error); };
      if ($('cwCopy')) $('cwCopy').onclick = function () { navigator.clipboard.writeText(code.data.code).then(function () { c.toast(T('copied')); }); };
      if ($('rulesForm')) $('rulesForm').onsubmit = async function (e) { e.preventDefault(); var v = $('rulesText').value.trim() || null; var x = await sb.from('research_groups').update({ rules: v }).eq('id', gid).select('id'); if (!x.error && x.data.length) { g.rules = v; await c.log('edit_rules', 'edit_rules'); await members(); c.toast(T('saved')); } else c.notice(T('failed'), true); };
      if ($('inviteForm')) $('inviteForm').onsubmit = async function (e) {
        e.preventDefault(); var term = $('inviteQuery').value.trim().replace(/^@/, '').replace(/[,()%*\\]/g, ' ').trim(), box = $('inviteResults');
        if (term.length < 2) return;
        var x = await sb.from('profiles').select('id,full_name,username,university,specialty').or('username.ilike.%' + term + '%,full_name.ilike.%' + term + '%').limit(8);
        if (x.error) { c.notice(T('failed'), true); return; }
        var taken = rows.map(function (m) { return m.user_id; }), found = x.data.filter(function (p) { return taken.indexOf(p.id) < 0; });
        box.innerHTML = found.map(function (p) { return '<div class="cw-line"><div class="cw-grow"><b>' + esc(p.full_name || T('researcher')) + '</b><span class="cw-sub">' + esc([p.username && '@' + p.username, p.university, p.specialty].filter(Boolean).join(' · ')) + '</span></div><button type="button" class="primary" data-inv="' + p.id + '">' + esc(T('sendInvite')) + '</button></div>'; }).join('') || empty('noResult');
        bind(box, '[data-inv]', async function (b, ds) { b.disabled = true; var y = await sb.from('research_group_members').insert({ group_id: gid, user_id: ds.inv, role: $('inviteRole').value, status: 'pending', invited_by: me() }); await after(y.error, 'invite_member', 'invite_member'); if (!y.error) c.toast(T('invited')); });
      };
    }

    async function joinByCode(code) {
      var r = await sb.rpc('sib_join_by_code', { p_code: code });
      if (r.error) { c.status(T(/PGRST202|42883/.test(r.error.code) ? 'codeOff' : 'failed'), true); return; }
      var x = r.data, key = { requested: 'codeRequested', pending: 'codePending', invited: 'codeInvited', member: 'codeMember', invalid: 'codeInvalid' }[x.result];
      await load(); c.status(T(key, { t: x.title || '' }), x.result === 'invalid');
      if (x.result === 'member') c.openGroup(x.group_id);
    }
    return { load: load, show: show, header: header, members: members, joinByCode: joinByCode, isVerified: function () { return iAmVerified; } };
  };
})(window, document);
