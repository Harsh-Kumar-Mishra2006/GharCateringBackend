require('dotenv').config();
const { sequelize, User, FoodItem, Menu } = require('./models');

const seed = async () => {
  try {
    await sequelize.sync({ alter: true });

    const chef = await User.findOne({ where: { role: 'chef' } });

    const items = await FoodItem.bulkCreate([
      { name: 'Paneer Butter Masala', price: 250, category: 'Main Course', isVeg: true, chefId: chef?.id, preparationTime: 25 },
      { name: 'Chicken Biryani', price: 320, category: 'Main Course', isVeg: false, chefId: chef?.id, preparationTime: 40 },
      { name: 'Veg Spring Rolls', price: 120, category: 'Starters', isVeg: true, preparationTime: 15 },
      { name: 'Gulab Jamun', price: 80, category: 'Desserts', isVeg: true, preparationTime: 10 },
      { name: 'Masala Chai', price: 40, category: 'Beverages', isVeg: true, preparationTime: 5 },
    ], { returning: true });

    const lunchMenu = await Menu.create({
      title: 'Lunch Special',
      description: 'Freshly cooked lunch options',
      menuType: 'lunch',
      startTime: '11:00:00',
      endTime: '15:00:00'
    });
    await lunchMenu.setItems(items.slice(0, 3));

    const dessertMenu = await Menu.create({
      title: 'Sweet Treats',
      description: 'Desserts & beverages',
      menuType: 'all-day'
    });
    await dessertMenu.setItems(items.slice(3));

    console.log('Sample food items and menus seeded');
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
};
seed();