const router = require('express').Router();
const { register, login, getMe, getManagers } = require('../controllers/authController');
const { protect, authorize } = require('../middleware/auth');

router.post('/register', register);
router.post('/login', login);
router.get('/me', protect, getMe);
router.get('/managers', protect, authorize('admin'), getManagers);

module.exports = router;
