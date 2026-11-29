const mongoose = require('mongoose');

const reservationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    lot: { type: mongoose.Schema.Types.ObjectId, ref: 'Lot', required: true },
    slot: { type: mongoose.Schema.Types.ObjectId, ref: 'Slot', required: true },
    vehicleNumber: { type: String, required: true, uppercase: true, trim: true },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    actualCheckIn: { type: Date },
    actualCheckOut: { type: Date },
    hourlyRateSnapshot: { type: Number, required: true },
    totalFee: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['reserved', 'checked_in', 'completed', 'cancelled'],
      default: 'reserved',
    },
  },
  { timestamps: true }
);

reservationSchema.index({ slot: 1, status: 1, startTime: 1, endTime: 1 });

module.exports = mongoose.model('Reservation', reservationSchema);
