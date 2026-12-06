//index.js
const { sequelize } = require('../config/db');
const User = require('./User');
const FoodItem = require('./FoodItem');
const Menu = require('./Menu');
const Order = require('./Order');
const OrderItem = require('./OrderItem');
const Payment = require('./Payment');

// User <-> FoodItem
User.hasMany(FoodItem, { foreignKey: 'chefId', as: 'createdItems' });
FoodItem.belongsTo(User, { foreignKey: 'chefId', as: 'chef' });

// Menu <-> FoodItem (many-to-many)
Menu.belongsToMany(FoodItem, {
  through: 'menu_food_items',
  foreignKey: 'menuId',
  otherKey: 'foodItemId',
  as: 'items'
});
FoodItem.belongsToMany(Menu, {
  through: 'menu_food_items',
  foreignKey: 'foodItemId',
  otherKey: 'menuId',
  as: 'menus'
});

// Customer <-> Order
User.hasMany(Order, { foreignKey: 'customerId', as: 'orders' });
Order.belongsTo(User, { foreignKey: 'customerId', as: 'customer' });

// Chef <-> Order (optional attribution)
User.hasMany(Order, { foreignKey: 'chefId', as: 'chefOrders' });
Order.belongsTo(User, { foreignKey: 'chefId', as: 'chef' });

// Order <-> OrderItem
Order.hasMany(OrderItem, { foreignKey: 'orderId', as: 'items', onDelete: 'CASCADE' });
OrderItem.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

// OrderItem <-> FoodItem
FoodItem.hasMany(OrderItem, { foreignKey: 'foodItemId', as: 'orderLines' });
OrderItem.belongsTo(FoodItem, { foreignKey: 'foodItemId', as: 'foodItem' });

Order.hasOne(Payment, { foreignKey: 'orderId', as: 'payment' });
Payment.belongsTo(Order, { foreignKey: 'orderId', as: 'order' });

User.hasMany(Payment, { foreignKey: 'verifiedBy', as: 'verifiedPayments' });
Payment.belongsTo(User, { foreignKey: 'verifiedBy', as: 'verifier' });

module.exports = { sequelize, User, FoodItem, Menu, Order, OrderItem, Payment };
