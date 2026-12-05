const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const { sequelize } = require('../config/db');

const BCRYPT_ROUNDS = 10;
const isBcryptHash = (s) => typeof s === 'string' && /^\$2[aby]\$\d{2}\$/.test(s);

const User = sequelize.define('User', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  name: { type: DataTypes.STRING, allowNull: false },
  email: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
    validate: { isEmail: true },
  },
  password: { type: DataTypes.STRING, allowNull: false },
  phone: { type: DataTypes.STRING, allowNull: true },
  role: {
    type: DataTypes.ENUM('admin', 'chef', 'customer'),
    allowNull: false,
    defaultValue: 'customer',
  },
  // NEW: distinguishes the two chef sides
  chefType: {
    type: DataTypes.ENUM('restaurant', 'housewife'),
    allowNull: true, // only set when role === 'chef'
  },
  specialty: { type: DataTypes.STRING, allowNull: true },
  address: { type: DataTypes.STRING, allowNull: true },
  mustChangePassword: { type: DataTypes.BOOLEAN, defaultValue: false },
  isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
}, {
  tableName: 'users',
  timestamps: true,
  hooks: {
    beforeCreate: async (user) => {
      if (user.password && !isBcryptHash(user.password)) {
        user.password = await bcrypt.hash(user.password, BCRYPT_ROUNDS);
      }
    },
    beforeUpdate: async (user) => {
      if (user.changed('password') && !isBcryptHash(user.password)) {
        user.password = await bcrypt.hash(user.password, BCRYPT_ROUNDS);
      }
    },
  },
});

User.prototype.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

User.prototype.toJSON = function () {
  const values = { ...this.get() };
  delete values.password;
  return values;
};

module.exports = User;