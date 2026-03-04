const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const path = require('path');

// Initialize database
require('./database');

// Import routes
const authRoutes = require('./routes/auth');
const standupRoutes = require('./routes/standup');
const adminRoutes = require('./routes/admin');
const managerRoutes = require('./routes/manager');
const leaveRoutes = require('./routes/leave');

const app = express();
const PORT = process.env.PORT || 8080;

// Security Middleware - Disable CSP for development to allow inline event handlers
app.use(helmet({
  contentSecurityPolicy: false,
}));

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/standup', standupRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/manager', managerRoutes);
app.use('/api/leave', leaveRoutes);

// Serve frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/login', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/chatbot', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/manager', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Default admin credentials: admin / admin123`);
});

