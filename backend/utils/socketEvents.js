const emitLotUpdate = (req, lotId, eventData = {}) => {
  const io = req.app.get('io');
  if (!io) return;

  io.to(`lot:${lotId}`).emit('slotUpdated', {
    lotId: String(lotId),
    timestamp: new Date().toISOString(),
    ...eventData,
  });

  io.emit('lotsSummaryUpdated', { lotId: String(lotId) });
};

module.exports = { emitLotUpdate };
