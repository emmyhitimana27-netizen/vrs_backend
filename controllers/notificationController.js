const db = require("../config/db");
const { computeRentalFee } = require("./feeHelper");

// Get auto-approve setting
const getAutoApprove = async () => {
  try {
    const [rows] = await db.query(
      "SELECT setting_value FROM app_settings WHERE setting_key = 'auto_approve_rentals'"
    );
    return rows.length > 0 && rows[0].setting_value === "on";
  } catch {
    return false;
  }
};

// Get notifications
const getNotifications = async (req, res) => {
  const { role, user_id } = req.session.user;
  try {
    let query = `
      SELECT n.*, u.username AS from_username
      FROM notification n
      JOIN users u ON n.from_user_id = u.user_id
    `;
    let params = [];

    if (role === "admin" || role === "staff") {
      query += ` WHERE n.to_role IN ('admin', 'staff', 'all') `;
    } else {
      query += ` WHERE n.from_user_id = ? `;
      params = [user_id];
    }

    query += " ORDER BY n.created_at DESC";
    const [rows] = await db.query(query, params);
    return res.status(200).json(rows);
  } catch (error) {
    console.error("Get notifications error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Get unread count
const getUnreadCount = async (req, res) => {
  const { role, user_id } = req.session.user;
  try {
    let query = `SELECT COUNT(*) AS count FROM notification WHERE status = 'unread'`;
    let params = [];

    if (role === "admin" || role === "staff") {
      query += ` AND to_role IN ('admin', 'staff', 'all')`;
    } else {
      query += ` AND from_user_id = ?`;
      params = [user_id];
    }

    const [rows] = await db.query(query, params);
    return res.status(200).json({ count: rows[0].count });
  } catch (error) {
    return res.status(500).json({ message: "Server error." });
  }
};

// Helper: create reservation and update vehicle
const createReservationAndBook = async (data) => {
  const now = new Date().toISOString().slice(0, 19).replace("T", " ");

  await db.query(
    `INSERT INTO reservation_rental
      (reservation_date, start_date, end_date, customer_id, plate_number,
       reservation_status, rental_date, rental_fee, rental_status)
     VALUES (?, ?, ?, ?, ?, 'Confirmed', ?, ?, 'Active')`,
    [
      now,
      data.start_date,
      data.end_date,
      data.customer_id,
      data.plate_number,
      now,
      data.rental_fee || 0,
    ]
  );

  await db.query(
    "UPDATE vehicle SET vehicle_status = 'Rented' WHERE plate_number = ?",
    [data.plate_number]
  );
};

// Send rental request
const sendRentalRequest = async (req, res) => {
  const { customer_id, plate_number, start_date, end_date } = req.body;
  const userId = req.session.user.user_id;

  if (!customer_id || !plate_number || !start_date || !end_date) {
    return res.status(400).json({ message: "All fields required." });
  }

  if (new Date(start_date) >= new Date(end_date)) {
    return res
      .status(400)
      .json({ message: "Start date must be before end date." });
  }

  try {
    // Check overlapping bookings
    const [overlaps] = await db.query(
      `SELECT reservation_id FROM reservation_rental
       WHERE plate_number = ?
       AND reservation_status IN ('Pending', 'Confirmed')
       AND (
         (start_date <= ? AND end_date >= ?)
         OR (start_date <= ? AND end_date >= ?)
         OR (start_date >= ? AND end_date <= ?)
       )`,
      [
        plate_number,
        end_date,
        start_date,
        start_date,
        start_date,
        start_date,
        end_date,
      ]
    );

    if (overlaps.length > 0) {
      return res.status(409).json({
        message:
          "Vehicle already booked during selected dates. Choose different dates.",
      });
    }

    // Get customer and vehicle names
    const [cust] = await db.query(
      "SELECT full_name FROM customer WHERE customer_id = ?",
      [customer_id]
    );
    const [veh] = await db.query(
      "SELECT brand, model, purchase_price, vehicle_type FROM vehicle WHERE plate_number = ?",
      [plate_number]
    );

    const custName = cust.length > 0 ? cust[0].full_name : "Unknown";
    const vehName =
      veh.length > 0 ? `${veh[0].brand} ${veh[0].model}` : plate_number;

    const rental_fee = computeRentalFee({
      purchase_price: veh.length > 0 ? veh[0].purchase_price : 0,
      vehicle_type: veh.length > 0 ? veh[0].vehicle_type : "",
      start_date,
      end_date,
    });

    const extraData = JSON.stringify({
      customer_id,
      plate_number,
      start_date,
      end_date,
      rental_fee,
    });

    const title = `Rental Request: ${custName} → ${plate_number}`;
    const message = `${custName} wants to rent ${vehName} (${plate_number}) from ${new Date(
      start_date
    ).toLocaleDateString("en-GB")} to ${new Date(
      end_date
    ).toLocaleDateString("en-GB")}. Fee: RWF ${Number(rental_fee).toLocaleString()}`;

    // Check if auto-approve is on
    const autoApprove = await getAutoApprove();

    if (autoApprove) {
      // Auto approve: create reservation directly
      await createReservationAndBook({
        customer_id,
        plate_number,
        start_date,
        end_date,
        rental_fee,
      });

      // Save notification as already approved
      await db.query(
        `INSERT INTO notification (type, from_user_id, to_role, title, message, status, extra_data)
         VALUES ('rental_request', ?, 'admin', ?, ?, 'approved', ?)`,
        [userId, `[AUTO] ${title}`, `[Auto-Approved] ${message}`, extraData]
      );

      return res.status(201).json({
        message:
          "Rental auto-approved! Vehicle is now booked.",
        auto_approved: true,
      });
    } else {
      // Normal flow: save as unread notification
      await db.query(
        `INSERT INTO notification (type, from_user_id, to_role, title, message, status, extra_data)
         VALUES ('rental_request', ?, 'admin', ?, ?, 'unread', ?)`,
        [userId, title, message, extraData]
      );

      return res.status(201).json({
        message: "Rental request sent! Waiting for approval.",
        auto_approved: false,
      });
    }
  } catch (error) {
    console.error("Rental request error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Approve rental request
const approveRentalRequest = async (req, res) => {
  const { id } = req.params;

  try {
    const [notifs] = await db.query(
      "SELECT * FROM notification WHERE notification_id = ? AND type = 'rental_request'",
      [id]
    );

    if (notifs.length === 0) {
      return res.status(404).json({ message: "Request not found." });
    }

    const notif = notifs[0];
    const data = JSON.parse(notif.extra_data);

    // Re-check overlapping
    const [overlaps] = await db.query(
      `SELECT reservation_id FROM reservation_rental
       WHERE plate_number = ?
       AND reservation_status IN ('Confirmed')
       AND rental_status IN ('Active')
       AND (
         (start_date <= ? AND end_date >= ?)
         OR (start_date <= ? AND end_date >= ?)
         OR (start_date >= ? AND end_date <= ?)
       )`,
      [
        data.plate_number,
        data.end_date,
        data.start_date,
        data.start_date,
        data.start_date,
        data.start_date,
        data.end_date,
      ]
    );

    if (overlaps.length > 0) {
      return res.status(409).json({
        message: "Cannot approve. Vehicle already booked during these dates.",
      });
    }

    await createReservationAndBook(data);

    await db.query(
      "UPDATE notification SET status = 'approved' WHERE notification_id = ?",
      [id]
    );

    return res
      .status(200)
      .json({ message: "Rental approved! Vehicle is now rented." });
  } catch (error) {
    console.error("Approve rental error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Reject
const rejectRentalRequest = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query(
      "UPDATE notification SET status = 'rejected' WHERE notification_id = ?",
      [id]
    );
    return res.status(200).json({ message: "Request rejected." });
  } catch (error) {
    console.error("Reject error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Mark as read
const markAsRead = async (req, res) => {
  const { id } = req.params;
  try {
    await db.query(
      "UPDATE notification SET status = 'read' WHERE notification_id = ?",
      [id]
    );
    return res.status(200).json({ message: "Marked as read." });
  } catch (error) {
    return res.status(500).json({ message: "Server error." });
  }
};

// Get settings
const getSettings = async (req, res) => {
  try {
    const [rows] = await db.query("SELECT * FROM app_settings");
    const settings = {};
    rows.forEach((r) => {
      settings[r.setting_key] = r.setting_value;
    });
    return res.status(200).json(settings);
  } catch (error) {
    console.error("Get settings error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

// Update settings
const updateSettings = async (req, res) => {
  const { auto_approve_rentals } = req.body;
  try {
    const val = auto_approve_rentals === true || auto_approve_rentals === "on" ? "on" : "off";
    await db.query(
      `INSERT INTO app_settings (setting_key, setting_value) 
       VALUES ('auto_approve_rentals', ?)
       ON DUPLICATE KEY UPDATE setting_value = ?`,
      [val, val]
    );
    return res
      .status(200)
      .json({ message: `Auto-approve is now ${val.toUpperCase()}.` });
  } catch (error) {
    console.error("Update settings error:", error);
    return res.status(500).json({ message: "Server error." });
  }
};

module.exports = {
  getNotifications,
  getUnreadCount,
  sendRentalRequest,
  approveRentalRequest,
  rejectRentalRequest,
  markAsRead,
  getSettings,
  updateSettings,
};