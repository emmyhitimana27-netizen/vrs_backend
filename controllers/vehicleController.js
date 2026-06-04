const db = require("../config/db");

// Get all vehicles
const getAllVehicles = async (req, res) => {
  const { search } = req.query;
  try {
    let query = "SELECT * FROM vehicle";
    let params = [];

    if (search) {
      query +=
        " WHERE plate_number LIKE ? OR brand LIKE ? OR model LIKE ? OR vehicle_type LIKE ?";
      const s = `%${search}%`;
      params = [s, s, s, s];
    }

    query += " ORDER BY created_at DESC";
    const [rows] = await db.query(query, params);
    return res.status(200).json(rows);
  } catch (error) {
    console.error("Get vehicles error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Get single vehicle
const getVehicleById = async (req, res) => {
  const { plate } = req.params;
  try {
    const [rows] = await db.query(
      "SELECT * FROM vehicle WHERE plate_number = ?",
      [plate]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "Vehicle not found." });
    }
    return res.status(200).json(rows[0]);
  } catch (error) {
    console.error("Get vehicle error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Create vehicle - admin and staff
const createVehicle = async (req, res) => {
  const {
    plate_number,
    brand,
    model,
    purchase_year,
    vehicle_type,
    purchase_price,
    vehicle_status,
  } = req.body;

  if (
    !plate_number ||
    !brand ||
    !model ||
    !purchase_year ||
    !vehicle_type ||
    !purchase_price
  ) {
    return res.status(400).json({ message: "All fields are required." });
  }

  try {
    await db.query(
      "INSERT INTO vehicle (plate_number, brand, model, purchase_year, vehicle_type, purchase_price, vehicle_status) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        plate_number,
        brand,
        model,
        purchase_year,
        vehicle_type,
        purchase_price,
        vehicle_status || "Available",
      ]
    );
    return res
      .status(201)
      .json({ message: "Vehicle created successfully." });
  } catch (error) {
    if (error.code === "ER_DUP_ENTRY") {
      return res
        .status(409)
        .json({ message: "Plate number already exists." });
    }
    console.error("Create vehicle error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Update vehicle - admin and staff
const updateVehicle = async (req, res) => {
  const { plate } = req.params;
  const {
    brand,
    model,
    purchase_year,
    vehicle_type,
    purchase_price,
    vehicle_status,
  } = req.body;

  try {
    const [result] = await db.query(
      "UPDATE vehicle SET brand=?, model=?, purchase_year=?, vehicle_type=?, purchase_price=?, vehicle_status=? WHERE plate_number=?",
      [
        brand,
        model,
        purchase_year,
        vehicle_type,
        purchase_price,
        vehicle_status,
        plate,
      ]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Vehicle not found." });
    }
    return res
      .status(200)
      .json({ message: "Vehicle updated successfully." });
  } catch (error) {
    console.error("Update vehicle error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Delete vehicle - admin only
const deleteVehicle = async (req, res) => {
  const { plate } = req.params;
  try {
    const [result] = await db.query(
      "DELETE FROM vehicle WHERE plate_number = ?",
      [plate]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Vehicle not found." });
    }
    return res
      .status(200)
      .json({ message: "Vehicle deleted successfully." });
  } catch (error) {
    console.error("Delete vehicle error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

module.exports = {
  getAllVehicles,
  getVehicleById,
  createVehicle,
  updateVehicle,
  deleteVehicle,
};