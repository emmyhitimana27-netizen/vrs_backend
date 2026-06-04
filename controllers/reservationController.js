const db = require("../config/db");
const { computeRentalFee } = require("./feeHelper");

const getVehicleRentalFee = async ({ plate_number, start_date, end_date }) => {
  if (!plate_number || !start_date || !end_date) return 0;
  const [rows] = await db.query(
    "SELECT purchase_price, vehicle_type FROM vehicle WHERE plate_number = ?",
    [plate_number]
  );
  if (rows.length === 0) return 0;
  return computeRentalFee({
    purchase_price: rows[0].purchase_price,
    vehicle_type: rows[0].vehicle_type,
    start_date,
    end_date,
  });
};

// Get all reservations
const getAllReservations = async (req, res) => {
  const { search } = req.query;
  try {
    let query = `
      SELECT 
        rr.*,
        c.full_name, c.national_id, c.phone,
        v.brand, v.model, v.purchase_year, v.vehicle_type
      FROM reservation_rental rr
      JOIN customer c ON rr.customer_id = c.customer_id
      JOIN vehicle v ON rr.plate_number = v.plate_number
    `;
    let params = [];

    if (search) {
      query += ` WHERE c.full_name LIKE ? OR c.national_id LIKE ?
                 OR rr.plate_number LIKE ? OR v.brand LIKE ?
                 OR rr.reservation_status LIKE ? OR rr.rental_status LIKE ?`;
      const s = `%${search}%`;
      params = [s, s, s, s, s, s];
    }

    query += " ORDER BY rr.created_at DESC";
    const [rows] = await db.query(query, params);
    return res.status(200).json(rows);
  } catch (error) {
    console.error("Get reservations error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Get single reservation
const getReservationById = async (req, res) => {
  const { id } = req.params;
  try {
    const [rows] = await db.query(
      `SELECT rr.*, c.full_name, c.national_id, c.phone,
              v.brand, v.model, v.purchase_year, v.vehicle_type
       FROM reservation_rental rr
       JOIN customer c ON rr.customer_id = c.customer_id
       JOIN vehicle v ON rr.plate_number = v.plate_number
       WHERE rr.reservation_id = ?`,
      [id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ message: "Reservation not found." });
    }
    return res.status(200).json(rows[0]);
  } catch (error) {
    console.error("Get reservation error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};


const createReservation = async (req, res) => {
  const {
    reservation_date,
    start_date,
    end_date,
    customer_id,
    plate_number,
    reservation_status,
    rental_date,
    return_date,
    rental_status,
  } = req.body;

  if (
    !reservation_date ||
    !start_date ||
    !end_date ||
    !customer_id ||
    !plate_number
  ) {
    return res
      .status(400)
      .json({ message: "Required fields are missing." });
  }

  const computedFee = await getVehicleRentalFee({
    plate_number,
    start_date,
    end_date,
  });

  try {
    const [result] = await db.query(
      `INSERT INTO reservation_rental
        (reservation_date, start_date, end_date, customer_id, plate_number,
         reservation_status, rental_date, return_date, rental_fee, rental_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        reservation_date,
        start_date,
        end_date,
        customer_id,
        plate_number,
        reservation_status || "Pending",
        rental_date || null,
        return_date || null,
        computedFee,
        rental_status || "Not Rented",
      ]
    );
    return res.status(201).json({
      message: "Reservation created successfully.",
      reservation_id: result.insertId,
    });
  } catch (error) {
    console.error("Create reservation error:", error);
    if (error.sqlMessage) {
      return res.status(400).json({ message: error.sqlMessage });
    }
    return res.status(500).json({ message: "Server error." });
  }
};


const updateReservation = async (req, res) => {
  const { id } = req.params;
  const {
    reservation_date,
    start_date,
    end_date,
    customer_id,
    plate_number,
    reservation_status,
    rental_date,
    return_date,
    rental_status,
  } = req.body;

  const computedFee = await getVehicleRentalFee({
    plate_number,
    start_date,
    end_date,
  });

  try {
    const [result] = await db.query(
      `UPDATE reservation_rental SET
        reservation_date=?, start_date=?, end_date=?, customer_id=?,
        plate_number=?, reservation_status=?, rental_date=?, return_date=?,
        rental_fee=?, rental_status=?
       WHERE reservation_id=?`,
      [
        reservation_date,
        start_date,
        end_date,
        customer_id,
        plate_number,
        reservation_status,
        rental_date || null,
        return_date || null,
        computedFee,
        rental_status,
        id,
      ]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Reservation not found." });
    }
    return res
      .status(200)
      .json({ message: "Reservation updated successfully." });
  } catch (error) {
    console.error("Update reservation error:", error);
    if (error.sqlMessage) {
      return res.status(400).json({ message: error.sqlMessage });
    }
    return res.status(500).json({ message: "Server error." });
  }
};


const deleteReservation = async (req, res) => {
  const { id } = req.params;
  try {
    const [result] = await db.query(
      "DELETE FROM reservation_rental WHERE reservation_id = ?",
      [id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ message: "Reservation not found." });
    }
    return res
      .status(200)
      .json({ message: "Reservation deleted successfully." });
  } catch (error) {
    console.error("Delete reservation error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

module.exports = {
  getAllReservations,
  getReservationById,
  createReservation,
  updateReservation,
  deleteReservation,
};