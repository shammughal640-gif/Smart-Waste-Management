// Usage: roleMiddleware(["ADMIN"]) or roleMiddleware(["ADMIN", "WORKER"])
function roleMiddleware(allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: "Not authenticated" });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: "Access denied for this role" });
    }
    next();
  };
}

module.exports = roleMiddleware;
