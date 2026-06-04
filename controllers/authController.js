const db = require("../config/db");
const bcrypt = require("bcryptjs");

// Register
const register = async (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: "Username and password required." });
  }
  const validRoles = ["admin", "staff", "guest"];
  const userRole = validRoles.includes(role) ? role : "guest";
  try {
    const [existing] = await db.query(
      "SELECT user_id FROM users WHERE username = ?",
      [username]
    );
    if (existing.length > 0) {
      return res.status(409).json({ message: "Username already exists." });
    }
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);
    await db.query(
      "INSERT INTO users (username, password_hash, role) VALUES (?, ?, ?)",
      [username, hash, userRole]
    );
    return res.status(201).json({ message: "User registered successfully." });
  } catch (error) {
    console.error("Register error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Login
const login = async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ message: "Username and password required." });
  }
  try {
    const [rows] = await db.query(
      "SELECT * FROM users WHERE username = ?",
      [username]
    );
    if (rows.length === 0) {
      return res.status(401).json({ message: "Invalid username or password." });
    }
    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid username or password." });
    }
    req.session.user = {
      user_id: user.user_id,
      username: user.username,
      role: user.role,
    };
    return res.status(200).json({
      message: "Login successful.",
      user: req.session.user,
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Logout
const logout = (req, res) => {
  req.session.destroy((err) => {
    if (err) return res.status(500).json({ message: "Logout failed." });
    res.clearCookie("connect.sid");
    return res.status(200).json({ message: "Logged out successfully." });
  });
};

// Get me
const getMe = (req, res) => {
  if (req.session && req.session.user) {
    return res.status(200).json({ user: req.session.user });
  }
  return res.status(401).json({ message: "Not authenticated." });
};

// Get all users - admin only
const getAllUsers = async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT user_id, username, role, created_at FROM users ORDER BY created_at DESC"
    );
    return res.status(200).json(rows);
  } catch (error) {
    console.error("Get users error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Delete user - admin only
const deleteUser = async (req, res) => {
  const { id } = req.params;
  if (parseInt(id) === req.session.user.user_id) {
    return res.status(400).json({ message: "Cannot delete your own account." });
  }
  try {
    const [result] = await db.query(
      "DELETE FROM users WHERE user_id = ?",
      [id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "User not found." });
    }
    return res.status(200).json({ message: "User deleted successfully." });
  } catch (error) {
    console.error("Delete user error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// ✅ PUBLIC password recovery — no login required
// Step 1: Verify username exists and challenges pass
// Step 2: Change password directly
const publicRecoverPassword = async (req, res) => {
  const { username, verification_dotted, verification_reversed, new_password } =
    req.body;

  if (!username || !verification_dotted || !verification_reversed || !new_password) {
    return res.status(400).json({ message: "All fields are required." });
  }

  if (new_password.length < 4) {
    return res.status(400).json({
      message: "New password must be at least 4 characters.",
    });
  }

  try {
    // Check if user exists
    const [rows] = await db.query(
      "SELECT user_id, username FROM users WHERE username = ?",
      [username]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: "Username not found." });
    }

    const user = rows[0];

    // Verify challenge 1: dotted username
    const expectedDotted = user.username.split("").join(".");
    if (verification_dotted.toLowerCase() !== expectedDotted.toLowerCase()) {
      return res.status(400).json({
        message: "Verification failed. Dotted username is incorrect.",
      });
    }

    // Verify challenge 2: reversed username
    const expectedReversed = user.username.split("").reverse().join("");
    if (verification_reversed.toLowerCase() !== expectedReversed.toLowerCase()) {
      return res.status(400).json({
        message: "Verification failed. Reversed username is incorrect.",
      });
    }

    // Hash and update password
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(new_password, salt);
    await db.query(
      "UPDATE users SET password_hash = ? WHERE user_id = ?",
      [hash, user.user_id]
    );

    // Notify admin
    try {
      await db.query(
        `INSERT INTO notification
          (type, from_user_id, to_role, title, message, status, extra_data)
         VALUES ('password_changed', ?, 'admin', ?, ?, 'unread', ?)`,
        [
          user.user_id,
          `Password Recovered: ${user.username}`,
          `User "${user.username}" recovered their password using self-service verification (without login).`,
          JSON.stringify({ user_id: user.user_id, username: user.username }),
        ]
      );
    } catch {
      // notification failure should not block recovery
    }

    console.log(`✅ Password recovered for: ${user.username}`);

    return res.status(200).json({
      message: "Password changed successfully! You can now log in.",
    });
  } catch (error) {
    console.error("Public recover password error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// ✅ Self-service password change (when logged in)
const selfChangePassword = async (req, res) => {
  const { verification_dotted, verification_reversed, new_password } = req.body;
  const userId = req.session.user.user_id;
  const username = req.session.user.username;

  if (!verification_dotted || !verification_reversed || !new_password) {
    return res.status(400).json({ message: "All verification fields required." });
  }

  if (new_password.length < 4) {
    return res.status(400).json({
      message: "Password must be at least 4 characters.",
    });
  }

  const expectedDotted = username.split("").join(".");
  if (verification_dotted.toLowerCase() !== expectedDotted.toLowerCase()) {
    return res.status(400).json({
      message: "Verification failed. Dotted username is incorrect.",
    });
  }

  const expectedReversed = username.split("").reverse().join("");
  if (verification_reversed.toLowerCase() !== expectedReversed.toLowerCase()) {
    return res.status(400).json({
      message: "Verification failed. Reversed username is incorrect.",
    });
  }

  try {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(new_password, salt);
    await db.query(
      "UPDATE users SET password_hash = ? WHERE user_id = ?",
      [hash, userId]
    );

    try {
      await db.query(
        `INSERT INTO notification
          (type, from_user_id, to_role, title, message, status, extra_data)
         VALUES ('password_changed', ?, 'admin', ?, ?, 'unread', ?)`,
        [
          userId,
          `Password Changed: ${username}`,
          `User "${username}" changed their password after passing identity verification.`,
          JSON.stringify({ user_id: userId, username }),
        ]
      );
    } catch {
      // silent
    }

    return res.status(200).json({ message: "Password changed successfully!" });
  } catch (error) {
    console.error("Self change password error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

module.exports = {
  register,
  login,
  logout,
  getMe,
  getAllUsers,
  deleteUser,
  publicRecoverPassword,
  selfChangePassword,
};