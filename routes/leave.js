const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

// Get leave status for current user
router.get('/', authenticateToken, (req, res) => {
  const user_id = req.user.id;

  db.all('SELECT * FROM leaves WHERE user_id = ? ORDER BY date DESC', [user_id], (err, leaves) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(leaves || []);
  });
});

// Apply for leave
router.post('/apply', authenticateToken, (req, res) => {
  const { date, leave_type, reason } = req.body;
  const user_id = req.user.id;

  if (!date) {
    return res.status(400).json({ error: 'Date is required' });
  }

  // Check if leave already applied
  db.get('SELECT id FROM leaves WHERE user_id = ? AND date = ?', [user_id, date], (err, existing) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    if (existing) {
      return res.status(400).json({ error: 'Leave already applied for this date' });
    }

    db.run(
      'INSERT INTO leaves (user_id, date, leave_type, reason) VALUES (?, ?, ?, ?)',
      [user_id, date, leave_type || 'full_day', reason || ''],
      function(err) {
        if (err) {
          return res.status(500).json({ error: 'Error applying for leave' });
        }
        res.json({ message: 'Leave applied successfully' });
      }
    );
  });
});

// Get all leaves for a specific date (admin/manager only)
router.get('/all/:date', authenticateToken, requireRole('admin', 'manager'), (req, res) => {
  const { date } = req.params;
  const userRole = req.user.role;
  const userId = req.user.id;

  let query;
  let params;

  if (userRole === 'admin') {
    query = `
      SELECT l.*, u.username, u.full_name, u.manager_id
      FROM leaves l
      JOIN users u ON l.user_id = u.id
      WHERE l.date = ?
      ORDER BY u.full_name
    `;
    params = [date];
  } else {
    query = `
      SELECT l.*, u.username, u.full_name, u.manager_id
      FROM leaves l
      JOIN users u ON l.user_id = u.id
      WHERE l.date = ? AND u.manager_id = ?
      ORDER BY u.full_name
    `;
    params = [date, userId];
  }

  db.all(query, params, (err, leaves) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(leaves || []);
  });
});

// Delete/cancel leave (admin only or own leave)
router.delete('/:id', authenticateToken, (req, res) => {
  const leaveId = parseInt(req.params.id);
  const userId = req.user.id;
  const userRole = req.user.role;

  // Check if leave exists
  db.get('SELECT * FROM leaves WHERE id = ?', [leaveId], (err, leave) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!leave) {
      return res.status(404).json({ error: 'Leave not found' });
    }

    // Only admin or own leave can be deleted
    if (leave.user_id !== userId && userRole !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to delete this leave' });
    }

    db.run('DELETE FROM leaves WHERE id = ?', [leaveId], (err) => {
      if (err) {
        return res.status(500).json({ error: 'Error deleting leave' });
      }
      res.json({ message: 'Leave deleted successfully' });
    });
  });
});

module.exports = router;

