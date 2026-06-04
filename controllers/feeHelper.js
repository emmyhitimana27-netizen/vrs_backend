const SERVICE_RATE_BY_TYPE = {
  Sedan: 0.015,
  SUV: 0.02,
  Truck: 0.025,
  Van: 0.018,
  Minivan: 0.018,
  MiniBus: 0.02,
  Bus: 0.03,
};

const calculateRentalDays = (startDate, endDate) => {
  const start = new Date(startDate);
  const end = new Date(endDate);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return 0;
  }
  const diffMs = end.getTime() - start.getTime();
  if (diffMs <= 0) {
    return 1;
  }
  return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
};

const getServiceRate = (vehicleType) => {
  return SERVICE_RATE_BY_TYPE[vehicleType] || 0.015;
};

const computeRentalFee = ({ purchase_price = 0, vehicle_type, start_date, end_date }) => {
  const days = calculateRentalDays(start_date, end_date);
  const rate = getServiceRate(vehicle_type);
  return Math.round((Number(purchase_price) || 0) * rate * days);
};

module.exports = {
  calculateRentalDays,
  computeRentalFee,
};