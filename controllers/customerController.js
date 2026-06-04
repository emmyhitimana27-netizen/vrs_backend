const db = require("../config/db");

const getAllCustomers = async (req, res) => {
  const { search } = req.query;
  try {
    let query = "SELECT * FROM customer";
    let params = [];

    if (search) {
      query +=
        " WHERE full_name LIKE ? OR national_id LIKE ? OR phone LIKE ? OR email LIKE ?";
      const s = `%${search}%`;
      params = [s, s, s, s];
    }

    query += " ORDER BY created_at DESC";
    const [rows] = await db.query(query, params);
    return res.status(200).json(rows);
  } catch (error) {
    console.error("Get customers error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Get single customer
const getCustomerById = async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query(
      "SELECT * FROM customer WHERE customer_id = ?",
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "Customer not found." });
    }
    return res.status(200).json(rows[0]);
  } catch (error) {
    console.error("Get customer error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

const createCustomer = async (req, res) => {
  const { full_name, national_id, phone, email, address } = req.body;

  if (!full_name || !national_id || !phone || !email || !address) {
    return res.status(400).json({ message: "All fields are required." });
  }

  try {
    const [result] = await db.query(
      "INSERT INTO customer (full_name, national_id, phone, email, address) VALUES (?, ?, ?, ?, ?)",
      [full_name, national_id, phone, email, address]
    );
    return res.status(201).json({
      message: "Customer created successfully.",
      customer_id: result.insertId,
    });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ message: "National ID or Email already exists." });
    }
    console.error("Create customer error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Update customer - admin and staff
const updateCustomer = async (req, res) => {
  const { id } = req.params;
  const { full_name, national_id, phone, email, address } = req.body;

  if (!full_name || !national_id || !phone || !email || !address) {
    return res.status(400).json({ message: "All fields are required." });
  }

  try {
    const [result] = await db.query(
      "UPDATE customer SET full_name=?, national_id=?, phone=?, email=?, address=? WHERE customer_id=?",
      [full_name, national_id, phone, email, address, id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Customer not found." });
    }
    return res
      .status(200)
      .json({ message: "Customer updated successfully." });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ message: "National ID or Email already exists." });
    }
    console.error("Update customer error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Delete customer - admin only
const deleteCustomer = async (req, res) => {
  const { id } = req.params;
  try {
    const [result] = await db.query(
      "DELETE FROM customer WHERE customer_id = ?",
      [id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Customer not found." });
    }
    return res
      .status(200)
      .json({ message: "Customer deleted successfully." });
  } catch (error) {
    console.error("Delete customer error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

module.exports = {
  getAllCustomers,
  getCustomerById,
  createCustomer,
  updateCustomer,
  deleteCustomer,
};