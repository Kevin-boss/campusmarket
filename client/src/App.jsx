import { useEffect, useMemo, useState } from 'react';

const money = (value) => new Intl.NumberFormat('fr-CM', { style: 'currency', currency: 'XAF', maximumFractionDigits: 0 }).format(value);
async function api(path, options = {}) {
  const response = await fetch(`/api/v1${path}`, { credentials: 'include', headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) { const error = new Error(payload?.message || 'Something went wrong.'); error.status = response.status; throw error; }
  return payload;
}

function Logo() { return <div className="brand"><span className="brand-mark" aria-hidden="true">⌖</span><span>Campus Market</span></div>; }
function Status({ children, tone = 'neutral' }) { return <div className={`status status-${tone}`} role="status">{children}</div>; }

export default function App() {
  const [user, setUser] = useState(null);
  const [csrf, setCsrf] = useState('');
  const [listings, setListings] = useState([]);
  const [meta, setMeta] = useState({ categories: [] });
  const [query, setQuery] = useState({ q: '', category: '' });
  const [view, setView] = useState('home');
  const [orders, setOrders] = useState([]);
  const [notice, setNotice] = useState(null);
  const [loading, setLoading] = useState(true);

  const requestHeaders = useMemo(() => csrf ? { 'X-CSRF-Token': csrf } : {}, [csrf]);
  const loadListings = async () => {
    const params = new URLSearchParams({ q: query.q, category: query.category });
    const result = await api(`/listings?${params}`);
    setListings(result.data); setMeta(result.meta);
  };

  useEffect(() => {
    (async () => {
      try { const token = await api('/auth/csrf'); setCsrf(token.csrfToken); } catch (error) { setNotice({ tone: 'error', text: error.message }); }
      try { const session = await api('/auth/me'); setUser(session.data); } catch { /* guest */ }
      try { await loadListings(); } catch (error) { setNotice({ tone: 'error', text: error.message }); }
      setLoading(false);
    })();
  }, []);
  useEffect(() => { if (!loading) loadListings().catch((error) => setNotice({ tone: 'error', text: error.message })); }, [query.q, query.category]);
  useEffect(() => { if (view === 'orders' && user) api('/orders').then((result) => setOrders(result.data)).catch((error) => setNotice({ tone: 'error', text: error.message })); }, [view, user]);

  const login = async (event) => {
    event.preventDefault(); setNotice(null);
    const form = new FormData(event.currentTarget);
    try { const result = await api('/auth/login', { method: 'POST', headers: requestHeaders, body: JSON.stringify({ email: form.get('email'), password: form.get('password') }) }); setUser(result.data); setView('home'); setNotice({ tone: 'success', text: 'You are signed in.' }); }
    catch (error) { setNotice({ tone: 'error', text: error.message }); }
  };
  const logout = async () => { await api('/auth/logout', { method: 'POST', headers: requestHeaders }).catch(() => null); setUser(null); setView('home'); setNotice({ tone: 'success', text: 'You are signed out.' }); };
  const placeOrder = async (listingId) => {
    if (!user) return setView('login');
    try { const result = await api('/orders', { method: 'POST', headers: requestHeaders, body: JSON.stringify({ listingId, quantity: 1 }) }); setNotice({ tone: 'success', text: `Order reserved for ${money(result.data.amountXaf)}.` }); setView('orders'); }
    catch (error) { setNotice({ tone: 'error', text: error.message }); }
  };
  const pay = async (orderId) => {
    try { const result = await api(`/orders/${orderId}/pay`, { method: 'POST', headers: requestHeaders }); setUser(result.data.user); setOrders((items) => items.map((item) => item.id === orderId ? result.data.order : item)); setNotice({ tone: 'success', text: 'Payment confirmed from your XAF wallet.' }); }
    catch (error) { setNotice({ tone: 'error', text: error.message }); }
  };

  return <div className="app-shell">
    <header className="topbar"><button className="logo-button" onClick={() => setView('home')}><Logo /></button><nav aria-label="Main navigation"><button className={view === 'home' ? 'nav-active' : ''} onClick={() => setView('home')}>Browse</button>{user && <button className={view === 'orders' ? 'nav-active' : ''} onClick={() => setView('orders')}>Your orders</button>}{user?.role === 'seller' || user?.role === 'admin' ? <button className={view === 'sell' ? 'nav-active' : ''} onClick={() => setView('sell')}>Sell an item</button> : null}</nav><div className="account-area">{user ? <><button className="wallet-pill" onClick={() => setView('profile')}>{money(user.walletBalanceXaf)}</button><button className="avatar" onClick={() => setView('profile')} aria-label="Open profile">{user.name.slice(0, 1)}</button></> : <button className="button button-dark compact" onClick={() => setView('login')}>Sign in</button>}</div></header>
    <main>{notice && <Status tone={notice.tone}>{notice.text}<button className="dismiss" onClick={() => setNotice(null)} aria-label="Dismiss">×</button></Status>}{view === 'login' && <Login onSubmit={login} onBack={() => setView('home')} />}{view === 'sell' && user && <Sell csrf={csrf} onCreated={(item) => { setListings((items) => [item, ...items]); setView('home'); setNotice({ tone: 'success', text: 'Your listing is live.' }); }} />}{view === 'orders' && user && <Orders orders={orders} onPay={pay} />}{view === 'profile' && user && <Profile user={user} csrf={csrf} onSaved={setUser} />}{(view === 'home' || !user && view !== 'login') && <><section className="hero"><div><div className="eyebrow">THE STUDENT MARKETPLACE <span className="eyebrow-dot" /></div><h1>Find the useful<br /><em>stuff</em> nearby.</h1><p>Secondhand finds, shared knowledge, and the little things that make campus life work.</p><div className="hero-actions"><button className="button button-lime" onClick={() => document.getElementById('market').scrollIntoView({ behavior: 'smooth' })}>Explore listings <span>↗</span></button><span className="trust-note">Protected checkout<br /><strong>priced in XAF</strong></span></div></div><div className="hero-note"><span className="pin">⌖</span><span><strong>Campus first.</strong><br />Built for the things<br />you actually need.</span></div></section><section className="market-section" id="market"><div className="section-heading"><div><span className="eyebrow">FRESH ON THE BOARD</span><h2>Worth a closer look.</h2></div><span className="listing-count">{meta.total ?? listings.length} listings</span></div><div className="filters"><label className="search"><span>⌕</span><input value={query.q} onChange={(event) => setQuery({ ...query, q: event.target.value })} placeholder="Search the market" aria-label="Search listings" /></label><div className="category-tabs"><button className={!query.category ? 'selected' : ''} onClick={() => setQuery({ ...query, category: '' })}>All</button>{(meta.categories || []).map((category) => <button key={category} className={query.category === category ? 'selected' : ''} onClick={() => setQuery({ ...query, category })}>{category}</button>)}</div></div>{loading ? <div className="loading">Loading the board…</div> : <div className="listing-grid">{listings.map((item, index) => <ListingCard key={item.id} item={item} featured={index === 0} onOrder={placeOrder} />)}{!listings.length && <div className="empty-state">No listings match that search. Try another phrase.</div>}</div>}</section></>}</main>
    <footer><Logo /><span>Safe exchange for campus life.</span><span className="footer-right">XAF only · Secure by design</span></footer>
    {user && <button className="logout-fab" onClick={logout}>Sign out</button>}
  </div>;
}

function ListingCard({ item, featured, onOrder }) { return <article className={`listing-card ${featured ? 'featured' : ''}`}><div className="card-top"><span className="category-label">{item.category}</span><span className="stock-label">{item.stock} left</span></div><div className="product-visual"><span className="product-glyph">{item.category === 'Books' ? '▤' : item.category === 'Furniture' ? '⌂' : item.category === 'Accessories' ? '◌' : '⊞'}</span><span className="visual-tag">{featured ? 'JUST IN' : 'CAMPUS PICK'}</span></div><div className="card-body"><h3>{item.title}</h3><p>{item.description}</p><div className="card-bottom"><strong>{money(item.priceXaf)}</strong><button className="round-arrow" onClick={() => onOrder(item.id)} aria-label={`Reserve ${item.title}`}>↗</button></div></div></article>; }
function Login({ onSubmit, onBack }) { return <section className="form-page"><button className="back-link" onClick={onBack}>← Back to market</button><div className="form-card"><span className="eyebrow">YOUR CAMPUS ID</span><h1>Good to see you.</h1><p>Sign in to reserve listings, check out, and keep track of your orders.</p><form onSubmit={onSubmit}><label>Email<input name="email" type="email" autoComplete="username" placeholder="you@campus.cm" required /></label><label>Password<input name="password" type="password" autoComplete="current-password" placeholder="12+ characters" required /></label><button className="button button-dark" type="submit">Sign in <span>↗</span></button></form><div className="demo-note"><strong>Demo accounts</strong><br />student@campus.cm · CampusDemo!2026<br />seller@campus.cm · CampusDemo!2026</div></div></section>; }
function Sell({ csrf, onCreated }) { const submit = async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); try { const result = await api('/listings', { method: 'POST', headers: { 'X-CSRF-Token': csrf }, body: JSON.stringify({ title: form.get('title'), description: form.get('description'), category: form.get('category'), priceXaf: Number(form.get('priceXaf')), stock: Number(form.get('stock')) }) }); onCreated(result.data); } catch (error) { alert(error.message); } }; return <section className="form-page"><div className="form-card wide"><span className="eyebrow">PUT IT ON THE BOARD</span><h1>Sell something useful.</h1><p>Keep the details clear. Buyers deserve a precise listing.</p><form onSubmit={submit} className="two-col"><label>Title<input name="title" maxLength="120" required placeholder="e.g. Intro to Economics notes" /></label><label>Category<select name="category" defaultValue="Study tools"><option>Study tools</option><option>Books</option><option>Furniture</option><option>Accessories</option><option>Housing</option><option>Other</option></select></label><label className="full">Description<textarea name="description" maxLength="1000" required placeholder="What should a buyer know?" /></label><label>Price (XAF)<input name="priceXaf" type="number" min="100" max="5000000" step="1" required /></label><label>Available quantity<input name="stock" type="number" min="1" max="100" step="1" defaultValue="1" required /></label><button className="button button-dark full" type="submit">Publish listing <span>↗</span></button></form></div></section>; }
function Orders({ orders, onPay }) { return <section className="content-page"><div className="section-heading"><div><span className="eyebrow">YOUR BOARD</span><h1>Orders & checkout.</h1></div><span className="listing-count">{orders.length} orders</span></div>{orders.length ? <div className="orders-list">{orders.map((order) => <div className="order-row" key={order.id}><div><span className="category-label">{order.status}</span><h3>{order.listingTitle}</h3><span>Qty {order.quantity} · {money(order.amountXaf)}</span></div><div>{order.status === 'pending' ? <button className="button button-lime compact" onClick={() => onPay(order.id)}>Pay securely</button> : <span className="paid-mark">Paid ✓</span>}</div></div>)}</div> : <div className="empty-state">No orders yet. Browse the board and reserve something useful.</div>}</section>; }
function Profile({ user, csrf, onSaved }) { const submit = async (event) => { event.preventDefault(); const form = new FormData(event.currentTarget); try { const result = await api('/me', { method: 'PATCH', headers: { 'X-CSRF-Token': csrf }, body: JSON.stringify({ name: form.get('name'), phone: form.get('phone') }) }); onSaved(result.data); alert('Profile saved.'); } catch (error) { alert(error.message); } }; return <section className="form-page"><div className="form-card"><span className="eyebrow">YOUR DETAILS</span><h1>{user.name}</h1><p>{user.email} · {user.role}</p><div className="profile-balance">Wallet balance <strong>{money(user.walletBalanceXaf)}</strong></div><form onSubmit={submit}><label>Name<input name="name" defaultValue={user.name} maxLength="80" required /></label><label>Phone <span className="muted">(encrypted at rest)</span><input name="phone" defaultValue={user.phone || ''} /></label><button className="button button-dark" type="submit">Save profile</button></form></div></section>; }
