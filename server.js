import express from 'express';
import nodemailer from 'nodemailer';
import cors from 'cors';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname  = dirname(__filename);

const app = express();

app.use(cors({ origin: ['http://localhost:5173', 'http://localhost:4173'] }));
app.use(express.json());

// ── Startup credential check ────────────────────────────────────────────────
if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
  console.warn('\n  ⚠  WARNING: EMAIL_USER or EMAIL_PASS is not set in your .env file.');
  console.warn('  ⚠  Feedback emails will NOT be sent until you configure these.\n');
}

// ── Nodemailer transporter ──────────────────────────────────────────────────
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Verify SMTP connection on startup (non-fatal — just logs)
transporter.verify(err => {
  if (err) {
    console.error('  ✗ SMTP not ready:', err.message);
    console.error('  → Check EMAIL_USER and EMAIL_PASS in your .env file\n');
  } else {
    console.log('  ✓ SMTP connection verified — ready to send emails\n');
  }
});

// ── POST /api/feedback ──────────────────────────────────────────────────────
app.post('/api/feedback', async (req, res) => {
  const { name, rating, category, message } = req.body;

  if (!message?.trim()) {
    return res.status(400).json({ error: 'Feedback message is required.' });
  }

  const ratingNum  = Math.min(5, Math.max(1, Number(rating) || 3));
  const filledStar = '★'.repeat(ratingNum);
  const emptyStar  = '☆'.repeat(5 - ratingNum);
  const timestamp  = new Date().toLocaleString('en-IN', {
    dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Kolkata'
  });

  const html = `
<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f0e8;font-family:'Helvetica Neue',Arial,sans-serif">
  <div style="max-width:600px;margin:48px auto;border-radius:20px;overflow:hidden;box-shadow:0 8px 32px rgba(0,0,0,0.12)">

    <!-- Header -->
    <div style="background:#0d0d0d;padding:40px 40px 32px;border-bottom:4px solid #e84c1e">
      <div style="font-size:11px;letter-spacing:4px;text-transform:uppercase;color:#e84c1e;margin-bottom:10px">EDU.Insight Dashboard</div>
      <h1 style="margin:0;font-size:26px;font-weight:800;color:#ffffff;letter-spacing:-0.5px">New Feedback Received</h1>
      <p style="margin:8px 0 0;font-size:13px;color:#888">${timestamp}</p>
    </div>

    <!-- Body -->
    <div style="background:#ffffff;padding:0">
      <table style="width:100%;border-collapse:collapse">
        <tr>
          <td style="padding:20px 40px;border-bottom:1px solid #f0ece4;width:100px;vertical-align:top">
            <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#999;margin-bottom:4px">Reviewer</div>
            <div style="font-size:16px;font-weight:700;color:#0d0d0d">${name?.trim() || '<span style="color:#bbb;font-weight:400">Anonymous</span>'}</div>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 40px;border-bottom:1px solid #f0ece4">
            <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#999;margin-bottom:6px">Rating</div>
            <div style="font-size:28px;letter-spacing:3px;color:#d97706;line-height:1">${filledStar}<span style="color:#ddd">${emptyStar}</span></div>
            <div style="font-size:13px;color:#888;margin-top:4px">${ratingNum} out of 5</div>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 40px;border-bottom:1px solid #f0ece4">
            <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#999;margin-bottom:4px">Category</div>
            <div style="font-size:15px;color:#0d0d0d;background:#f5f0e8;display:inline-block;padding:4px 12px;border-radius:6px;font-weight:600">${category || 'General'}</div>
          </td>
        </tr>
        <tr>
          <td style="padding:20px 40px 32px">
            <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#999;margin-bottom:10px">Message</div>
            <div style="font-size:15px;line-height:1.75;color:#333;background:#fafafa;border-left:4px solid #e84c1e;padding:16px 20px;border-radius:0 8px 8px 0">${message.trim().replace(/\n/g, '<br>')}</div>
          </td>
        </tr>
      </table>
    </div>

    <!-- Footer -->
    <div style="background:#f5f0e8;padding:20px 40px;text-align:center;border-top:1px solid #e0d9cc">
      <p style="margin:0;font-size:12px;color:#999">This feedback was submitted via the EDU.Insight Analytics Dashboard.</p>
    </div>
  </div>
</body>
</html>`;

  // Guard: credentials not configured
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    return res.status(500).json({
      error: 'Email credentials not configured. Please create a .env file with EMAIL_USER and EMAIL_PASS.',
    });
  }

  try {
    await transporter.sendMail({
      from:    `"EduInsights Dashboard" <${process.env.EMAIL_USER}>`,
      to:      process.env.EMAIL_TO || process.env.EMAIL_USER,
      subject: `[EduInsights] ${ratingNum}\u2605 Feedback \u2014 ${category || 'General'}`,
      html,
    });
    return res.json({ success: true });
  } catch (err) {
    console.error('[Nodemailer Error]', err.message);

    let friendlyMsg = 'Failed to send email.';
    if (err.code === 'EAUTH' || err.responseCode === 535) {
      friendlyMsg = 'Gmail authentication failed. Check that EMAIL_PASS is a valid App Password (not your main password).';
    } else if (err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT') {
      friendlyMsg = 'Could not connect to Gmail SMTP. Check your internet connection.';
    }

    return res.status(500).json({ error: friendlyMsg });
  }
});

// ── Health check ────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`\n  ✦ EduInsights API  →  http://localhost:${PORT}\n`);
});
