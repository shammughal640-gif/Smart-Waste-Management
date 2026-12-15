const prisma = require("../config/db");
const { calculateHaversineDistance } = require("../utils/distance");

// Suggest the nearest driver for a complaint
async function suggestNearestDriver(req, res) {
  try {
    const { complaintId } = req.params;
    const { drivers } = req.body;

    if (!complaintId || !Array.isArray(drivers) || drivers.length === 0) {
      return res.status(400).json({
        success: false,
        message: "complaintId and drivers are required",
      });
    }

    const complaint = await prisma.complaint.findUnique({
      where: { id: complaintId },
      select: {
        id: true,
        latitude: true,
        longitude: true,
        status: true,
      },
    });

    if (!complaint) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found",
      });
    }

    const workers = await prisma.user.findMany({
      where: {
        role: "WORKER",
        id: {
          in: drivers.map((driver) => driver.id),
        },
      },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
      },
    });

    const driverDistances = drivers
      .map((driver) => {
        const worker = workers.find((item) => item.id === driver.id);

        if (!worker) return null;

        const distance = calculateHaversineDistance(
          complaint.latitude,
          complaint.longitude,
          Number(driver.latitude),
          Number(driver.longitude)
        );

        return {
          ...worker,
          latitude: Number(driver.latitude),
          longitude: Number(driver.longitude),
          distanceKm: Number(distance.toFixed(2)),
        };
      })
      .filter(Boolean)
      .sort((a, b) => a.distanceKm - b.distanceKm);

    if (driverDistances.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No valid drivers found",
      });
    }

    return res.json({
      success: true,
      complaintId: complaint.id,
      suggestedDriver: driverDistances[0],
      nearbyDrivers: driverDistances,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: "Server error",
      error: err.message,
    });
  }
}

// Assign a driver to a complaint
async function assignDriver(req, res) {
  try {
    const { complaintId } = req.params;
    const { workerId } = req.body;

    if (!workerId) {
      return res.status(400).json({
        success: false,
        message: "workerId is required",
      });
    }

    const complaint = await prisma.complaint.findUnique({
      where: { id: complaintId },
    });

    if (!complaint) {
      return res.status(404).json({
        success: false,
        message: "Complaint not found",
      });
    }

    if (complaint.status !== "PENDING") {
      return res.status(400).json({
        success: false,
        message: "Only pending complaints can be assigned",
      });
    }

    const worker = await prisma.user.findFirst({
      where: {
        id: workerId,
        role: "WORKER",
      },
    });

    if (!worker) {
      return res.status(404).json({
        success: false,
        message: "Worker not found",
      });
    }

    const assignment = await prisma.assignment.create({
      data: {
        complaintId: complaint.id,
        workerId: worker.id,
        slaDeadline: new Date(Date.now() + 4 * 60 * 60 * 1000),
      },
    });

    await prisma.complaint.update({
      where: { id: complaint.id },
      data: {
        status: "ASSIGNED",
        slaDeadline: assignment.slaDeadline,
      },
    });

    await prisma.notification.create({
      data: {
        userId: worker.id,
        message: `New waste complaint assigned to you. Complaint ID: ${complaint.id}`,
      },
    });

    return res.status(201).json({
      success: true,
      message: "Driver assigned successfully",
      assignment,
    });
  } catch (err) {
    if (err.code === "P2002") {
      return res.status(409).json({
        success: false,
        message: "Complaint is already assigned",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Server error",
      error: err.message,
    });
  }
}

module.exports = {
  suggestNearestDriver,
  assignDriver,
};