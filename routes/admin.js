const express = require('express');
const router = express.Router();
const db = require('../database');
const { authenticateToken, requireRole } = require('../middleware/auth');

// Get all employees with their standup status for a specific date
router.get('/dashboard/:date', authenticateToken, requireRole('admin', 'manager'), (req, res) => {
  const { date } = req.params;
  const userRole = req.user.role;
  const userId = req.user.id;

  let query;
  let params;

  if (userRole === 'admin') {
    // Admin sees all users
    query = `
      SELECT 
        u.id, u.username, u.full_name, u.role, u.manager_id,
        m.full_name as manager_name,
        CASE WHEN s.id IS NOT NULL THEN 1 ELSE 0 END as has_submitted,
        CASE WHEN l.id IS NOT NULL THEN 1 ELSE 0 END as on_leave
      FROM users u
      LEFT JOIN users m ON u.manager_id = m.id
      LEFT JOIN standups s ON u.id = s.user_id AND s.date = ?
      LEFT JOIN leaves l ON u.id = l.user_id AND l.date = ? AND l.status = 'approved'
      WHERE u.role = 'employee'
      ORDER BY u.manager_id, u.full_name
    `;
    params = [date, date];
  } else {
    // Manager sees only their employees
    query = `
      SELECT 
        u.id, u.username, u.full_name, u.role, u.manager_id,
        m.full_name as manager_name,
        CASE WHEN s.id IS NOT NULL THEN 1 ELSE 0 END as has_submitted,
        CASE WHEN l.id IS NOT NULL THEN 1 ELSE 0 END as on_leave
      FROM users u
      LEFT JOIN users m ON u.manager_id = m.id
      LEFT JOIN standups s ON u.id = s.user_id AND s.date = ?
      LEFT JOIN leaves l ON u.id = l.user_id AND l.date = ? AND l.status = 'approved'
      WHERE u.role = 'employee' AND u.manager_id = ?
      ORDER BY u.full_name
    `;
    params = [date, date, userId];
  }

  db.all(query, params, (err, results) => {
    if (err) {
      console.error('Dashboard query error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(results);
  });
});

// Get hierarchy tree (admin only)
router.get('/hierarchy', authenticateToken, requireRole('admin'), (req, res) => {
  // Get all managers
  db.all('SELECT id, username, full_name FROM users WHERE role = ?', ['manager'], (err, managers) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }

    // Get employees grouped by manager
    db.all(`
      SELECT u.id, u.username, u.full_name, u.manager_id
      FROM users u
      WHERE u.role = 'employee' AND u.manager_id IS NOT NULL
      ORDER BY u.manager_id, u.full_name
    `, (err, employees) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      // Group employees by manager
      const hierarchy = managers.map(manager => ({
        ...manager,
        employees: employees.filter(emp => emp.manager_id === manager.id)
      }));

      // Add employees without manager
      const unassigned = employees.filter(emp => !emp.manager_id);

      res.json({ managers: hierarchy, unassigned });
    });
  });
});

// Get all users (admin only)
router.get('/users', authenticateToken, requireRole('admin'), (req, res) => {
  db.all('SELECT id, username, full_name, role, manager_id FROM users ORDER BY role, full_name', (err, users) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(users);
  });
});

// Create new manager (admin only)
router.post('/managers', authenticateToken, requireRole('admin'), (req, res) => {
  const { username, password, full_name } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  const bcrypt = require('bcryptjs');
  const hashedPassword = bcrypt.hashSync(password, 10);

  db.run(
    'INSERT INTO users (username, password, role, full_name) VALUES (?, ?, ?, ?)',
    [username, hashedPassword, 'manager', full_name || username],
    function(err) {
      if (err) {
        if (err.message.includes('UNIQUE')) {
          return res.status(400).json({ error: 'Username already exists' });
        }
        return res.status(500).json({ error: 'Error creating manager' });
      }
      res.json({ message: 'Manager created successfully', managerId: this.lastID });
    }
  );
});

// Create new employee with assigned manager (admin only)
router.post('/employees', authenticateToken, requireRole('admin'), (req, res) => {
  const { username, password, full_name, manager_id } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  if (!manager_id) {
    return res.status(400).json({ error: 'Please select a manager' });
  }

  const bcrypt = require('bcryptjs');
  const hashedPassword = bcrypt.hashSync(password, 10);

  db.run(
    'INSERT INTO users (username, password, role, full_name, manager_id) VALUES (?, ?, ?, ?, ?)',
    [username, hashedPassword, 'employee', full_name || username, manager_id],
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

// Update employee manager assignment (admin only)
router.put('/employees/:id', authenticateToken, requireRole('admin'), (req, res) => {
  const employeeId = parseInt(req.params.id);
  const { manager_id, full_name } = req.body;

  // Verify employee exists
  db.get('SELECT * FROM users WHERE id = ? AND role = ?', [employeeId, 'employee'], (err, employee) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
    }

    // Update employee
    const updates = [];
    const params = [];
    
    if (manager_id !== undefined) {
      updates.push('manager_id = ?');
      params.push(manager_id);
    }
    if (full_name !== undefined) {
      updates.push('full_name = ?');
      params.push(full_name);
    }
    
    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }
    
    params.push(employeeId);

    db.run(`UPDATE users SET ${updates.join(', ')} WHERE id = ?`, params, function(err) {
      if (err) {
        return res.status(500).json({ error: 'Error updating employee' });
      }
      res.json({ message: 'Employee updated successfully' });
    });
  });
});

// Delete employee (admin only)
router.delete('/employees/:id', authenticateToken, requireRole('admin'), (req, res) => {
  const employeeId = parseInt(req.params.id);

  // Verify employee exists
  db.get('SELECT * FROM users WHERE id = ? AND role = ?', [employeeId, 'employee'], (err, employee) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!employee) {
      return res.status(404).json({ error: 'Employee not found' });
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
          res.json({ message: 'Employee deleted successfully' });
        });
      });
    });
  });
});

// Get blockers by type for a specific date (admin only)
router.get('/blockers/:date', authenticateToken, requireRole('admin', 'manager'), (req, res) => {
  const { date } = req.params;
  const userRole = req.user.role;
  const userId = req.user.id;

  let query = `
    SELECT s.*, u.username, u.full_name, u.manager_id,
           m.full_name as manager_name
    FROM standups s
    JOIN users u ON s.user_id = u.id
    LEFT JOIN users m ON u.manager_id = m.id
    WHERE s.date = ? AND s.blocker_type IN ('technical', 'managerial')
  `;
  let params = [date];

  // Managers can only see their team's blockers
  if (userRole === 'manager') {
    query += ' AND u.manager_id = ?';
    params.push(userId);
  }

  query += ' ORDER BY s.blocker_type, u.full_name';

  db.all(query, params, (err, blockers) => {
    if (err) {
      console.error('Blockers query error:', err);
      return res.status(500).json({ error: 'Database error' });
    }
    res.json(blockers || []);
  });
});

module.exports = router;

