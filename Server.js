require('dotenv').config();
const express = require('express');
const path = require('path');
const rateLimit = require('express-rate-limit');
const { Resend } = require('resend');

const app = express();
const PORT = process.env.PORT || 3000;

const resend = new Resend(process.env.RESEND_API_KEY);

// ── Middleware ──
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Basic rate limiting so the form can't be spammed
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,                   // 5 submissions per IP per window
  message: { success: false, error: 'Too many messages sent. Please try again later.' }
});

// ── Simple validators ──
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ── Contact form endpoint ──
app.post('/api/contact', contactLimiter, async (req, res) => {
  try {
    const { name, email, message } = req.body || {};

    if (!name || !email || !message) {
      return res.status(400).json({ success: false, error: 'Name, email, and message are all required.' });
    }
    if (name.length > 100 || message.length > 3000) {
      return res.status(400).json({ success: false, error: 'Input too long.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ success: false, error: 'Please enter a valid email address.' });
    }

    await resend.emails.send({
      from: process.env.FROM_EMAIL,            // e.g. "Portfolio <onboarding@resend.dev>" or your verified domain sender
      to: process.env.TO_EMAIL,                 // your inbox, e.g. waghgayatri3434@gmail.com
      reply_to: email,
      subject: `New portfolio message from ${name}`,
      html: `
        <div style="font-family: sans-serif; line-height:1.6;">
          <h2>New message from your portfolio site</h2>
          <p><strong>Name:</strong> ${escapeHtml(name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(email)}</p>
          <p><strong>Message:</strong></p>
          <p>${escapeHtml(message).replace(/\n/g, '<br>')}</p>
        </div>
      `
    });

    return res.json({ success: true });
  } catch (err) {
    console.error('Contact form error:', err);
    return res.status(500).json({ success: false, error: 'Failed to send message. Please try again later.' });
  }
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Fallback: serve index.html for the root (and any unknown non-API route)
app.get('/*splat', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Portfolio server running on port ${PORT}`);
});