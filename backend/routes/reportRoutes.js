const router = require('express').Router();
const { getReports } = require('../controllers/reportController');
const { protect, authorize } = require('../middleware/auth');

router.get('/', protect, authorize('admin', 'lot_manager'), getReports);

module.exports = router;
