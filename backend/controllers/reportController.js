const Lot = require('../models/Lot');
const Slot = require('../models/Slot');
const Reservation = require('../models/Reservation');

exports.getReports = async (req, res) => {
  try {
    let lotMatch = {};
    if (req.user.role === 'lot_manager') {
      const managedLots = await Lot.find({ manager: req.user._id }).select('_id');
      const lotIds = managedLots.map((l) => l._id);
      lotMatch = { lot: { $in: lotIds } };
    }

    const revenueByLot = await Reservation.aggregate([
      { $match: { ...lotMatch, status: 'completed' } },
      {
        $group: {
          _id: '$lot',
          totalRevenue: { $sum: '$totalFee' },
          completedBookings: { $sum: 1 },
          avgFee: { $avg: '$totalFee' },
        },
      },
      {
        $lookup: {
          from: 'lots',
          localField: '_id',
          foreignField: '_id',
          as: 'lotInfo',
        },
      },
      { $unwind: '$lotInfo' },
      {
        $project: {
          _id: 0,
          lotId: '$_id',
          lotName: '$lotInfo.name',
          totalRevenue: 1,
          completedBookings: 1,
          avgFee: { $round: ['$avgFee', 2] },
        },
      },
      { $sort: { totalRevenue: -1 } },
    ]);

    const dailyRevenue = await Reservation.aggregate([
      { $match: { ...lotMatch, status: 'completed', actualCheckOut: { $ne: null } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$actualCheckOut' } },
          revenue: { $sum: '$totalFee' },
          bookings: { $sum: 1 },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 14 },
    ]);

    const slotMatch =
      req.user.role === 'lot_manager'
        ? { lot: { $in: await Lot.find({ manager: req.user._id }).distinct('_id') } }
        : {};

    const occupancyByLot = await Slot.aggregate([
      { $match: slotMatch },
      {
        $group: {
          _id: '$lot',
          totalSlots: { $sum: 1 },
          occupiedSlots: {
            $sum: { $cond: [{ $eq: ['$status', 'occupied'] }, 1, 0] },
          },
          maintenanceSlots: {
            $sum: { $cond: [{ $eq: ['$status', 'maintenance'] }, 1, 0] },
          },
        },
      },
      {
        $lookup: {
          from: 'lots',
          localField: '_id',
          foreignField: '_id',
          as: 'lotInfo',
        },
      },
      { $unwind: '$lotInfo' },
      {
        $project: {
          _id: 0,
          lotId: '$_id',
          lotName: '$lotInfo.name',
          totalSlots: 1,
          occupiedSlots: 1,
          maintenanceSlots: 1,
          occupancyRate: {
            $cond: [
              { $gt: ['$totalSlots', 0] },
              {
                $round: [
                  { $multiply: [{ $divide: ['$occupiedSlots', '$totalSlots'] }, 100] },
                  1,
                ],
              },
              0,
            ],
          },
        },
      },
    ]);

    res.json({ revenueByLot, dailyRevenue, occupancyByLot });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};
