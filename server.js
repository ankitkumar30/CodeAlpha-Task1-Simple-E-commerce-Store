
const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const bcrypt = require('bcryptjs');
const db = require('./db');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

app.use(session({
  secret: process.env.SESSION_SECRET || 'dev-secret-12345',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 2 } // 2 hours
}));

app.use(express.static(path.join(__dirname, 'public')));

// Utility helpers returning promises
function all(query, params = []) {
  return new Promise((resolve, reject) => {
    db.all(query, params, (err, rows) => err ? reject(err) : resolve(rows));
  });
}
function get(query, params = []) {
  return new Promise((resolve, reject) => {
    db.get(query, params, (err, row) => err ? reject(err) : resolve(row));
  });
}
function run(query, params = []) {
  return new Promise((resolve, reject) => {
    db.run(query, params, function(err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

// Middleware for auth
function requireAuth(req, res, next) {
  if (req.session.user) return next();
  res.status(401).json({ error: 'Not authenticated' });
}

// --- Auth Routes ---
app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Missing fields' });
  try {
    const hash = bcrypt.hashSync(password, 10);
    await run('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)', [name, email, hash]);
    res.json({ message: 'Registered successfully' });
  } catch (e) {
    res.status(400).json({ error: 'Email may already be in use', details: e.message });
  }
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await get('SELECT * FROM users WHERE email = ?', [email]);
  if (!user) return res.status(401).json({ error: 'Invalid credentials' });
  const ok = bcrypt.compareSync(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: 'Invalid credentials' });
  req.session.user = { id: user.id, name: user.name, email: user.email };
  res.json({ message: 'Logged in', user: req.session.user });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ message: 'Logged out' }));
});

app.get('/api/me', (req, res) => {
  res.json({ user: req.session.user || null });
});

// --- Product Routes ---
app.get('/api/products', async (req, res) => {
  const products = await all('SELECT * FROM products');
  res.json(products);
});

app.get('/api/products/:id', async (req, res) => {
  const p = await get('SELECT * FROM products WHERE id = ?', [req.params.id]);
  if (!p) return res.status(404).json({ error: 'Not found' });
  res.json(p);
});

// --- Cart in Session ---
app.get('/api/cart', (req, res) => {
  res.json(req.session.cart || []);
});

app.post('/api/cart/add', async (req, res) => {
  const { productId, quantity } = req.body;
  const p = await get('SELECT * FROM products WHERE id = ?', [productId]);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const qty = Math.max(parseInt(quantity || 1), 1);
  req.session.cart = req.session.cart || [];
  const existing = req.session.cart.find(i => i.productId === p.id);
  if (existing) existing.quantity += qty;
  else req.session.cart.push({ productId: p.id, name: p.name, price_cents: p.price_cents, quantity: qty });
  res.json({ message: 'Added to cart', cart: req.session.cart });
});

app.post('/api/cart/remove', (req, res) => {
  const { productId } = req.body;
  req.session.cart = (req.session.cart || []).filter(i => i.productId !== parseInt(productId));
  res.json({ message: 'Removed', cart: req.session.cart });
});

app.post('/api/cart/clear', (req, res) => {
  req.session.cart = [];
  res.json({ message: 'Cleared' });
});

// --- Checkout / Order processing ---
app.post('/api/checkout', requireAuth, async (req, res) => {
  const cart = req.session.cart || [];
  if (!cart.length) return res.status(400).json({ error: 'Cart empty' });
  const total = cart.reduce((sum, i) => sum + i.price_cents * i.quantity, 0);
  try {
    const orderResult = await run('INSERT INTO orders (user_id, total_cents, status) VALUES (?, ?, ?)', [req.session.user.id, total, 'PLACED']);
    const orderId = orderResult.lastID;
    for (const i of cart) {
      await run('INSERT INTO order_items (order_id, product_id, quantity, price_cents) VALUES (?, ?, ?, ?)', [orderId, i.productId, i.quantity, i.price_cents]);
    }
    req.session.cart = [];
    res.json({ message: 'Order placed', orderId });
  } catch (e) {
    res.status(500).json({ error: 'Order failed', details: e.message });
  }
});

// --- Basic pages (served from /public) ---
app.get('/product.html', (req, res) => res.sendFile(path.join(__dirname, 'public/product.html')));
app.get('/cart.html', (req, res) => res.sendFile(path.join(__dirname, 'public/cart.html')));
app.get('/login.html', (req, res) => res.sendFile(path.join(__dirname, 'public/login.html')));
app.get('/register.html', (req, res) => res.sendFile(path.join(__dirname, 'public/register.html')));

app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
