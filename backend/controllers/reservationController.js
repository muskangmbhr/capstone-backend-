const Lot = require('../models/Lot');
const Slot = require('../models/Slot');
const Reservation = require('../models/Reservation');
const { emitLotUpdate } = require('../utils/socketEvents');

exports.createReservation = async (req, res) => {
  try {
    const { slotId, vehicleNumber, startTime, endTime } = req.body;
    const start = new Date(startTime);
    const end = new Date(endTime);

    if (!slotId || !vehicleNumber || isNaN(start) || isNaN(end) || end <= start) {
      return res.status(400).json({ message: 'Valid slot, vehicle number, and time window required' });
    }

    const slot = await Slot.findById(slotId).populate('lot');
    if (!slot) return res.status(404).json({ message: 'Slot not found' });
    if (slot.status === 'maintenance') {
      return res.status(400).json({ message: 'Slot is currently under maintenance' });
    }

    const conflict = await Reservation.findOne({
      slot: slotId,
      status: { $in: ['reserved', 'checked_in'] },
      startTime: { $lt: end },
      endTime: { $gt: start },
    });

    if (conflict) {
      return res.status(409).json({
        message: 'Slot is already reserved during the selected time window',
      });
    }

    const reservation = await Reservation.create({
      user: req.user._id,
      lot: slot.lot._id,
      slot: slot._id,
      vehicleNumber,
      startTime: start,
      endTime: end,
      hourlyRateSnapshot: slot.lot.hourlyRate,
    });

    emitLotUpdate(req, slot.lot._id, {
      slotId: slot._id,
      action: 'reservation_created',
    });

    res.status(201).json(reservation);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMyReservations = async (req, res) => {
  try {
    const reservations = await Reservation.find({ user: req.user._id })
      .populate('lot', 'name address hourlyRate')
      .populate('slot', 'slotNumber floor type')
      .sort({ createdAt: -1 });
    res.json(reservations);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getLotReservations = async (req, res) => {
  try {
    const { lotId } = req.params;
    const lot = await Lot.findById(lotId);
    if (!lot) return res.status(404).json({ message: 'Lot not found' });

    if (req.user.role === 'lot_manager' && String(lot.manager) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Forbidden: not manager of this lot' });
    }

    const reservations = await Reservation.find({ lot: lotId })
      .populate('user', 'name email phone')
      .populate('slot', 'slotNumber floor type')
      .sort({ startTime: -1 });

    res.json(reservations);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.checkIn = async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id).populate('lot');
    if (!reservation) return res.status(404).json({ message: 'Reservation not found' });

    if (
      req.user.role === 'lot_manager' &&
      String(reservation.lot.manager) !== String(req.user._id)
    ) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    if (reservation.status !== 'reserved') {
      return res.status(400).json({ message: `Cannot check in from status '${reservation.status}'` });
    }

    reservation.status = 'checked_in';
    reservation.actualCheckIn = new Date();
    await reservation.save();

    await Slot.findByIdAndUpdate(reservation.slot, { status: 'occupied' });
    emitLotUpdate(req, reservation.lot._id, {
      slotId: reservation.slot,
      action: 'checked_in',
    });

    res.json(reservation);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.checkOut = async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id).populate('lot');
    if (!reservation) return res.status(404).json({ message: 'Reservation not found' });

    if (
      req.user.role === 'lot_manager' &&
      String(reservation.lot.manager) !== String(req.user._id)
    ) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    if (reservation.status !== 'checked_in') {
      return res.status(400).json({ message: 'Vehicle must be checked in before checkout' });
    }

    const exitTime = new Date();
    const startRef = reservation.actualCheckIn || reservation.startTime;
    const durationMs = Math.max(0, exitTime - startRef);
    const billableHours = Math.max(1, Math.ceil(durationMs / (1000 * 60 * 60)));
    const totalFee = billableHours * reservation.hourlyRateSnapshot;

    reservation.actualCheckOut = exitTime;
    reservation.totalFee = totalFee;
    reservation.status = 'completed';
    await reservation.save();

    await Slot.findByIdAndUpdate(reservation.slot, { status: 'available' });
    emitLotUpdate(req, reservation.lot._id, {
      slotId: reservation.slot,
      action: 'checked_out',
    });

    res.json({ reservation, billableHours, totalFee });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.cancelReservation = async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id).populate('lot');
    if (!reservation) return res.status(404).json({ message: 'Reservation not found' });

    const isOwner = String(reservation.user) === String(req.user._id);
    const isManager =
      req.user.role === 'admin' ||
      (req.user.role === 'lot_manager' &&
        String(reservation.lot.manager) === String(req.user._id));

    if (!isOwner && !isManager) {
      return res.status(403).json({ message: 'Forbidden' });
    }

    if (reservation.status !== 'reserved') {
      return res.status(400).json({ message: 'Only upcoming reservations can be cancelled' });
    }

    reservation.status = 'cancelled';
    await reservation.save();

    emitLotUpdate(req, reservation.lot._id, {
      slotId: reservation.slot,
      action: 'reservation_cancelled',
    });

    res.json(reservation);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
