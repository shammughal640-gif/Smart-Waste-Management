import { Component, useState, useEffect, useRef, useCallback } from 'react';
import L from 'leaflet';
import { api, canUpload, uploadImage } from './api';

const BC = { EMPTY: '#1f7a4d', FILLING: '#b7a21f', FULL: '#d9822b', OVERFLOW: '#b3261e', DAMAGED: '#555' };
const BS = Object.keys(BC);
const CS = ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED'];
const say = (e) => alert(e.message);
const fmt = (d) => new Date(d).toLocaleString();
const label = (r) => (r === 'WORKER' ? 'DRIVER' : r);

function useGet(path, key, every = 0) {
  const [d, setD] = useState([]);
  const [e, setE] = useState('');
  const [ready, setReady] = useState(false);
  const load = useCallback(() => api(path).then((r) => { setD(r[key] || []); setE(''); }, (x) => setE(x.message)).finally(() => setReady(true)), [path, key]);
  useEffect(() => {
    load();
    if (!every) return;
    const t = setInterval(load, every);
    return () => clearInterval(t);
  }, [load, every]);
  return [d, load, e, ready];
}

function Map({ bins = [], complaints = [], onPick, pick }) {
  const el = useRef(), m = useRef(), g = useRef();
  useEffect(() => {
    m.current = L.map(el.current).setView([23.03, 72.58], 12);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap' }).addTo(m.current);
    g.current = L.layerGroup().addTo(m.current);
    if (onPick) m.current.on('click', (e) => onPick(e.latlng.lat, e.latlng.lng));
    return () => m.current.remove();
  }, []);
  useEffect(() => {
    g.current.clearLayers();
    const pts = [];
    bins.forEach((b) => { pts.push([b.latitude, b.longitude]); L.circleMarker([b.latitude, b.longitude], { radius: 8, color: BC[b.status], fillOpacity: 0.8 }).bindTooltip(`${b.code} · ${b.status}`).addTo(g.current); });
    complaints.forEach((c) => { pts.push([c.latitude, c.longitude]); L.circleMarker([c.latitude, c.longitude], { radius: 12, color: '#b3261e', fill: false, weight: 3 }).bindTooltip(`${c.description.slice(0, 40)} · ${c.status}`).addTo(g.current); });
    if (pick) L.circleMarker(pick, { radius: 7, color: '#1d4ed8', fillOpacity: 1 }).addTo(g.current);
    else if (pts.length) m.current.fitBounds(pts, { maxZoom: 15, padding: [30, 30] });
  }, [bins, complaints, pick && pick.join()]);
  return <div ref={el} className="map" />;
}

function Auth({ onAuth }) {
  const [signup, setSignup] = useState(false);
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '' });
  const [err, setErr] = useState('');
  const k = (n) => ({ value: f[n], onChange: (e) => setF({ ...f, [n]: e.target.value }) });
  const go = async (e) => {
    e.preventDefault();
    try {
      const body = signup ? { ...f, phone: f.phone || undefined } : { email: f.email, password: f.password };
      const d = await api(signup ? '/auth/signup' : '/auth/login', { method: 'POST', body });
      onAuth(d.token, d.user);
    } catch (x) { setErr(x.message); }
  };
  return (
    <div className="auth">
      <section className="hero">
        <div className="brand"><span className="logo"><Icon n="pin" /></span>Smart Waste</div>
        <h1>Cleaner streets, handled faster.</h1>
        <p>Report waste with a photo, get the nearest driver dispatched, and follow every cleanup until it is verified.</p>
        <ul><li>Report in seconds from any phone</li><li>Smart dispatch with service deadlines</li><li>Live map of bins and complaints</li></ul>
      </section>
      <section className="auth-card"><div>
      <h2>{signup ? 'Create your account' : 'Welcome back'}</h2>
      <p className="muted">{signup ? 'Citizen accounts can report and track complaints.' : 'Log in to continue.'}</p>
      <form onSubmit={go}>
        {signup && <input placeholder="Name" required {...k('name')} />}
        <input type="email" placeholder="Email" required {...k('email')} />
        {signup && <input placeholder="Phone (optional)" {...k('phone')} />}
        <input type="password" placeholder="Password" required {...k('password')} />
        {err && <span className="err">{err}</span>}
        <button>{signup ? 'Create citizen account' : 'Log in'}</button>
        <button type="button" className="link" onClick={() => { setSignup(!signup); setErr(''); }}>
          {signup ? 'I already have an account' : 'New here? Create a citizen account'}
        </button>
      </form>
      </div></section>
    </div>
  );
}

function Report({ go }) {
  const [bins] = useGet('/bins', 'bins');
  const [f, setF] = useState({ description: '', beforeImageUrl: '', latitude: '', longitude: '', binId: '' });
  const k = (n) => ({ value: f[n], onChange: (e) => setF((p) => ({ ...p, [n]: e.target.value })) });
  const pos = (a, b) => setF((p) => ({ ...p, latitude: a.toFixed(6), longitude: b.toFixed(6) }));
  const here = () => navigator.geolocation.getCurrentPosition((p) => pos(p.coords.latitude, p.coords.longitude), () => alert('Location blocked. Click the map instead.'));
  const send = async (e) => {
    e.preventDefault();
    if (!f.latitude) return alert('Pick a location on the map first');
    try {
      await api('/complaints', { method: 'POST', body: { ...f, latitude: +f.latitude, longitude: +f.longitude, binId: f.binId || undefined } });
      go();
    } catch (x) { say(x); }
  };
  return (
    <>
      <form onSubmit={send}>
        <textarea placeholder="What is the problem?" required {...k('description')} />
        <PhotoField label="Photo link" value={f.beforeImageUrl} onChange={(v) => setF((p) => ({ ...p, beforeImageUrl: v }))} />
        <select {...k('binId')}>
          <option value="">No specific bin</option>
          {bins.map((b) => <option key={b.id} value={b.id}>{b.code} – {b.address}</option>)}
        </select>
        <div className="row">
          <input readOnly placeholder="Latitude" value={f.latitude} />
          <input readOnly placeholder="Longitude" value={f.longitude} />
          <button type="button" onClick={here}><Icon n="pin" /> Use my location</button>
        </div>
        <small>Or click the map to drop a pin.</small>
        <button>Submit complaint</button>
      </form>
      <Map bins={bins} onPick={pos} pick={f.latitude ? [+f.latitude, +f.longitude] : null} />
    </>
  );
}

function Status({ c, upd }) {
  const [s, setS] = useState(c.status);
  const [img, setImg] = useState('');
  return (
    <span className="row">
      <select value={s} onChange={(e) => setS(e.target.value)}>{CS.map((x) => <option key={x}>{x}</option>)}</select>
      {s === 'RESOLVED' && <input placeholder="After photo URL" value={img} onChange={(e) => setImg(e.target.value)} />}
      <button onClick={() => upd(c.id, { status: s, ...(img && { afterImageUrl: img }) })}>Update status</button>
    </span>
  );
}

function Assign({ c, done }) {
  const [ws] = useGet('/users?role=WORKER', 'users');
  const [pos, setPos] = useState(() => { try { return JSON.parse(localStorage.getItem('swms_pos')) || {}; } catch { return {}; } });
  const [res, setRes] = useState(null);
  const set = (id, k, v) => setPos((p) => { const q = { ...p, [id]: { ...p[id], [k]: v } }; localStorage.setItem('swms_pos', JSON.stringify(q)); return q; });
  const suggest = async () => {
    const drivers = ws.filter((w) => pos[w.id]?.latitude && pos[w.id]?.longitude).map((w) => ({ id: w.id, ...pos[w.id] }));
    if (!drivers.length) return alert('Enter coordinates for at least one driver');
    try { setRes(await api(`/logistics/suggest-driver/${c.id}`, { method: 'POST', body: { drivers } })); } catch (x) { say(x); }
  };
  const assign = async (workerId) => {
    try { await api(`/logistics/assign/${c.id}`, { method: 'POST', body: { workerId } }); done(); } catch (x) { say(x); }
  };
  return (
    <div className="panel">
      <small>Enter each driver's current coordinates to find the nearest one, or assign a driver directly.</small>
      {ws.length === 0 && <span className="muted">No drivers yet. Create one in the Users tab.</span>}
      {ws.map((w) => (
        <div className="row" key={w.id}>
          <span style={{ minWidth: 120 }}>{w.name}</span>
          <input placeholder="Latitude" size="9" defaultValue={pos[w.id]?.latitude} onChange={(e) => set(w.id, 'latitude', e.target.value)} />
          <input placeholder="Longitude" size="9" defaultValue={pos[w.id]?.longitude} onChange={(e) => set(w.id, 'longitude', e.target.value)} />
          <button onClick={() => assign(w.id)}>Assign</button>
        </div>
      ))}
      <button onClick={suggest}>Find nearest driver</button>
      {res && (
        <div>
          Nearest: <b>{res.suggestedDriver.name}</b> ({res.suggestedDriver.distanceKm} km){' '}
          <button onClick={() => assign(res.suggestedDriver.id)}>Assign nearest</button>
          <small> All: {res.nearbyDrivers.map((d) => `${d.name} ${d.distanceKm} km`).join(', ')}</small>
        </div>
      )}
    </div>
  );
}

function Complaints({ u }) {
  const [list, load, err, ready] = useGet('/complaints', 'complaints', 30000);
  const [open, setOpen] = useState(null);
  const [flt, setFlt] = useState('ALL');
  const mine = u.role === 'WORKER' ? list.filter((c) => c.assignment?.workerId === u.id) : list;
  const rows = mine.filter((c) => flt === 'ALL' || c.status === flt);
  const cnt = (s) => (s === 'ALL' ? mine.length : mine.filter((c) => c.status === s).length);
  const upd = async (id, body) => { try { await api(`/complaints/${id}/status`, { method: 'PUT', body }); load(); } catch (x) { say(x); } };
  const del = async (id) => { if (confirm('Delete this complaint?')) { try { await api('/complaints/' + id, { method: 'DELETE' }); load(); } catch (x) { say(x); } } };
  const empty = u.role === 'WORKER' ? 'No tasks here. New assignments appear automatically.' : u.role === 'CITIZEN' ? 'No complaints yet. Use Report to send one.' : 'Nothing matches this filter.';
  return (
    <>
      {err && <p className="err">{err}</p>}
      <div className="row chips">
        {['ALL', ...CS].map((s) => <button key={s} className={flt === s ? '' : 'ghost'} onClick={() => setFlt(s)}>{s.replace('_', ' ').toLowerCase()} ({cnt(s)})</button>)}
        <button className="ghost" style={{ marginLeft: 'auto' }} onClick={load}><Icon n="refresh" /> Refresh</button>
      </div>
      {!ready && <p className="muted">Loading…</p>}
      {ready && rows.length === 0 && <p className="muted">{empty}</p>}
      {rows.map((c) => (
        <div className={'card' + (overdue(c) ? ' late' : '')} key={c.id}>
          <span><b>{c.description}</b> <span className={'tag ' + c.status}>{c.status.replace('_', ' ')}</span>{overdue(c) && <span className="tag over">overdue</span>}</span>
          <Track s={c.status} />
          <small>
            {fmt(c.createdAt)}{c.bin && ` · bin ${c.bin.code}`}{c.slaDeadline && ` · due ${fmt(c.slaDeadline)}`}
            {c.aiVerified != null && ` · AI ${c.aiVerified ? 'verified' : 'not verified'} (${c.aiConfidence ?? '–'})`}
          </small>
          <span className="row">
            <a href={c.beforeImageUrl} target="_blank" rel="noreferrer"><img className="thumb" src={c.beforeImageUrl} alt="Before" /></a>
            {c.afterImageUrl && <a href={c.afterImageUrl} target="_blank" rel="noreferrer"><img className="thumb" src={c.afterImageUrl} alt="After" /></a>}
            {u.role !== 'CITIZEN' && <a className="btn ghost" href={navUrl(c)} target="_blank" rel="noreferrer"><Icon n="nav" /> Navigate</a>}
          </span>
          {u.role === 'WORKER' && <WorkerActions c={c} upd={upd} />}
          {u.role === 'ADMIN' && c.status === 'PENDING' && <button onClick={() => setOpen(open === c.id ? null : c.id)}><Icon n="users" /> Assign driver</button>}
          {u.role === 'ADMIN' && <Status c={c} upd={upd} />}
          {u.role === 'ADMIN' && <button className="x" onClick={() => del(c.id)}><Icon n="trash" /> Delete</button>}
          {open === c.id && <Assign c={c} done={() => { setOpen(null); load(); }} />}
        </div>
      ))}
    </>
  );
}

function Bins({ u }) {
  const [bins, load] = useGet('/bins', 'bins');
  const [f, setF] = useState({ code: '', address: '', latitude: '', longitude: '', capacityL: 100 });
  const k = (n) => ({ value: f[n], onChange: (e) => setF((p) => ({ ...p, [n]: e.target.value })) });
  const add = async (e) => {
    e.preventDefault();
    try { await api('/bins', { method: 'POST', body: { ...f, latitude: +f.latitude, longitude: +f.longitude, capacityL: +f.capacityL } }); setF((p) => ({ ...p, code: '', address: '' })); load(); } catch (x) { say(x); }
  };
  const put = async (id, status) => { try { await api('/bins/' + id, { method: 'PUT', body: { status } }); load(); } catch (x) { say(x); } };
  const del = async (id) => { if (confirm('Delete this bin?')) { try { await api('/bins/' + id, { method: 'DELETE' }); load(); } catch (x) { say(x); } } };
  const admin = u.role === 'ADMIN';
  return (
    <>
      {admin && (
        <form onSubmit={add}>
          <b>Add a bin</b>
          <input placeholder="Code, e.g. BIN-001" required {...k('code')} />
          <input placeholder="Address" required {...k('address')} />
          <div className="row">
            <input placeholder="Latitude" required {...k('latitude')} />
            <input placeholder="Longitude" required {...k('longitude')} />
            <input type="number" placeholder="Capacity (L)" {...k('capacityL')} />
          </div>
          <small>Click the map to fill in the coordinates.</small>
          <button>Add bin</button>
        </form>
      )}
      <Map bins={bins} onPick={admin ? (a, b) => setF((p) => ({ ...p, latitude: a.toFixed(6), longitude: b.toFixed(6) })) : undefined} />
      {bins.map((b) => (
        <div className="card" key={b.id}>
          <span><b>{b.code}</b> <small>{b.address} · {b.capacityL} L</small></span>
          <span className="row">
            <select value={b.status} onChange={(e) => put(b.id, e.target.value)}>{BS.map((s) => <option key={s}>{s}</option>)}</select>
            {admin && <button className="x" onClick={() => del(b.id)}><Icon n="trash" /> Delete</button>}
          </span>
        </div>
      ))}
    </>
  );
}

function Users() {
  const [us, load] = useGet('/users', 'users');
  const [f, setF] = useState({ name: '', email: '', password: '', role: 'WORKER' });
  const k = (n) => ({ value: f[n], onChange: (e) => setF((p) => ({ ...p, [n]: e.target.value })) });
  const add = async (e) => {
    e.preventDefault();
    try { await api('/users', { method: 'POST', body: f }); setF({ name: '', email: '', password: '', role: f.role }); load(); } catch (x) { say(x); }
  };
  const del = async (id) => { if (confirm('Delete this user?')) { try { await api('/users/' + id, { method: 'DELETE' }); load(); } catch (x) { say(x); } } };
  return (
    <>
      <form onSubmit={add}>
        <b>Create a driver or admin</b>
        <input placeholder="Name" required {...k('name')} />
        <input type="email" placeholder="Email" required {...k('email')} />
        <input type="password" placeholder="Password" required {...k('password')} />
        <select {...k('role')}><option value="WORKER">DRIVER</option><option value="ADMIN">ADMIN</option></select>
        <button>Create user</button>
      </form>
      {us.map((x) => (
        <div className="card" key={x.id}>
          <span><b>{x.name}</b> <small>{x.email} · {label(x.role)}</small></span>
          <button className="x" onClick={() => del(x.id)}><Icon n="trash" /> Delete</button>
        </div>
      ))}
    </>
  );
}

function MapTab() {
  const [bins] = useGet('/bins', 'bins');
  const [cs] = useGet('/complaints', 'complaints');
  return (
    <>
      <Map bins={bins} complaints={cs.filter((c) => c.status !== 'RESOLVED')} />
      <small>Filled circles are bins (green is empty, red is overflowing). Red rings are open complaints.</small>
    </>
  );
}



const IC = {
  dash: '<rect x="3" y="3" width="7" height="9"/><rect x="14" y="3" width="7" height="5"/><rect x="14" y="12" width="7" height="9"/><rect x="3" y="16" width="7" height="5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  users: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 12 0v1M17 4a4 4 0 0 1 0 8M22 21v-1a6 6 0 0 0-4-5.6"/>',
  map: '<path d="M9 3 3 5v16l6-2 6 2 6-2V3l-6 2-6-2zM9 3v16M15 5v16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  refresh: '<path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8M3 21v-5h5M21 3v5h-5"/>',
  nav: '<path d="M3 11l19-9-9 19-2-8-8-2z"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
};
const Icon = ({ n }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: IC[n] }} />;
const TI = { Dashboard: 'dash', Complaints: 'list', 'My complaints': 'list', 'My tasks': 'list', Report: 'plus', Bins: 'trash', Users: 'users', Map: 'map' };
const SUB = { Dashboard: 'Live overview of complaints, deadlines and bins.', Complaints: 'Review, assign and close citizen reports.', 'My complaints': 'Track the reports you submitted.', 'My tasks': 'Your assigned cleanups: start, finish and attach a photo.', Report: 'Spotted waste? Tell us where and add a photo.', Bins: 'Monitor bins and update their fill status.', Users: 'Add drivers and admins to your team.', Map: 'Bins and open complaints on the map.' };

const FLOW = ['PENDING', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED'];
const overdue = (c) => c.slaDeadline && !['RESOLVED', 'REJECTED'].includes(c.status) && new Date(c.slaDeadline) < new Date();
const navUrl = (c) => `https://www.google.com/maps/dir/?api=1&destination=${c.latitude},${c.longitude}`;

function Track({ s }) {
  if (s === 'REJECTED') return <small className="err">Rejected: the photo check did not confirm the problem.</small>;
  const i = FLOW.indexOf(s);
  return <div className="track">{FLOW.map((x, n) => <span key={x} className={n <= i ? 'done' : ''}>{x.replace('_', ' ').toLowerCase()}</span>)}</div>;
}

function PhotoField({ value, onChange, label }) {
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setBusy(true);
    try { onChange(await uploadImage(file)); } catch (x) { say(x); } finally { setBusy(false); }
  };
  return (
    <div className="row">
      {canUpload && <input type="file" accept="image/*" capture="environment" onChange={pick} />}
      <input placeholder={canUpload ? 'or paste a photo link' : label} value={value} onChange={(e) => onChange(e.target.value)} required />
      {busy && <small>Uploading…</small>}
      {value && <img className="thumb" src={value} alt="" />}
    </div>
  );
}

function WorkerActions({ c, upd }) {
  const [img, setImg] = useState('');
  if (c.status === 'ASSIGNED') return <button onClick={() => upd(c.id, { status: 'IN_PROGRESS' })}>Start work</button>;
  if (c.status !== 'IN_PROGRESS') return null;
  return (
    <div className="panel">
      <small>Take an after photo to close this task.</small>
      <PhotoField label="After photo link" value={img} onChange={setImg} />
      <button onClick={() => (img ? upd(c.id, { status: 'RESOLVED', afterImageUrl: img }) : alert('Add an after photo first'))}>Mark resolved</button>
    </div>
  );
}

function Dashboard() {
  const [cs] = useGet('/complaints', 'complaints', 30000);
  const [bins] = useGet('/bins', 'bins', 30000);
  const n = (s) => cs.filter((c) => c.status === s).length;
  const late = cs.filter(overdue);
  const need = bins.filter((b) => ['FULL', 'OVERFLOW', 'DAMAGED'].includes(b.status));
  const tiles = [['Pending', n('PENDING')], ['In progress', n('ASSIGNED') + n('IN_PROGRESS')], ['Resolved', n('RESOLVED')], ['Overdue', late.length], ['Bins needing attention', need.length]];
  return (
    <>
      <div className="tiles">{tiles.map(([l, v]) => <div className="tile" key={l}><b>{v}</b><small>{l}</small></div>)}</div>
      {late.length > 0 && <div className="card late"><b>Past their deadline</b>{late.map((c) => <small key={c.id}>{c.description.slice(0, 70)} · due {fmt(c.slaDeadline)}</small>)}</div>}
      {need.length > 0 && <div className="card"><b>Bins to collect</b>{need.map((b) => <small key={b.id}>{b.code} · {b.address} · {b.status}</small>)}</div>}
      <Map bins={bins} complaints={cs.filter((c) => c.status !== 'RESOLVED')} />
    </>
  );
}

function Bell() {
  const [ns, load, err] = useGet('/notifications', 'notifications', 20000);
  const [open, setOpen] = useState(false);
  if (err) return null;
  const unread = ns.filter((x) => !x.isRead).length;
  const toggle = async () => {
    setOpen(!open);
    if (!open && unread) { try { await api('/notifications/read-all', { method: 'PUT' }); load(); } catch (x) { say(x); } }
  };
  return (
    <span className="bell">
      <button className="ghost" onClick={toggle}><Icon n="bell" />{unread > 0 ? unread : ''}</button>
      {open && <div className="drop">{ns.length === 0 ? <small>No notifications yet.</small> : ns.slice(0, 8).map((x) => <div key={x.id}><small>{fmt(x.createdAt)}</small><br />{x.message}</div>)}</div>}
    </span>
  );
}

const TABS = { CITIZEN: ['Report', 'My complaints', 'Map'], ADMIN: ['Dashboard', 'Complaints', 'Bins', 'Users', 'Map'], WORKER: ['My tasks', 'Bins', 'Map'] };

function Footer({ tabs, go }) {
  return (
    <footer>
      <div className="fw">
        <div><b>Smart Waste Management</b><p>Cleaner streets through faster reporting, smarter dispatch and accountable cleanup.</p></div>
        <div><b>Quick links</b>{tabs.map((t) => <button key={t} className="link" onClick={() => go(t)}>{t}</button>)}</div>
        <div><b>How it works</b><p>Report, assign, clean, verify. Every step is tracked.</p></div>
      </div>
      <small>© {new Date().getFullYear()} Smart Waste Management System. Built for cleaner cities.</small>
    </footer>
  );
}

function Shell({ u, out }) {
  const t = TABS[u.role];
  const [tab, setTab] = useState(t[0]);
  const go = (x) => { setTab(x); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  return (
    <>
      <header>
        <div className="brand"><span className="logo"><Icon n="pin" /></span>Smart Waste</div>
        <Bell />
        <div className="who"><b>{u.name}</b><small>{label(u.role).toLowerCase()}</small></div>
        <button className="ghost" onClick={out}><Icon n="out" /> Log out</button>
      </header>
      <nav>{t.map((x) => <button key={x} className={x === tab ? 'on' : ''} onClick={() => go(x)}><Icon n={TI[x]} />{x}</button>)}</nav>
      <main>
        <div className="ph"><h2>{tab}</h2><p>{SUB[tab]}</p></div>
        {tab === 'Report' ? <Report go={() => go('My complaints')} />
          : tab === 'Dashboard' ? <Dashboard />
          : tab === 'Bins' ? <Bins u={u} />
          : tab === 'Users' ? <Users />
          : tab === 'Map' ? <MapTab />
          : <Complaints u={u} />}
      </main>
      <Footer tabs={t} go={go} />
    </>
  );
}

function AppInner() {
  const [u, setU] = useState(() => { try { const x = JSON.parse(localStorage.getItem('swms_user')); return TABS[x?.role] ? x : null; } catch { return null; } });
  const out = () => { localStorage.removeItem('swms_user'); localStorage.removeItem('swms_token'); setU(null); };
  if (!u) return <Auth onAuth={(t, x) => { localStorage.setItem('swms_token', t); localStorage.setItem('swms_user', JSON.stringify(x)); setU(x); }} />;
  return <Shell u={u} out={out} />;
}

class Boundary extends Component {
  state = { e: null };
  static getDerivedStateFromError(e) { return { e }; }
  render() {
    if (!this.state.e) return this.props.children;
    return (
      <main>
        <h2>Something went wrong</h2>
        <pre>{String(this.state.e.stack || this.state.e)}</pre>
        <button onClick={() => { localStorage.removeItem('swms_user'); localStorage.removeItem('swms_token'); location.reload(); }}>Reset and reload</button>
      </main>
    );
  }
}

export default function App() { return <Boundary><AppInner /></Boundary>; }
