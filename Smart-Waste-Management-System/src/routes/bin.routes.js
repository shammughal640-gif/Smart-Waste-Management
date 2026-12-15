const express = require("express");
const router = express.Router();
const { createBin, getAllBins, getBinById, updateBin, deleteBin } = require("../controllers/bin.controller");
const authMiddleware = require("../middleware/auth.middleware");
const roleMiddleware = require("../middleware/role.middleware");

// All routes require login
router.use(authMiddleware);

router.get("/", getAllBins);                                   // everyone (map needs this)
router.get("/:id", getBinById);                                // everyone
router.post("/", roleMiddleware(["ADMIN"]), createBin);         // admin only
router.put("/:id", roleMiddleware(["ADMIN", "WORKER"]), updateBin); // admin/worker
router.delete("/:id", roleMiddleware(["ADMIN"]), deleteBin);    // admin only

module.exports = router;
