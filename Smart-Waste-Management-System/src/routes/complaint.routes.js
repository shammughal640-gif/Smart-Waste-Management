const express = require("express");
const router = express.Router();
const {
  createComplaint,
  getAllComplaints,
  getComplaintById,
  updateComplaintStatus,
  deleteComplaint,
} = require("../controllers/complaint.controller");
const authMiddleware = require("../middleware/auth.middleware");
const roleMiddleware = require("../middleware/role.middleware");

router.use(authMiddleware);

router.post("/", roleMiddleware(["CITIZEN"]), createComplaint);
router.get("/", getAllComplaints);
router.get("/:id", getComplaintById);
router.put("/:id/status", roleMiddleware(["ADMIN", "WORKER"]), updateComplaintStatus);
router.delete("/:id", roleMiddleware(["ADMIN"]), deleteComplaint);

module.exports = router;
