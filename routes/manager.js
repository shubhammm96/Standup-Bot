const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const db = require('../database');
const { authenticateToken, requireRole, requireManagerOrAdmin } = require('../middleware/auth');

// Get employees under the logged-in manager
router.get('/employees', authenticateToken, requireManagerOrAdmin, (req, res) => {
  const manager_id = req.user.id;

  db.all(
    'SELECT id, username, full_name, role, manager_id FROM users WHERE manager_id = ? ORDER BY full_name',
    [manager_id],
    (err, employees) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json(employees || []);
    }
  );
});

// Add new employee under the manager
router.post('/employees', authenticateToken, requireManagerOrAdmin, (req, res) => {
  const { username, password, full_name } = req.body;
  const manager_id = req.user.id;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const hashedPassword = bcrypt.hashSync(password, 10);

  db.run(
    'INSERT INTO users (username, password, role, manager_id, full_name) VALUES (?, ?, ?, ?, ?)',
    [username, hashedPassword, 'employee', manager_id, full_name || username],
    function(err) {
      if (err) {
        if (err.message.includes('UNIQUE')) {
          return res.status(400).json({ error: 'Username already exists' });
        }
        return res.status(500).json({ error: 'Error creating employee' });
      }
      res.json({ message: 'Employee created successfully', employeeId: this.lastID });
    }
  );
});

// Remove an employee (only their manager can remove)
router.delete('/employees/:id', authenticateToken, requireManagerOrAdmin, (req, res) => {
  const employeeId = parseInt(req.params.id);
  const manager_id = req.user.id;

  // Verify the employee belongs to this manager
  db.get('SELECT * FROM users WHERE id = ? AND manager_id = ?', [employeeId, manager_id], (err, employee) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found or not under your management' });
    }

    // Delete employee's leaves first
    db.run('DELETE FROM leaves WHERE user_id = ?', [employeeId], (err) => {
      if (err) {
        return res.status(500).json({ error: 'Error deleting employee leaves' });
      }

      // Delete employee's standups
      db.run('DELETE FROM standups WHERE user_id = ?', [employeeId], (err) => {
        if (err) {
          return res.status(500).json({ error: 'Error deleting employee standups' });
        }

        // Delete the employee
        db.run('DELETE FROM users WHERE id = ?', [employeeId], (err) => {
          if (err) {
            return res.status(500).json({ error: 'Error deleting employee' });
          }
          res.json({ message: 'Employee removed successfully' });
        });
      });
    });
  });
});

// Update employee details
router.put('/employees/:id', authenticateToken, requireManagerOrAdmin, (req, res) => {
  const employeeId = parseInt(req.params.id);
  const manager_id = req.user.id;
  const { full_name } = req.body;

  // Verify the employee belongs to this manager
  db.get('SELECT * FROM users WHERE id = ? AND manager_id = ?', [employeeId, manager_id], (err, employee) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found or not under your management' });
    }

    db.run('UPDATE users SET full_name = ? WHERE id = ?', [full_name, employeeId], (err) => {
      if (err) {
        return res.status(500).json({ error: 'Error updating employee' });
      }
      res.json({ message: 'Employee updated successfully' });
    });
  });
});

// Get team standups for a specific date
router.get('/standups/:date', authenticateToken, requireManagerOrAdmin, (req, res) => {
  const { date } = req.params;
  const manager_id = req.user.id;

  db.all(`
    SELECT s.*, u.username, u.full_name
    FROM standups s
    JOIN users u ON s.user_id = u.id
    WHERE s.date = ? AND u.manager_id = ?
    ORDER BY u.full_name
  `, [date, manager_id], (err, standups) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(standups || []);
  });
});

module.exports = router;

