// Check if user is logged in via session
function isAuthenticated(req, res, next) {
  if (req.session && req.session.user) {
    return next();
  }
  return res.status(401).json({ message: "Unauthorized. Please log in." });
}

// Check if user is admin
function isAdmin(req, res, next) {
  if (
    req.session &&
    req.session.user &&
    req.session.user.role === "admin"
  ) {
    return next();
  }
  return res.status(403).json({
    message: "Forbidden. Admin access required.",
  });
}

// Check if user is admin or staff
function isAdminOrStaff(req, res, next) {
  if (
    req.session &&
    req.session.user &&
    (req.session.user.role === "admin" || req.session.user.role === "staff")
  ) {
    return next();
  }
  return res.status(403).json({
    message: "Forbidden. Staff or Admin access required.",
  });
}

module.exports = { isAuthenticated, isAdmin, isAdminOrStaff };