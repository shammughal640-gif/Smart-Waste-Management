const prisma = require("../config/db");

// POST /api/complaints  (CITIZEN)
// Note: actual image upload/storage is handled separately (e.g. via S3/Cloudinary).
// This endpoint expects the image URL after upload is already done.
async function createComplaint(req, res) {
  try {
    const { description, beforeImageUrl, latitude, longitude, binId } = req.body;

    if (!description || !beforeImageUrl || latitude === undefined || longitude === undefined) {
      return res.status(400).json({
        success: false,
        message: "description, beforeImageUrl, latitude, longitude are required",
      });
    }

    const complaint = await prisma.complaint.create({
      data: {
        citizenId: req.user.id,
        description,
        beforeImageUrl,
        latitude,
        longitude,
        binId: binId || null,
      },
    });

    return res.status(201).json({ success: true, complaint });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
}

// GET /api/complaints  (ADMIN/WORKER see all, CITIZEN sees only their own)
async function getAllComplaints(req, res) {
  try {
    const { status } = req.query;
    const where = { ...(status ? { status } : {}) };

    if (req.user.role === "CITIZEN") {
      where.citizenId = req.user.id;
    }

    const complaints = await prisma.complaint.findMany({
      where,
      include: { bin: true, assignment: true },
      orderBy: { createdAt: "desc" },
    });

    return res.json({ success: true, count: complaints.length, complaints });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
}

// GET /api/complaints/:id
async function getComplaintById(req, res) {
  try {
    const complaint = await prisma.complaint.findUnique({
      where: { id: req.params.id },
      include: { bin: true, assignment: true, citizen: { select: { id: true, name: true, email: true } } },
    });

    if (!complaint) return res.status(404).json({ success: false, message: "Complaint not found" });

    if (req.user.role === "CITIZEN" && complaint.citizenId !== req.user.id) {
      return res.status(403).json({ success: false, message: "Access denied" });
    }

    return res.json({ success: true, complaint });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
}

// PUT /api/complaints/:id/status  (ADMIN/WORKER)
// Generic status updater. AI team will call something similar internally
// to set aiVerified + aiConfidence + afterImageUrl once photo check runs.
async function updateComplaintStatus(req, res) {
  try {
    const { status, afterImageUrl, aiVerified, aiConfidence } = req.body;

    const data = {};
    if (status) data.status = status;
    if (afterImageUrl) data.afterImageUrl = afterImageUrl;
    if (aiVerified !== undefined) data.aiVerified = aiVerified;
    if (aiConfidence !== undefined) data.aiConfidence = aiConfidence;
    if (status === "RESOLVED") data.resolvedAt = new Date();

    const complaint = await prisma.complaint.update({
      where: { id: req.params.id },
      data,
    });

    return res.json({ success: true, complaint });
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ success: false, message: "Complaint not found" });
    }
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
}

// DELETE /api/complaints/:id  (ADMIN only)
async function deleteComplaint(req, res) {
  try {
    await prisma.complaint.delete({ where: { id: req.params.id } });
    return res.json({ success: true, message: "Complaint deleted" });
  } catch (err) {
    if (err.code === "P2025") {
      return res.status(404).json({ success: false, message: "Complaint not found" });
    }
    return res.status(500).json({ success: false, message: "Server error", error: err.message });
  }
}

module.exports = {
  createComplaint,
  getAllComplaints,
  getComplaintById,
  updateComplaintStatus,
  deleteComplaint,
};
