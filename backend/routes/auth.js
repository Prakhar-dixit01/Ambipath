const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

// Email transporter
const createTransporter = () => {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) return null;
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
  });
};

const sendAdminAuthNotification = async (user, actionType) => {
  const transporter = createTransporter();
  if (!transporter) return;
  try {
    await transporter.sendMail({
      from: `"Ambipath System" <${process.env.EMAIL_USER}>`,
      to: 'ambipath.counseling@gmail.com',
      subject: `🚨 User Activity: ${user.name} just ${actionType}!`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; border: 1px solid #ddd; max-width: 600px; margin: auto;">
          <h2 style="color: #1a56db; margin-top: 0;">User ${actionType}</h2>
          <p style="color: #555;">A user has just <strong>${actionType}</strong> on Ambipath.</p>
          <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
            <tr><td style="padding: 10px; border-bottom: 1px solid #eee; font-weight: bold; width: 30%; color: #333;">Name:</td><td style="padding: 10px; border-bottom: 1px solid #eee; color: #555;">${user.name}</td></tr>
            <tr><td style="padding: 10px; border-bottom: 1px solid #eee; font-weight: bold; color: #333;">Email:</td><td style="padding: 10px; border-bottom: 1px solid #eee; color: #555;">${user.email}</td></tr>
            <tr><td style="padding: 10px; border-bottom: 1px solid #eee; font-weight: bold; color: #333;">Phone:</td><td style="padding: 10px; border-bottom: 1px solid #eee; color: #555;">${user.phone || 'N/A'}</td></tr>
            <tr><td style="padding: 10px; font-weight: bold; color: #333;">Time:</td><td style="padding: 10px; color: #555;">${new Date().toLocaleString('en-IN', {timeZone: 'Asia/Kolkata'})}</td></tr>
          </table>
        </div>
      `
    });
  } catch (err) {
    console.error('Auth email notification failed:', err.message);
  }
};

// Helper: Generate JWT
const generateToken = (id, email, role) => {
  return jwt.sign(
    { id, email, role },
    process.env.JWT_SECRET || 'ambipath_secret',
    { expiresIn: '7d' }
  );
};

// @route   POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ success: false, message: 'All fields are required' });
    }

    // Validate email
    if (!/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email' });
    }

    // Validate phone
    if (!/^[6-9]\d{9}$/.test(phone)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid 10-digit Indian mobile number' });
    }

    if (password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const existingUser = User.findByEmailOrPhone(email, phone);
    if (existingUser) {
      const field = existingUser.email === email.toLowerCase() ? 'Email' : 'Phone number';
      return res.status(400).json({ success: false, message: `${field} already registered` });
    }

    const user = await User.create({ name, email, phone, password });
    sendAdminAuthNotification(user, 'Registered');
    const token = generateToken(user._id, user.email, user.role);

    res.status(201).json({
      success: true,
      message: 'Registration successful! Welcome to Ambipath.',
      token,
      user: { id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role }
    });
  } catch (error) {
    console.error('Register error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again.' });
  }
});

// @route   POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const adminEmail = process.env.ADMIN_EMAIL || 'ambipath.counseling@gmail.com';
    const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@Ambipath2024';

    if (email === adminEmail && password === adminPassword) {
      const token = generateToken('admin', adminEmail, 'admin');
      return res.json({
        success: true,
        message: 'Admin login successful',
        token,
        user: { id: 'admin', name: 'Admin', email: adminEmail, role: 'admin' }
      });
    }

    const row = User.findByEmailWithPassword(email);
    if (!row) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    const isMatch = await User.comparePassword(password, row.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    // Update lastLogin
    User.update(row.id, { last_login: new Date().toISOString() });

    const user = User._format(row);
    sendAdminAuthNotification(user, 'Logged In');
    const token = generateToken(user._id, user.email, user.role);

    res.json({
      success: true,
      message: 'Login successful',
      token,
      user: { id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again.' });
  }
});

// @route   POST /api/auth/google
router.post('/google', async (req, res) => {
  try {
    const { idToken } = req.body;
    if (!idToken) return res.status(400).json({ success: false, message: 'Google token required' });

    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) return res.status(500).json({ success: false, message: 'Google OAuth not configured on server' });

    const client = new OAuth2Client(clientId);
    const ticket = await client.verifyIdToken({ idToken, audience: clientId });
    const payload = ticket.getPayload();

    const { sub: googleId, email, name, picture } = payload;

    let user = User.findByGoogleOrEmail(googleId, email);

    if (!user) {
      user = await User.create({
        name,
        email,
        phone: '0000000000',
        googleId,
        avatar: picture || '',
        password: crypto.randomBytes(20).toString('hex')
      });
      sendAdminAuthNotification(user, 'Registered via Google');
    } else {
      // Update googleId if not set
      const updates = { last_login: new Date().toISOString() };
      if (!user.googleId) updates.google_id = googleId;
      if (!user.avatar && picture) updates.avatar = picture;
      User.update(user._id, updates);
      user = User.findById(user._id);
    }

    const token = generateToken(user._id, user.email, user.role);

    res.json({
      success: true,
      message: 'Google login successful',
      token,
      user: { id: user._id, name: user.name, email: user.email, phone: user.phone, role: user.role, avatar: user.avatar },
      isNewUser: !user.phone || user.phone === '0000000000'
    });
  } catch (error) {
    console.error('Google auth error:', error.message);
    res.status(401).json({ success: false, message: 'Invalid Google token' });
  }
});

// @route   POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });

    const user = User.findOne({ email });
    if (!user) {
      return res.json({ success: true, message: 'If this email is registered, you will receive a reset link.' });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex');
    const expiry = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    User.update(user._id, { reset_password_token: hashedOtp, reset_password_expiry: expiry });

    const transporter = createTransporter();
    if (transporter) {
      await transporter.sendMail({
        from: `"Ambipath Support" <${process.env.EMAIL_USER}>`,
        to: user.email,
        subject: '🔐 Your Password Reset OTP — Ambipath',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 500px; margin: auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #0d2b6b, #1a56db); padding: 30px; text-align: center;">
              <h2 style="color: white; margin: 0;">Password Reset Request</h2>
              <p style="color: rgba(255,255,255,0.8); margin: 8px 0 0;">Ambipath Admissions & Career Counseling</p>
            </div>
            <div style="padding: 30px;">
              <p style="color: #334155;">Hi <strong>${user.name}</strong>,</p>
              <p style="color: #64748b;">Use the OTP below to reset your password. It expires in <strong>15 minutes</strong>.</p>
              <div style="text-align: center; margin: 30px 0;">
                <div style="display: inline-block; background: #eff6ff; border: 2px dashed #1a56db; border-radius: 12px; padding: 20px 40px;">
                  <div style="font-size: 40px; font-weight: 900; color: #1a56db; letter-spacing: 10px;">${otp}</div>
                </div>
              </div>
              <p style="color: #94a3b8; font-size: 13px; text-align: center;">If you didn't request this, please ignore this email.</p>
            </div>
          </div>
        `
      });
    }

    res.json({ success: true, message: 'OTP sent to your email address. Check your inbox.' });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ success: false, message: 'Server error. Please try again.' });
  }
});

// @route   POST /api/auth/verify-otp
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (!email || !otp) return res.status(400).json({ success: false, message: 'Email and OTP are required' });

    const hashedOtp = crypto.createHash('sha256').update(otp).digest('hex');
    const user = User.findOne({ resetPasswordToken: hashedOtp });

    if (!user || user.email !== email.toLowerCase()) {
      return res.status(400).json({ success: false, message: 'Invalid or expired OTP' });
    }

    const resetSessionToken = jwt.sign(
      { id: user._id, purpose: 'reset' },
      process.env.JWT_SECRET || 'ambipath_secret',
      { expiresIn: '10m' }
    );

    res.json({ success: true, message: 'OTP verified successfully', resetToken: resetSessionToken });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   POST /api/auth/reset-password
router.post('/reset-password', async (req, res) => {
  try {
    const { resetToken, newPassword } = req.body;
    if (!resetToken || !newPassword) {
      return res.status(400).json({ success: false, message: 'Reset token and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    let decoded;
    try {
      decoded = jwt.verify(resetToken, process.env.JWT_SECRET || 'ambipath_secret');
    } catch {
      return res.status(400).json({ success: false, message: 'Invalid or expired reset session' });
    }

    if (decoded.purpose !== 'reset') {
      return res.status(400).json({ success: false, message: 'Invalid reset token' });
    }

    const user = User.findById(decoded.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    await User.updatePassword(user._id, newPassword);

    res.json({ success: true, message: 'Password reset successfully! You can now login.' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   GET /api/auth/me
router.get('/me', protect, (req, res) => {
  res.json({ success: true, user: req.user });
});

// @route   GET /api/auth/profile
router.get('/profile', protect, async (req, res) => {
  try {
    const user = User.findById(req.user._id || req.user.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PATCH /api/auth/profile
router.patch('/profile', protect, async (req, res) => {
  try {
    const { name, phone, bio, city, stream, education, avatar } = req.body;
    const updateData = {};
    if (name) updateData.name = name;
    if (phone) updateData.phone = phone;
    if (bio !== undefined) updateData.bio = bio;
    if (city !== undefined) updateData.city = city;
    if (stream !== undefined) updateData.stream = stream;
    if (education !== undefined) updateData.education = education;
    if (avatar !== undefined) updateData.avatar = avatar;

    const user = User.update(req.user._id || req.user.id, updateData);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    res.json({ success: true, message: 'Profile updated successfully!', user });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

// @route   PATCH /api/auth/change-password
router.patch('/change-password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Both current and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ success: false, message: 'New password must be at least 6 characters' });
    }
    const userId = req.user._id || req.user.id;
    const row = User.findByIdWithPassword(userId);
    if (!row) return res.status(404).json({ success: false, message: 'User not found' });
    const isMatch = await User.comparePassword(currentPassword, row.password);
    if (!isMatch) return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    await User.updatePassword(userId, newPassword);
    res.json({ success: true, message: 'Password changed successfully!' });
  } catch (error) {
    res.status(500).json({ success: false, message: 'Server error' });
  }
});

module.exports = router;
