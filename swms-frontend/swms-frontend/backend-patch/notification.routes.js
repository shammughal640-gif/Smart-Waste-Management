const router = require("express").Router();
const auth = require("../middleware/auth.middleware");
const { getMine, readAll } = require("../controllers/notification.controller");

router.use(auth);
router.get("/", getMine);
router.put("/read-all", readAll);

module.exports = router;
