const express = require('express');
const http = require('http');
const mysql = require('mysql2/promise');
const { Server } = require('socket.io');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- configure DB connection using env vars ---
const dbConfig = {
  host: process.env.DB_HOST || 'db',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASS || 'password',
  database: process.env.DB_NAME || 'chat_app',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

let pool;
async function initDb() {
  pool = await mysql.createPool(dbConfig);
  console.log('Connected to DB');
}
initDb().catch(err => { console.error('DB init error', err); process.exit(1); });

app.get('/api/rooms/:roomId/messages', async (req, res) => {
  const roomId = parseInt(req.params.roomId) || 1;
  const limit = parseInt(req.query.limit) || 200;
  try {
    const [rows] = await pool.query(
      `SELECT id, room_id, user_id, sender_name, content, is_anonymous, created_at
       FROM messages WHERE room_id = ? ORDER BY created_at ASC LIMIT ?`, [roomId, limit]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

app.post('/api/rooms/:roomId/messages', async (req, res) => {
  const roomId = parseInt(req.params.roomId) || 1;
  const { user_id = null, sender_name = 'You', content = '', is_anonymous = 0 } = req.body;
  if (!content || content.trim() === '') return res.status(400).json({ error: 'Empty message' });

  try {
    const [result] = await pool.query(
      `INSERT INTO messages (room_id, user_id, sender_name, content, is_anonymous) VALUES (?, ?, ?, ?, ?)`,
      [roomId, user_id, sender_name, content, is_anonymous ? 1 : 0]
    );

    const [rows] = await pool.query(`SELECT id, room_id, user_id, sender_name, content, is_anonymous, created_at FROM messages WHERE id = ?`, [result.insertId]);
    const msg = rows[0];

    io.to('room_' + roomId).emit('message', msg);

    res.json(msg);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'DB error' });
  }
});

io.on('connection', (socket) => {
  socket.on('joinRoom', ({ roomId = 1 }) => {
    socket.join('room_' + roomId);
  });

  socket.on('typing', ({ roomId = 1, name }) => {
    socket.to('room_' + roomId).emit('typing', { name });
  });

  socket.on('sendMessage', async ({ roomId = 1, user_id = null, sender_name = 'You', content = '', is_anonymous = 0 }) => {
    if (!content || !content.trim()) return;
    try {
      const [result] = await pool.query(
        `INSERT INTO messages (room_id, user_id, sender_name, content, is_anonymous) VALUES (?, ?, ?, ?, ?)`,
        [roomId, user_id, sender_name, content, is_anonymous ? 1 : 0]
      );
      const [rows] = await pool.query(`SELECT id, room_id, user_id, sender_name, content, is_anonymous, created_at FROM messages WHERE id = ?`, [result.insertId]);
      const msg = rows[0];
      io.to('room_' + roomId).emit('message', msg);
    } catch (err) {
      console.error('socket sendMessage error', err);
    }
  });

  socket.on('disconnect', () => {});
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public/index.html'));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
