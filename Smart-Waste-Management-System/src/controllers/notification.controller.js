const prisma = require("../config/db");

async function getMine(req, res) {
  try {
    const notifications = await prisma.notification.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: "desc" }, take: 30 });
    res.json({ success: true, notifications });
  } catch (err) { res.status(500).json({ success: false, message: "Server error", error: err.message }); }
}

async function readAll(req, res) {
  try {
    await prisma.notification.updateMany({ where: { userId: req.user.id, isRead: false }, data: { isRead: true } });
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, message: "Server error", error: err.message }); }
}

module.exports = { getMine, readAll };
