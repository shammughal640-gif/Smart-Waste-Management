const express = require("express");
const router = express.Router();
const { getAllUsers, createStaffUser, deleteUser } = require("../controllers/user.controller");
const authMiddleware = require("../middleware/auth.middleware");
const roleMiddleware = require("../middleware/role.middleware");

router.use(authMiddleware, roleMiddleware(["ADMIN"]));

router.get("/", getAllUsers);
router.post("/", createStaffUser);
router.delete("/:id", deleteUser);

module.exports = router;
