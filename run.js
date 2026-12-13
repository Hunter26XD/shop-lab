import { readFile } from 'node:fs/promises';
import { pool } from './db.js';
import { buyUnsafe, buy, transfer, updateTitle } from './shop.js';

const reset = async () => pool.query(await readFile(new URL('./schema.sql', import.meta.url), 'utf8'));
const stock = async () => (await pool.query('SELECT stock FROM products WHERE id = 1')).rows[0].stock;
const orders = async () => (await pool.query('SELECT count(*)::int AS n FROM orders')).rows[0].n;

async function testBuy(label, fn) {
  await reset();
  console.log(`\n== ${label} ==`);
  console.log(`Trước: stock=${await stock()}, orders=${await orders()}`);
  const results = await Promise.allSettled(Array.from({ length: 20 }, (_, i) => fn(1, i + 1)));
  const ok = results.filter((r) => r.status === 'fulfilled').length;
  console.log(`Sau:   stock=${await stock()}, orders=${await orders()} (thành công ${ok}, lỗi ${20 - ok})`);
}

try {
  await testBuy('Mục 2: chưa an toàn', buyUnsafe);
  await testBuy('Mục 3: atomic update + transaction', buy);

  console.log('\n== Mục 4: 100 lần chuyển tiền ngược chiều song song ==');
  const results = await Promise.allSettled(Array.from({ length: 100 }, (_, i) =>
    i % 2 ? transfer(1, 2, 10) : transfer(2, 1, 10)));
  console.log('Số lỗi:', results.filter((r) => r.status === 'rejected').length);
  console.table((await pool.query('SELECT * FROM accounts ORDER BY id')).rows);

  console.log('\n== Mục 5: hai người cùng sửa version 1 ==');
  const edits = await Promise.allSettled([updateTitle(1, 'Sửa bởi A', 1), updateTitle(1, 'Sửa bởi B', 1)]);
  for (const r of edits) {
    console.log(r.status === 'fulfilled'
      ? `200 title="${r.value.title}" version=${r.value.version}`
      : `${r.reason.status} ${r.reason.message}`);
  }
} finally {
  await pool.end();
}
