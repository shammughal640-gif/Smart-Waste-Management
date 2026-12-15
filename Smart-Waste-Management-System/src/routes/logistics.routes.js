const express = require("express");

const router = express.Router();

const {
  suggestNearestDriver,
  assignDriver,
} = require("../controllers/logistics.controller");

// ...below the existing suggest-driver route:


const authMiddleware = require("../middleware/auth.middleware");
const roleMiddleware = require("../middleware/role.middleware");

router.use(authMiddleware, roleMiddleware(["ADMIN"]));

router.post(
  "/suggest-driver/:complaintId",
  suggestNearestDriver
);
router.post("/assign/:complaintId", assignDriver);

module.exports = router;