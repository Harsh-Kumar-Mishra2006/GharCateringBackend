const generateOrderNumber = () => {
  const d = new Date();
  const y = d.getFullYear().toString().slice(-2);
  const m = (d.getMonth() + 1).toString().padStart(2, '0');
  const day = d.getDate().toString().padStart(2, '0');
  const rand = Math.floor(100000 + Math.random() * 900000);
  return `ORD${y}${m}${day}${rand}`;
};

module.exports = generateOrderNumber;