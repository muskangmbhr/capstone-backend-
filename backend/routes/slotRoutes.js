const router = require('express').Router();
const { addSlots, updateSlot, deleteSlot } = require('../controllers/slotController');
const { protect, authorize } = require('../middleware/auth');

router.post('/lot/:lotId', protect, authorize('admin', 'lot_manager'), addSlots);
router.patch('/:slotId', protect, authorize('admin', 'lot_manager'), updateSlot);
router.delete('/:slotId', protect, authorize('admin', 'lot_manager'), deleteSlot);

module.exports = router;
