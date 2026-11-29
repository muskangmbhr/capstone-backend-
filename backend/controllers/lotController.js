const Lot = require('../models/Lot');
const Slot = require('../models/Slot');
const Reservation = require('../models/Reservation');

exports.createLot = async (req, res) => {
  try {
    const { name, address, hourlyRate, managerId } = req.body;
    if (!name || !address || !hourlyRate) {
      return res.status(400).json({ message: 'Name, address, and hourlyRate are required' });
    }

    const manager = req.user.role === 'admin' && managerId ? managerId : req.user._id;
    const lot = await Lot.create({ name, address, hourlyRate, manager });
    res.status(201).json(lot);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getLots = async (req, res) => {
  try {
    const { mine } = req.query;
    const filter = { isActive: true };
    if (mine === 'true' && req.user && req.user.role === 'lot_manager') {
      filter.manager = req.user._id;
    }

    const lots = await Lot.find(filter).populate('manager', 'name email').lean();
    const now = new Date();
    const oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);

    const enriched = await Promise.all(
      lots.map(async (lot) => {
        const slots = await Slot.find({ lot: lot._id }).lean();
        const activeReservations = await Reservation.find({
          lot: lot._id,
          status: { $in: ['reserved', 'checked_in'] },
          startTime: { $lt: oneHourLater },
          endTime: { $gt: now },
        })
          .select('slot')
          .lean();

        const reservedSlotIds = new Set(activeReservations.map((r) => String(r.slot)));
        const availableCount = slots.filter(
          (s) => s.status === 'available' && !reservedSlotIds.has(String(s._id))
        ).length;

        return {
          ...lot,
          totalSlots: slots.length,
          availableSlots: availableCount,
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getLotDetails = async (req, res) => {
  try {
    const lot = await Lot.findById(req.params.id).populate('manager', 'name email').lean();
    if (!lot) return res.status(404).json({ message: 'Parking lot not found' });

    const startTime = req.query.startTime ? new Date(req.query.startTime) : new Date();
    const endTime = req.query.endTime
      ? new Date(req.query.endTime)
      : new Date(startTime.getTime() + 60 * 60 * 1000);

    const slots = await Slot.find({ lot: lot._id }).sort({ floor: 1, slotNumber: 1 }).lean();

    const overlappingReservations = await Reservation.find({
      lot: lot._id,
      status: { $in: ['reserved', 'checked_in'] },
      startTime: { $lt: endTime },
      endTime: { $gt: startTime },
    })
      .select('slot status startTime endTime')
      .lean();

    const reservationBySlot = new Map();
    overlappingReservations.forEach((r) => reservationBySlot.set(String(r.slot), r));

    const slotsWithAvailability = slots.map((slot) => {
      const overlap = reservationBySlot.get(String(slot._id));
      let liveStatus = 'available';
      if (slot.status === 'maintenance') liveStatus = 'maintenance';
      else if (slot.status === 'occupied') liveStatus = 'occupied';
      else if (overlap) liveStatus = 'reserved';

      return {
        ...slot,
        liveStatus,
      };
    });

    res.json({ lot, slots: slotsWithAvailability });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.updateLot = async (req, res) => {
  try {
    const lot = await Lot.findById(req.params.id);
    if (!lot) return res.status(404).json({ message: 'Lot not found' });

    if (req.user.role === 'lot_manager' && String(lot.manager) !== String(req.user._id)) {
      return res.status(403).json({ message: 'You can only update your assigned lot' });
    }

    const { name, address, hourlyRate, manager, isActive } = req.body;
    if (name !== undefined) lot.name = name;
    if (address !== undefined) lot.address = address;
    if (hourlyRate !== undefined) lot.hourlyRate = hourlyRate;
    if (manager !== undefined && req.user.role === 'admin') lot.manager = manager;
    if (isActive !== undefined) lot.isActive = isActive;

    await lot.save();
    res.json(lot);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
