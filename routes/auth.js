const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../database');
const { JWT_SECRET } = require('../middleware/auth');

// Login endpoint
router.post('/login', (req, res) => {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  db.get('SELECT * FROM users WHERE username = ?', [username], (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const validPassword = bcrypt.compareSync(password, user.password);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: user.id, username: user.username, role: user.role, manager_id: user.manager_id },
      JWT_SECRET,
      { expiresIn: '24h' }
    );

    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        role: user.role,
        full_name: user.full_name,
        manager_id: user.manager_id
      }
    });
  });
});

// Register new user (employee under a manager)
router.post('/register', (req, res) => {
  const { username, password, role, manager_id, full_name } = req.body;

  if (!username || !password || !role) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  if (role === 'employee' && !manager_id) {
    return res.status(400).json({ error: 'Manager ID is required for employees' });
  }

  const hashedPassword = bcrypt.hashSync(password, 10);

  db.run(
    'INSERT INTO users (username, password, role, manager_id, full_name) VALUES (?, ?, ?, ?, ?)',
    [username, hashedPassword, role, manager_id || null, full_name || username],
    function(err) {
      if (err) {
        if (err.message.includes('UNIQUE')) {
          return res.status(400).json({ error: 'Username already exists' });
        }
        return res.status(500).json({ error: 'Error creating user' });
      }
      res.json({ message: 'User created successfully', userId: this.lastID });
    }
  );
});

// Get current user info
router.get('/me', (req, res) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }

    db.get('SELECT id, username, role, manager_id, full_name FROM users WHERE id = ?', 
      [user.id], 
      (err, userData) => {
        if (err || !userData) {
          return res.status(404).json({ error: 'User not found' });
        }
        res.json(userData);
      }
    );
  });
});

// Get all managers (for admin to assign)
router.get('/managers', (req, res) => {
  db.all('SELECT id, username, full_name FROM users WHERE role = ?', ['manager'], (err, managers) => {
    if (err) {
      return res.status(500).json({ error: 'Error fetching managers' });
    }
    res.json(managers);
  });
});

module.exports = router;

