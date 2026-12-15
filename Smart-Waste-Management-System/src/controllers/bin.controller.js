const prisma = require("../config/db");

// POST /api/bins  (ADMIN only)
async function createBin(req, res) {
  try {
    const { code, address, latitude, longitude, capacityL } = req.body;

    if (!code || !address || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ success: false, message: "code, address, latitude, longitude are required" });
    }

    const bin = await prisma.bin.create({
      data: { code, address, latitude, longitude, capacityL: capacityL || 100 },
    });

    return res.status(201).json({ success: true, bin });
  } catch (err) {
    if (err.code === "P2002") {
      return res.status(409).json({ success: false, message: "Bin code already exists" });
    }
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
}

// GET /api/bins  (all roles - used by map/GIS module to plot pins)
async function getAllBins(req, res) {
  try {
    const { status } = req.query; // optional filter e.g. ?status=OVERFLOW
    const bins = await prisma.bin.findMany({
      where: status ? { status } : undefined,
      orderBy: { updatedAt: "desc" },
    });
    return res.json({ success: true, count: bins.length, bins });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
}

// GET /api/bins/:id
async function getBinById(req, res) {
  try {
    const bin = await prisma.bin.findUnique({ where: { id: req.params.id } });
    if (!bin) return res.status(404).json({ success: false, message: "Bin not found" });
    return res.json({ success: true, bin });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
}

// PUT /api/bins/:id  (ADMIN/WORKER - e.g. update fill status)
async function updateBin(req, res) {
  try {
    const { address, latitude, longitude, capacityL, status } = req.body;
    const bin = await prisma.bin.update({
      where: { id: req.params.id },
      data: { address, latitude, longitude, capacityL, status },
    });
    return res.json({ success: true, bin });
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ success: false, message: "Bin not found" });
    }
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
}

// DELETE /api/bins/:id  (ADMIN only)
async function deleteBin(req, res) {
  try {
    await prisma.bin.delete({ where: { id: req.params.id } });
    return res.json({ success: true, message: "Bin deleted" });
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ success: false, message: "Bin not found" });
    }
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
}

module.exports = { createBin, getAllBins, getBinById, updateBin, deleteBin };
