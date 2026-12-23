const express = require('express');
const { Pool } = require('pg');

const app = express();
app.use(express.json());

const db = new Pool({
  host: process.env.DB_HOST || 'db',
  user: 'postgres',
  password: process.env.DB_PASSWORD,
  database: 'bhavdb',
});

const cols = 'id, item, rate, party, bhav_date::text';
const valid = (b) => b && b.item && b.party && Number(b.rate) > 0;

app.get('/api/health', async (req, res) => {
  await db.query('SELECT 1');
  res.json({ status: 'ok' });
});

app.get('/api/bhav', async (req, res) => {
  const { rows } = await db.query(
    `SELECT ${cols} FROM bhav WHERE ($1::text IS NULL OR item ILIKE $1)
     ORDER BY bhav.bhav_date DESC, id DESC`,
    [req.query.item || null]
  );
  res.json(rows);
});

app.post('/api/bhav', async (req, res) => {
  if (!valid(req.body)) return res.status(400).json({ error: 'item, rate, party chahiye' });
  const { item, rate, party, bhav_date } = req.body;
  const { rows } = await db.query(
    `INSERT INTO bhav (item, rate, party, bhav_date)
     VALUES ($1, $2, $3, COALESCE($4, CURRENT_DATE)) RETURNING ${cols}`,
    [item, rate, party, bhav_date || null]
  );
  res.status(201).json(rows[0]);
});

app.put('/api/bhav/:id', async (req, res) => {
  if (!valid(req.body)) return res.status(400).json({ error: 'item, rate, party chahiye' });
  const { item, rate, party, bhav_date } = req.body;
  const { rows } = await db.query(
    `UPDATE bhav SET item=$1, rate=$2, party=$3, bhav_date=COALESCE($4, bhav_date)
     WHERE id=$5 RETURNING ${cols}`,
    [item, rate, party, bhav_date || null, req.params.id]
  );
  if (!rows.length) return res.status(404).json({ error: 'nahi mila' });
  res.json(rows[0]);
});

app.delete('/api/bhav/:id', async (req, res) => {
  const { rowCount } = await db.query('DELETE FROM bhav WHERE id=$1', [req.params.id]);
  res.sendStatus(rowCount ? 204 : 404);
});

app.use((err, req, res, next) => {
  console.error(err.message);
  const bad = err.status === 400 || String(err.code).startsWith('22');
  res.status(bad ? 400 : 500).json({ error: bad ? 'galat input' : 'server error' });
});

app.listen(3000, () => console.log('API on 3000'));