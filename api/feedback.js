import nodemailer from 'nodemailer';

export default async function handler(req, res) {
  // Only allow POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { name, rating, category, message } = req.body;

  if (!message?.trim()) {
    return res.status(400).json({ error: 'Feedback message is required.' });
  }

  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    return res.status(500).json({
      error: 'Email credentials not configured on the server.',
    });
  }

  const ratingNum  = Math.min(5, Math.max(1, Number(rating) || 3));
  const filledStar = '★'.repeat(ratingNum);
  const emptyStar  = '☆'.repeat(5 - ratingNum);
  const timestamp  = new Date().toLocaleString('en-IN', {
    dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Kolkata',
  });

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"></head>
<body style="margin:0;padding:0;background:#f5f0e8;font-family:'Helvetica Neue',Arial,sans-serif">
  <div style="max-width:600px;margin:48px auto;border-radius:20px;overflow:hidden;box-shadow:0 8px 32px rgba(0,0,0,0.12)">
    <div style="background:#0d0d0d;padding:40px 40px 32px;border-bottom:4px solid #e84c1e">
      <div style="font-size:11px;letter-spacing:4px;text-transform:uppercase;color:#e84c1e;margin-bottom:10px">EDU.Insight Dashboard</div>
      <h1 style="margin:0;font-size:26px;font-weight:800;color:#fff;letter-spacing:-0.5px">New Feedback Received</h1>
      <p style="margin:8px 0 0;font-size:13px;color:#888">${timestamp}</p>
    </div>
    <div style="background:#fff;padding:0">
      <table style="width:100%;border-collapse:collapse">
        <tr><td style="padding:20px 40px;border-bottom:1px solid #f0ece4">
          <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#999;margin-bottom:4px">Reviewer</div>
          <div style="font-size:16px;font-weight:700;color:#0d0d0d">${name?.trim() || '<span style="color:#bbb;font-weight:400">Anonymous</span>'}</div>
        </td></tr>
        <tr><td style="padding:20px 40px;border-bottom:1px solid #f0ece4">
          <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#999;margin-bottom:6px">Rating</div>
          <div style="font-size:28px;letter-spacing:3px;color:#d97706;line-height:1">${filledStar}<span style="color:#ddd">${emptyStar}</span></div>
          <div style="font-size:13px;color:#888;margin-top:4px">${ratingNum} out of 5</div>
        </td></tr>
        <tr><td style="padding:20px 40px;border-bottom:1px solid #f0ece4">
          <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#999;margin-bottom:4px">Category</div>
          <div style="font-size:15px;color:#0d0d0d;background:#f5f0e8;display:inline-block;padding:4px 12px;border-radius:6px;font-weight:600">${category || 'General'}</div>
        </td></tr>
        <tr><td style="padding:20px 40px 32px">
          <div style="font-size:10px;letter-spacing:2px;text-transform:uppercase;color:#999;margin-bottom:10px">Message</div>
          <div style="font-size:15px;line-height:1.75;color:#333;background:#fafafa;border-left:4px solid #e84c1e;padding:16px 20px;border-radius:0 8px 8px 0">${message.trim().replace(/\n/g, '<br>')}</div>
        </td></tr>
      </table>
    </div>
    <div style="background:#f5f0e8;padding:20px 40px;text-align:center;border-top:1px solid #e0d9cc">
      <p style="margin:0;font-size:12px;color:#999">Submitted via EDU.Insight Analytics Dashboard</p>
    </div>
  </div>
</body>
</html>`;

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });

  try {
    await transporter.sendMail({
      from:    `"EDU.Insight Dashboard" <${process.env.EMAIL_USER}>`,
      to:      process.env.EMAIL_TO || process.env.EMAIL_USER,
      subject: `[EDU.Insight] ${ratingNum}★ Feedback — ${category || 'General'}`,
      html,
    });
    return res.status(200).json({ success: true });
  } catch (err) {
    console.error('[Nodemailer]', err.message);
    let friendlyMsg = 'Failed to send email.';
    if (err.code === 'EAUTH' || err.responseCode === 535) {
      friendlyMsg = 'Gmail authentication failed. Check your App Password in Vercel environment variables.';
    } else if (err.code === 'ECONNREFUSED' || err.code === 'ETIMEDOUT') {
      friendlyMsg = 'Could not connect to Gmail SMTP. Check your internet/firewall.';
    }
    return res.status(500).json({ error: friendlyMsg });
  }
}
