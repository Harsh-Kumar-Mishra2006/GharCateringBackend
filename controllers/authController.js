const { Op } = require('sequelize');
const { User } = require('../models');
const generateToken = require('../utils/generateToken');

const normalizeEmail = (email) => String(email || '').trim().toLowerCase();
const normalizePhone = (phone) => String(phone || '').replace(/[\s\-()]/g, '');
const isValidEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const isValidPhone = (p) => /^[0-9]{10,15}$/.test(p);

// ─────────────────────────────────────────────
// SHARED: register helper
// ─────────────────────────────────────────────
async function registerUserWithRole(payload, res) {
  const { name, email, password, phone, address, role, chefType, specialty } = payload;

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'Name, email, and password are required' });
  }
  if (!isValidEmail(normalizeEmail(email))) {
    return res.status(400).json({ message: 'Invalid email format' });
  }
  if (password.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  const normalized = normalizeEmail(email);
  const existing = await User.findOne({ where: { email: normalized } });
  if (existing) return res.status(400).json({ message: 'Email already registered' });

  const user = await User.create({
    name: String(name).trim(),
    email: normalized,
    password,
    phone: phone ? normalizePhone(phone) : null,
    address: address || null,
    role,
    chefType: role === 'chef' ? chefType : null,
    specialty: specialty || null,
    mustChangePassword: false,
  });

  const token = generateToken(user);
  return res.status(201).json({ message: 'Registration successful', user, token });
}

// ─────────────────────────────────────────────
// CUSTOMER REGISTRATION
// ─────────────────────────────────────────────
exports.registerCustomer = async (req, res) => {
  try {
    const { name, email, password, phone, address } = req.body;
    return await registerUserWithRole(
      { name, email, password, phone, address, role: 'customer' },
      res
    );
  } catch (error) {
    console.error('[registerCustomer]', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// ADMIN REGISTRATION (self-service)
// ─────────────────────────────────────────────
exports.registerAdmin = async (req, res) => {
  try {
    const { name, email, password, phone, address } = req.body;
    return await registerUserWithRole(
      { name, email, password, phone, address, role: 'admin' },
      res
    );
  } catch (error) {
    console.error('[registerAdmin]', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// LOGIN — email for restaurant/admin/customer,
//         email OR phone for housewife
// ─────────────────────────────────────────────
exports.login = async (req, res) => {
  try {
    const { identifier, email, password } = req.body;
    // accept both `identifier` and `email` for backward-compat
    const loginId = String(identifier || email || '').trim();
    if (!loginId || !password) {
      return res.status(400).json({ message: 'Email/Phone and password are required' });
    }

    // Build possible lookup values
    const emailVal = normalizeEmail(loginId);
    const phoneVal = normalizePhone(loginId);
    const looksLikePhone = isValidPhone(phoneVal) && !loginId.includes('@');

    let user;
    if (looksLikePhone) {
      // Housewives can log in with phone
      user = await User.findOne({
        where: { phone: phoneVal, role: 'chef', chefType: 'housewife' },
      });
    } else {
      user = await User.findOne({ where: { email: emailVal } });
    }

    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Guard: restaurant chefs & others must use email only
    if (looksLikePhone && !(user.chefType === 'housewife')) {
      return res.status(401).json({ message: 'Phone login only allowed for housewife chefs' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) return res.status(401).json({ message: 'Invalid credentials' });

    const token = generateToken(user);
    res.json({
      message: 'Login successful',
      user,
      token,
      mustChangePassword: !!user.mustChangePassword,
    });
  } catch (error) {
    console.error('[login]', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// ADMIN: CREATE CHEF (restaurant or housewife)
// ─────────────────────────────────────────────
exports.createChef = async (req, res) => {
  try {
    const { name, email, password, phone, specialty, address, chefType } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required' });
    }
    if (!isValidEmail(normalizeEmail(email))) {
      return res.status(400).json({ message: 'Invalid email format' });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters' });
    }
    if (!['restaurant', 'housewife'].includes(chefType)) {
      return res.status(400).json({ message: 'chefType must be "restaurant" or "housewife"' });
    }

    // Housewife chefs REQUIRE a phone (they can log in with it)
    const normalizedPhone = phone ? normalizePhone(phone) : null;
    if (chefType === 'housewife') {
      if (!normalizedPhone || !isValidPhone(normalizedPhone)) {
        return res.status(400).json({
          message: 'Housewife chefs require a valid phone number (they can log in with it)',
        });
      }
      // ensure phone is unique among housewife chefs
      const phoneTaken = await User.findOne({
        where: { phone: normalizedPhone, role: 'chef', chefType: 'housewife' },
      });
      if (phoneTaken) {
        return res.status(400).json({ message: 'Phone already registered to another housewife chef' });
      }
    }

    const normalized = normalizeEmail(email);
    const existing = await User.findOne({ where: { email: normalized } });
    if (existing) return res.status(400).json({ message: 'Email already registered' });

    const chef = await User.create({
      name: String(name).trim(),
      email: normalized,
      password,
      phone: normalizedPhone,
      specialty: specialty || null,
      address: address || null,
      role: 'chef',
      chefType,
      mustChangePassword: false,
    });

    res.status(201).json({
      message: 'Chef created successfully. Share these credentials with the chef.',
      chef,
      credentials: {
        email: chef.email,
        phone: chef.phone,
        password,
        loginWith: chefType === 'housewife' ? ['email', 'phone'] : ['email'],
      },
    });
  } catch (error) {
    console.error('[createChef]', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// ADMIN: LIST ALL CHEFS (optionally filtered by chefType)
// ─────────────────────────────────────────────
exports.getAllChefs = async (req, res) => {
  try {
    const where = { role: 'chef' };
    if (req.query.chefType) where.chefType = req.query.chefType;

    const chefs = await User.findAll({
      where,
      order: [['createdAt', 'DESC']],
    });
    res.json({ count: chefs.length, chefs });
  } catch (error) {
    console.error('[getAllChefs]', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// ADMIN: UPDATE CHEF
// ─────────────────────────────────────────────
exports.updateChef = async (req, res) => {
  try {
    const chef = await User.findOne({ where: { id: req.params.id, role: 'chef' } });
    if (!chef) return res.status(404).json({ message: 'Chef not found' });

    const allowed = ['name', 'phone', 'specialty', 'address', 'isActive', 'chefType'];
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) chef[field] = req.body[field];
    });

    // housewife must keep a valid phone
    if (chef.chefType === 'housewife') {
      const p = normalizePhone(chef.phone);
      if (!isValidPhone(p)) {
        return res.status(400).json({ message: 'Housewife chefs require a valid phone number' });
      }
      chef.phone = p;
    }

    if (req.body.password !== undefined) {
      if (typeof req.body.password !== 'string' || req.body.password.length < 6) {
        return res.status(400).json({ message: 'Password must be at least 6 characters' });
      }
      chef.password = req.body.password;
    }

    await chef.save();
    res.json({ message: 'Chef updated', chef });
  } catch (error) {
    console.error('[updateChef]', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// ADMIN: DEACTIVATE CHEF
// ─────────────────────────────────────────────
exports.deleteChef = async (req, res) => {
  try {
    const chef = await User.findOne({ where: { id: req.params.id, role: 'chef' } });
    if (!chef) return res.status(404).json({ message: 'Chef not found' });

    chef.isActive = false;
    await chef.save();
    res.json({ message: 'Chef deactivated' });
  } catch (error) {
    console.error('[deleteChef]', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// GET CURRENT USER
// ─────────────────────────────────────────────
exports.getMe = async (req, res) => {
  res.json({ user: req.user });
};

// ─────────────────────────────────────────────
// CHANGE PASSWORD
// ─────────────────────────────────────────────
exports.changePassword = async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ message: 'Old and new passwords are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }

    const user = await User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    const isMatch = await user.comparePassword(oldPassword);
    if (!isMatch) return res.status(401).json({ message: 'Old password is incorrect' });

    user.password = newPassword;
    user.mustChangePassword = false;
    await user.save();

    res.json({ message: 'Password updated successfully' });
  } catch (error) {
    console.error('[changePassword]', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// ─────────────────────────────────────────────
// ADMIN: LIST ALL USERS (with pagination & filtering)
// ─────────────────────────────────────────────
exports.getAllUsers = async (req, res) => {
  try {
    // 1. Setup pagination (default: page 1, 20 users per page)
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const offset = (page - 1) * limit;

    // 2. Setup filtering (e.g., ?role=customer or ?role=chef)
    const where = {};
    if (req.query.role) {
      where.role = req.query.role;
    }
    // Optional: Search by name or email
    if (req.query.search) {
      const { Op } = require('sequelize'); // Ensure Op is imported
      where[Op.or] = [
        { name: { [Op.like]: `%${req.query.search}%` } },
        { email: { [Op.like]: `%${req.query.search}%` } },
        { phone: { [Op.like]: `%${req.query.search}%` } },
      ];
    }

    // 3. Fetch from DB
    const { count, rows } = await User.findAndCountAll({
      where,
      order: [['createdAt', 'DESC']], // Newest first
      limit,
      offset,
    });

    // 4. Return response
    res.json({
      total: count,
      page,
      pages: Math.ceil(count / limit),
      users: rows,
    });
  } catch (error) {
    console.error('[getAllUsers]', error);
    res.status(500).json({ message: 'Server error' });
  }
};