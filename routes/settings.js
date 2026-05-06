const express = require('express');
const { listUsers, createUser, updateUser, canManageUsers, ROLES } = require('../services/authService');

const router = express.Router();

function requireAdmin(req, res, next) {
  if (!canManageUsers(req.authUser)) {
    return res.status(403).json({ error: 'Недостаточно прав: нужны права администратора' });
  }
  return next();
}

router.use(requireAdmin);

router.get('/users', async (req, res) => {
  try {
    res.json({ users: await listUsers(), roles: ROLES });
  } catch (error) {
    console.error('❌ Error in GET /api/settings/users:', error.message);
    res.status(500).json({ error: error.message });
  }
});

router.post('/users', async (req, res) => {
  try {
    const user = await createUser(req.body || {});
    res.status(201).json({ success: true, user });
  } catch (error) {
    console.error('❌ Error in POST /api/settings/users:', error.message);
    res.status(400).json({ error: error.message });
  }
});

router.put('/users/:id', async (req, res) => {
  try {
    const user = await updateUser(req.params.id, req.body || {});
    res.json({ success: true, user });
  } catch (error) {
    console.error('❌ Error in PUT /api/settings/users/:id:', error.message);
    res.status(400).json({ error: error.message });
  }
});

module.exports = router;
