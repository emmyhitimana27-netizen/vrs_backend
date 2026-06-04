const db = require("../config/db");

const getReport = async (req, res) => {
  const { search } = req.query;
  try {
    let query = `
      SELECT
        c.full_name         AS customer_fullname,
        c.national_id       AS customer_nationalid,
        c.phone             AS customer_phone,
        v.plate_number      AS vehicle_plate_number,
        v.brand             AS vehicle_brand,
        v.model             AS vehicle_model,
        v.purchase_year     AS year,
        v.vehicle_type      AS vehicle_type,
        rr.reservation_date AS reservation_date,
        rr.start_date       AS rental_start,
        rr.end_date         AS rental_end,
        rr.reservation_status,
        rr.rental_date,
        rr.return_date,
        rr.rental_fee,
        rr.rental_status
      FROM reservation_rental rr
      JOIN customer c ON rr.customer_id = c.customer_id
      JOIN vehicle v ON rr.plate_number = v.plate_number
    `;

    let params = [];

    if (search) {
      query += `
        WHERE c.full_name LIKE ?
           OR c.national_id LIKE ?
           OR c.phone LIKE ?
           OR v.plate_number LIKE ?
           OR v.brand LIKE ?
           OR v.model LIKE ?
           OR rr.reservation_status LIKE ?
           OR rr.rental_status LIKE ?
      `;
      const s = `%${search}%`;
      params = [s, s, s, s, s, s, s, s];
    }

    query += " ORDER BY rr.reservation_date DESC";

    const [rows] = await db.query(query, params);
    return res.status(200).json(rows);
  } catch (error) {
    console.error("Report error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

module.exports = { getReport };