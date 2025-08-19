
const db = require('./db');
const bcrypt = require('bcryptjs');

function run(query, params=[]) {
  return new Promise((resolve, reject) => {
    db.run(query, params, function(err) {
      if (err) reject(err); else resolve(this);
    });
  });
}

function get(query, params=[]) {
  return new Promise((resolve, reject) => {
    db.get(query, params, function(err, row) {
      if (err) reject(err); else resolve(row);
    });
  });
}

(async () => {
  try {
    const products = [
      ['Wireless Mouse', 'Ergonomic 2.4G mouse with silent clicks', 1299, 'mouse.jpg'],
      ['Mechanical Keyboard', 'RGB backlit blue-switch keyboard', 4999, 'keyboard.jpg'],
      ['Noise-cancelling Headphones', 'Over-ear ANC headphones', 8999, 'headphones.jpg'],
      ['USB-C Charger', '65W fast charger with cable', 2499, 'charger.jpg']
    ];

    for (const p of products) {
      await run('INSERT INTO products (name, description, price_cents, image) VALUES (?, ?, ?, ?)', p);
    }
    const passwordHash = bcrypt.hashSync('demo1234', 10);
    await run('INSERT OR IGNORE INTO users (name, email, password_hash) VALUES (?, ?, ?)', ['Demo User', 'demo@example.com', passwordHash]);

    console.log('Seed complete. Added sample products and demo user: demo@example.com / demo1234');
    process.exit(0);
  } catch (e) {
    console.error('Seed error:', e);
    process.exit(1);
  }
})();
