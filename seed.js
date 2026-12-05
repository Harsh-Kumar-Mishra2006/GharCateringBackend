require('dotenv').config();
const { sequelize } = require('./config/database');
const { User } = require('./models');

const seed = async () => {
  try {
    await sequelize.sync({ alter: true });
    console.log('Tables synced');

    const adminExists = await User.findOne({ where: { role: 'admin' } });
    if (!adminExists) {
      await User.create({
        name: 'Super Admin',
        email: 'admin@fooddelivery.com',
        password: 'Admin@123',
        role: 'admin'
      });
      console.log('Default admin created: admin@fooddelivery.com / Admin@123');
    } else {
      console.log('Admin already exists');
    }

    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};

seed();