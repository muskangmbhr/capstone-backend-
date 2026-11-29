const Lot = require('../models/Lot');
const Slot = require('../models/Slot');
const { emitLotUpdate } = require('../utils/socketEvents');

exports.addSlots = async (req, res) => {
  try {
    const { lotId } = req.params;
    const lot = await Lot.findById(lotId);
    if (!lot) return res.status(404).json({ message: 'Lot not found' });

    if (req.user.role === 'lot_manager' && String(lot.manager) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Forbidden: not manager of this lot' });
    }

    const items = Array.isArray(req.body.slots) ? req.body.slots : [req.body];
    const docs = items.map((item) => ({
      lot: lotId,
      slotNumber: item.slotNumber,
      floor: item.floor || 'G',
      type: item.type || 'standard',
    }));

    const created = await Slot.insertMany(docs, { ordered: false });
    emitLotUpdate(req, lotId, { action: 'slots_added' });
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

exports.updateSlot = async (req, res) => {
  try {
    const slot = await Slot.findById(req.params.slotId).populate('lot');
    if (!slot) return res.status(404).json({ message: 'Slot not found' });

    if (
      req.user.role === 'lot_manager' &&
      String(slot.lot.manager) !== String(req.user._id)
    ) {
      return res.status(403).json({ message: 'Forbidden: not manager of this lot' });
    }

    const { status, type, floor } = req.body;
    if (status) slot.status = status;
    if (type) slot.type = type;
    if (floor) slot.floor = floor;

    await slot.save();
    emitLotUpdate(req, slot.lot._id, { slotId: slot._id, action: 'slot_updated' });
    res.json(slot);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.deleteSlot = async (req, res) => {
  try {
    const slot = await Slot.findById(req.params.slotId).populate('lot');
    if (!slot) return res.status(404).json({ message: 'Slot not found' });

    if (
      req.user.role === 'lot_manager' &&
      String(slot.lot.manager) !== String(req.user._id)
    ) {
      return res.status(403).json({ message: 'Forbidden: not manager of this lot' });
    }

    const lotId = slot.lot._id;
    await slot.deleteOne();
    emitLotUpdate(req, lotId, { slotId: slot._id, action: 'slot_deleted' });
    res.json({ message: 'Slot removed' });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
