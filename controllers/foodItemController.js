const { FoodItem, Menu, User } = require('../models');
const { Op } = require('sequelize');

// ─────────────────────────────────────────────
// ADMIN: CREATE FOOD ITEM
// ─────────────────────────────────────────────
exports.createFoodItem = async (req, res) => {
  try {
    const {
      name, description, price, category, imageUrl,
      isVeg, isAvailable, preparationTime, chefId
    } = req.body;

    if (!name || price === undefined || !category) {
      return res.status(400).json({ message: 'Name, price, and category are required' });
    }
    if (Number(price) < 0) {
      return res.status(400).json({ message: 'Price cannot be negative' });
    }

    // If chefId supplied, verify it's a chef
    if (chefId) {
      const chef = await User.findOne({ where: { id: chefId, role: 'chef' } });
      if (!chef) return res.status(400).json({ message: 'Invalid chefId' });
    }

    const item = await FoodItem.create({
      name,
      description,
      price,
      category,
      imageUrl,
      isVeg: isVeg ?? true,
      isAvailable: isAvailable ?? true,
      preparationTime,
      chefId: chefId || null
    });

    res.status(201).json({ message: 'Food item created', item });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: UPDATE FOOD ITEM
// ─────────────────────────────────────────────
exports.updateFoodItem = async (req, res) => {
  try {
    const item = await FoodItem.findByPk(req.params.id);
    if (!item) return res.status(404).json({ message: 'Food item not found' });

    const fields = [
      'name', 'description', 'price', 'category',
      'imageUrl', 'isVeg', 'isAvailable', 'preparationTime', 'chefId'
    ];
    fields.forEach(f => {
      if (req.body[f] !== undefined) item[f] = req.body[f];
    });

    await item.save();
    res.json({ message: 'Food item updated', item });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: DELETE FOOD ITEM
// ─────────────────────────────────────────────
exports.deleteFoodItem = async (req, res) => {
  try {
    const item = await FoodItem.findByPk(req.params.id);
    if (!item) return res.status(404).json({ message: 'Food item not found' });

    await item.destroy();
    res.json({ message: 'Food item deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: TOGGLE AVAILABILITY (quick toggle)
// ─────────────────────────────────────────────
exports.toggleAvailability = async (req, res) => {
  try {
    const item = await FoodItem.findByPk(req.params.id);
    if (!item) return res.status(404).json({ message: 'Food item not found' });

    item.isAvailable = !item.isAvailable;
    await item.save();
    res.json({ message: 'Availability toggled', isAvailable: item.isAvailable });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// PUBLIC (CUSTOMER): LIST AVAILABLE FOOD ITEMS
//   ?category=Starters&isVeg=true&search=paneer&page=1&limit=10
// ─────────────────────────────────────────────
exports.getAvailableFoodItems = async (req, res) => {
  try {
    const { category, isVeg, search, page = 1, limit = 20 } = req.query;
    const where = { isAvailable: true };

    if (category) where.category = category;
    if (isVeg !== undefined) where.isVeg = isVeg === 'true';
    if (search) where.name = { [Op.like]: `%${search}%` };

    const offset = (Number(page) - 1) * Number(limit);

    const { count, rows } = await FoodItem.findAndCountAll({
      where,
      include: [{ model: User, as: 'chef', attributes: ['id', 'name', 'specialty'] }],
      limit: Number(limit),
      offset,
      order: [['category', 'ASC'], ['name', 'ASC']]
    });

    res.json({
      total: count,
      page: Number(page),
      pages: Math.ceil(count / limit),
      items: rows
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// PUBLIC: GET SINGLE FOOD ITEM
// ─────────────────────────────────────────────
exports.getFoodItemById = async (req, res) => {
  try {
    const item = await FoodItem.findByPk(req.params.id, {
      include: [{ model: User, as: 'chef', attributes: ['id', 'name', 'specialty'] }]
    });
    if (!item || !item.isAvailable) {
      return res.status(404).json({ message: 'Food item not found' });
    }
    res.json({ item });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// PUBLIC: GROUPED BY CATEGORY (great for customer UI)
// ─────────────────────────────────────────────
exports.getFoodItemsGroupedByCategory = async (req, res) => {
  try {
    const items = await FoodItem.findAll({
      where: { isAvailable: true },
      order: [['category', 'ASC'], ['name', 'ASC']]
    });

    const grouped = items.reduce((acc, item) => {
      if (!acc[item.category]) acc[item.category] = [];
      acc[item.category].push(item);
      return acc;
    }, {});

    res.json({ categories: grouped });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};

// ─────────────────────────────────────────────
// ADMIN: LIST ALL ITEMS (incl. unavailable)
// ─────────────────────────────────────────────
exports.getAllFoodItemsAdmin = async (req, res) => {
  try {
    const items = await FoodItem.findAll({
      include: [{ model: User, as: 'chef', attributes: ['id', 'name'] }],
      order: [['createdAt', 'DESC']]
    });
    res.json({ count: items.length, items });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};