const router = require('express').Router();
const {
  createReservation,
  getMyReservations,
  getLotReservations,
  checkIn,
  checkOut,
  cancelReservation,
} = require('../controllers/reservationController');
const { protect, authorize } = require('../middleware/auth');

router.post('/', protect, authorize('driver', 'lot_manager', 'admin'), createReservation);
router.get('/my', protect, getMyReservations);
router.get('/lot/:lotId', protect, authorize('admin', 'lot_manager'), getLotReservations);
router.patch('/:id/check-in', protect, authorize('admin', 'lot_manager'), checkIn);
router.patch('/:id/check-out', protect, authorize('admin', 'lot_manager'), checkOut);
router.patch('/:id/cancel', protect, cancelReservation);

module.exports = router;
