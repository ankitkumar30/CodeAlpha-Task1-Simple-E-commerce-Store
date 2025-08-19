
async function fetchCart() {
  const res = await fetch('/api/cart');
  return res.json();
}
function formatINR(cents){ return '₹ ' + (cents/100).toFixed(2); }

async function addToCart(id) {
  const res = await fetch('/api/cart/add', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ productId:id, quantity:1 }) });
  const json = await res.json();
  if (!res.ok) alert(json.error || 'Could not add');
  refreshCartBadge();
}

async function clearCart() {
  await fetch('/api/cart/clear', { method:'POST' });
  refreshCartUI();
  refreshCartBadge();
}

async function removeFromCart(id) {
  await fetch('/api/cart/remove', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ productId:id }) });
  refreshCartUI();
  refreshCartBadge();
}

async function refreshCartBadge() {
  const cart = await fetchCart();
  const count = cart.reduce((n,i)=>n+i.quantity,0);
  const el = document.getElementById('cartCount');
  if (el) el.textContent = count;
}
async function refreshMe() {
  const res = await fetch('/api/me'); const { user } = await res.json();
  const link = document.getElementById('meLink');
  if (link) link.textContent = user ? `Hi, ${user.name}` : 'Login';
}

async function refreshCartUI() {
  const cartEl = document.getElementById('cart');
  if (!cartEl) return;
  const cart = await fetchCart();
  if (!cart.length) { cartEl.innerHTML = '<p>Your cart is empty.</p>'; refreshCartBadge(); return; }
  const rows = cart.map(i => `
    <div class="card" style="display:flex;align-items:center;justify-content:space-between">
      <div><strong>${i.name}</strong><div>${formatINR(i.price_cents)} × ${i.quantity}</div></div>
      <div><button onclick="removeFromCart(${i.productId})">Remove</button></div>
    </div>`).join('');
  const total = cart.reduce((s,i)=>s+i.price_cents*i.quantity,0);
  cartEl.innerHTML = rows + `<div class="card"><strong>Total:</strong> ${formatINR(total)}</div>`;
  refreshCartBadge();
}

async function checkout() {
  const res = await fetch('/api/checkout', { method:'POST' });
  const json = await res.json();
  if (!res.ok) { alert(json.error || 'Please login to checkout'); location.href='/login.html'; return; }
  alert('Order placed! ID: ' + json.orderId);
  location.href = '/';
}

refreshCartBadge();
refreshMe();
