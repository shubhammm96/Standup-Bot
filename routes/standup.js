const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

// Submit standup for a specific date
router.post('/submit', authenticateToken, (req, res) => {
  const { date, yesterday, today, blocker_type, blocker_description } = req.body;
  const user_id = req.user.id;

  // Validate date - no future dates allowed
  const today_date = new Date().toISOString().split('T')[0];
  if (date != today_date) {
    return res.status(400).json({ error: 'Cannot submit standup for future dates' });
  }

  // Validate - only allow submission on the same day within specific time range
  // Time range: 1:00 AM to 8:00 AM

  if (date === today_date) {

    
    const currentHour = new Date().getHours();
    const startHour = 1;  // 1 AM
    const endHour = 8;    // 8 AM
    
    if (currentHour < startHour || currentHour >= endHour) {
      return res.status(400).json({ 
        error: `Standup submission is only allowed between ${startHour}:00 AM and ${endHour}:00 AM on the same day. Please try again during these hours.`
      });
    }
    
  } else {
    // Previous day submission is not allowed
    return res.status(400).json({ error: 'Cannot submit standup for previous days. Only same-day submission is allowed.' });
  }

  if (!date || !yesterday || !today) {
    return res.status(400).json({ error: 'Date, yesterday task, and today plan are required' });
  }

  // Check if standup already exists for this date
  db.get('SELECT id FROM standups WHERE user_id = ? AND date = ?', [user_id, date], (err, existing) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (existing) {
      // Update existing standup
      db.run(
        `UPDATE standups SET yesterday = ?, today = ?, blocker_type = ?, blocker_description = ? 
         WHERE user_id = ? AND date = ?`,
        [yesterday, today, blocker_type || 'none', blocker_description || '', user_id, date],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error updating standup' });
          }
          res.json({ message: 'Standup updated successfully' });
        }
      );
    } else {
      // Insert new standup
      db.run(
        `INSERT INTO standups (user_id, date, yesterday, today, blocker_type, blocker_description) 
         VALUES (?, ?, ?, ?, ?, ?)`,
        [user_id, date, yesterday, today, blocker_type || 'none', blocker_description || ''],
        function(err) {
          if (err) {
            return res.status(500).json({ error: 'Error submitting standup' });
          }
          res.json({ message: 'Standup submitted successfully' });
        }
      );
    }
  });
});

// Get standup for a specific date
router.get('/:date', authenticateToken, (req, res) => {
  const { date } = req.params;
  const user_id = req.user.id;

  db.get('SELECT * FROM standups WHERE user_id = ? AND date = ?', [user_id, date], (err, standup) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(standup || null);
  });
});

// Get standup history for current user
router.get('/', authenticateToken, (req, res) => {
  const user_id = req.user.id;

  db.all('SELECT * FROM standups WHERE user_id = ? ORDER BY date DESC', [user_id], (err, standups) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(standups || []);
  });
});

// Get all standups for a specific date (Admin/Manager only)
router.get('/all/:date', authenticateToken, requireRole('admin', 'manager'), (req, res) => {
  const { date } = req.params;
  const userRole = req.user.role;
  const userId = req.user.id;

  let query = `
    SELECT s.*, u.username, u.full_name, u.manager_id
    FROM standups s
    JOIN users u ON s.user_id = u.id
    WHERE s.date = ?
  `;
  let params = [date];

  // Managers can only see their team's data
  if (userRole === 'manager') {
    query += ' AND u.manager_id = ?';
    params.push(userId);
  }

  query += ' ORDER BY u.full_name';

  db.all(query, params, (err, standups) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(standups || []);
  });
});

// Get standup for a specific user (Admin/Manager only)
router.get('/user/:userId/:date', authenticateToken, requireRole('admin', 'manager'), (req, res) => {
  const { userId, date } = req.params;
  
  console.log('Fetching standup for userId:', userId, 'date:', date);

  db.get(`
    SELECT s.*, u.username, u.full_name
    FROM standups s
    JOIN users u ON s.user_id = u.id
    WHERE s.user_id = ? AND s.date = ?
  `, [userId, date], (err, standup) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    console.log('Standup found:', standup);
    res.json(standup || null);
  });
});

module.exports = router;

