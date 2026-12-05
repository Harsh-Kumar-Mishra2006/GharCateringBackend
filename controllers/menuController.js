const { Menu, FoodItem } = require('../models');

// ─────────────────────────────────────────────
// ADMIN: CREATE MENU (optionally with item ids)
// ─────────────────────────────────────────────
exports.createMenu = async (req, res) => {
  try {
    const { title, description, menuType, startTime, endTime, foodItemIds } = req.body;

    if (!title) return res.status(400).json({ message: 'Title is required' });

    const menu = await Menu.create({
      title, description, menuType, startTime, endTime
    });

    if (Array.isArray(foodItemIds) && foodItemIds.length > 0) {
      const items = await FoodItem.findAll({ where: { id: foodItemIds } });
      await menu.setItems(items);
    }

    const full = await Menu.findByPk(menu.id, {
      include: [{ model: FoodItem, as: 'items' }]
    });

    res.status(201).json({ message: 'Menu created', menu: full });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: UPDATE MENU DETAILS
// ─────────────────────────────────────────────
exports.updateMenu = async (req, res) => {
  try {
    const menu = await Menu.findByPk(req.params.id);
    if (!menu) return res.status(404).json({ message: 'Menu not found' });

    ['title', 'description', 'menuType', 'isActive', 'startTime', 'endTime']
      .forEach(f => {
        if (req.body[f] !== undefined) menu[f] = req.body[f];
      });

    await menu.save();
    res.json({ message: 'Menu updated', menu });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: ADD / REMOVE / REPLACE ITEMS IN MENU
// ─────────────────────────────────────────────
exports.addItemsToMenu = async (req, res) => {
  try {
    const { foodItemIds } = req.body;
    const menu = await Menu.findByPk(req.params.id);
    if (!menu) return res.status(404).json({ message: 'Menu not found' });
    if (!Array.isArray(foodItemIds) || foodItemIds.length === 0) {
      return res.status(400).json({ message: 'foodItemIds array is required' });
    }

    const items = await FoodItem.findAll({ where: { id: foodItemIds } });
    await menu.addItems(items);

    const updated = await Menu.findByPk(menu.id, {
      include: [{ model: FoodItem, as: 'items' }]
    });
    res.json({ message: 'Items added to menu', menu: updated });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

exports.removeItemsFromMenu = async (req, res) => {
  try {
    const { foodItemIds } = req.body;
    const menu = await Menu.findByPk(req.params.id);
    if (!menu) return res.status(404).json({ message: 'Menu not found' });
    if (!Array.isArray(foodItemIds) || foodItemIds.length === 0) {
      return res.status(400).json({ message: 'foodItemIds array is required' });
    }

    const items = await FoodItem.findAll({ where: { id: foodItemIds } });
    await menu.removeItems(items);

    const updated = await Menu.findByPk(menu.id, {
      include: [{ model: FoodItem, as: 'items' }]
    });
    res.json({ message: 'Items removed from menu', menu: updated });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: DELETE MENU
// ─────────────────────────────────────────────
exports.deleteMenu = async (req, res) => {
  try {
    const menu = await Menu.findByPk(req.params.id);
    if (!menu) return res.status(404).json({ message: 'Menu not found' });
    await menu.destroy();
    res.json({ message: 'Menu deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: LIST ALL MENUS (incl. inactive)
// ─────────────────────────────────────────────
exports.getAllMenusAdmin = async (req, res) => {
  try {
    const menus = await Menu.findAll({
      include: [{ model: FoodItem, as: 'items' }],
      order: [['createdAt', 'DESC']]
    });
    res.json({ count: menus.length, menus });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// PUBLIC: LIST ACTIVE MENUS (customer view)
// ─────────────────────────────────────────────
exports.getActiveMenus = async (req, res) => {
  try {
    const menus = await Menu.findAll({
      where: { isActive: true },
      include: [{
        model: FoodItem,
        as: 'items',
        where: { isAvailable: true },
        required: false   // LEFT JOIN — keep menus even if all items unavailable
      }],
      order: [['createdAt', 'DESC']]
    });
    res.json({ count: menus.length, menus });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// PUBLIC: GET SINGLE ACTIVE MENU
// ─────────────────────────────────────────────
exports.getMenuById = async (req, res) => {
  try {
    const menu = await Menu.findOne({
      where: { id: req.params.id, isActive: true },
      include: [{
        model: FoodItem,
        as: 'items',
        where: { isAvailable: true },
        required: false
      }]
    });
    if (!menu) return res.status(404).json({ message: 'Menu not found' });
    res.json({ menu });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};