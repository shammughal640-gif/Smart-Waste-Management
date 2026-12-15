const bcrypt = require("bcryptjs");
const prisma = require("../config/db");

// GET /api/users  (ADMIN only) - e.g. list all workers for logistics team to assign
async function getAllUsers(req, res) {
  try {
    const { role } = req.query; // ?role=WORKER
    const users = await prisma.user.findMany({
      where: role ? { role } : undefined,
      select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    return res.json({ success: true, count: users.length, users });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
}

// POST /api/users  (ADMIN only) - create WORKER or ADMIN accounts
async function createStaffUser(req, res) {
  try {
    const { name, email, phone, password, role } = req.body;

    if (!name || !email || !password || !role) {
      return res.status(400).json({ success: false, message: "name, email, password, role are required" });
    }
    if (!["ADMIN", "WORKER"].includes(role)) {
      return res.status(400).json({ success: false, message: "role must be ADMIN or WORKER" });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ success: false, message: "Email already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name, email, phone, passwordHash, role },
    });

    return res.status(201).json({
      success: true,
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
}

// DELETE /api/users/:id  (ADMIN only)
async function deleteUser(req, res) {
  try {
    await prisma.user.delete({ where: { id: req.params.id } });
    return res.json({ success: true, message: "User deleted" });
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
}

module.exports = { getAllUsers, createStaffUser, deleteUser };
