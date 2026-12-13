import { pool, tx, HttpError } from './db.js';

// Mục 2: KHÔNG an toàn (read - check - write)
export async function buyUnsafe(productId, userId) {
  const { rows } = await pool.query('SELECT stock FROM products WHERE id = $1', [productId]);
  if (!rows[0] || rows[0].stock <= 0) throw new HttpError(409, 'Hết hàng');
  await pool.query('UPDATE products SET stock = $1 WHERE id = $2', [rows[0].stock - 1, productId]);
  await pool.query('INSERT INTO orders (product_id, user_id) VALUES ($1, $2)', [productId, userId]);
}

// Mục 3: atomic update trong transaction
export function buy(productId, userId) {
  return tx(async (db) => {
    const { rowCount } = await db.query(
      'UPDATE products SET stock = stock - 1 WHERE id = $1 AND stock > 0', [productId]);
    if (rowCount === 0) throw new HttpError(409, 'Hết hàng hoặc không có sản phẩm');
    const { rows } = await db.query(
      'INSERT INTO orders (product_id, user_id) VALUES ($1, $2) RETURNING *', [productId, userId]);
    return rows[0];
  });
}

// Mục 4: chuyển tiền, khóa theo thứ tự id
export function transfer(fromId, toId, amount) {
  if (!Number.isInteger(amount) || amount <= 0) throw new HttpError(400, 'amount không hợp lệ');
  if (fromId === toId) throw new HttpError(400, 'Hai tài khoản phải khác nhau');
  return tx(async (db) => {
    const { rows } = await db.query(
      'SELECT id, balance FROM accounts WHERE id IN ($1, $2) ORDER BY id FOR UPDATE', [fromId, toId]);
    if (rows.length !== 2) throw new HttpError(404, 'Không tìm thấy tài khoản');
    if (rows.find((a) => a.id === fromId).balance < amount) throw new HttpError(409, 'Không đủ số dư');
    await db.query('UPDATE accounts SET balance = balance - $1 WHERE id = $2', [amount, fromId]);
    await db.query('UPDATE accounts SET balance = balance + $1 WHERE id = $2', [amount, toId]);
  });
}

// Mục 5: khóa lạc quan
export async function updateTitle(postId, title, version) {
  const { rows } = await pool.query(
    `UPDATE posts SET title = $1, version = version + 1
     WHERE id = $2 AND version = $3 RETURNING *`, [title, postId, version]);
  if (rows[0]) return rows[0];
  const found = await pool.query('SELECT 1 FROM posts WHERE id = $1', [postId]);
  if (found.rowCount === 0) throw new HttpError(404, 'Không tìm thấy bài viết');
  throw new HttpError(409, 'Xung đột: bài viết đã được người khác sửa');
}
