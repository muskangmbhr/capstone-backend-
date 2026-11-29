const router = require('express').Router();
const { createLot, getLots, getLotDetails, updateLot } = require('../controllers/lotController');
const { protect, authorize } = require('../middleware/auth');

router.get('/', protect, getLots);
router.get('/:id', protect, getLotDetails);
router.post('/', protect, authorize('admin', 'lot_manager'), createLot);
router.put('/:id', protect, authorize('admin', 'lot_manager'), updateLot);

module.exports = router;
