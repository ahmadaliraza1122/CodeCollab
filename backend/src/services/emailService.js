const nodemailer = require('nodemailer');
const logger = require('./loggerService');

// Create email transporter
const createTransporter = () => {
  if (process.env.EMAIL_SERVICE === 'gmail') {
    return nodemailer.createTransporter({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
      }
    });
  } else if (process.env.EMAIL_SERVICE === 'sendgrid') {
    return nodemailer.createTransporter({
      host: 'smtp.sendgrid.net',
      port: 587,
      auth: {
        user: 'apikey',
        pass: process.env.SENDGRID_API_KEY
      }
    });
  } else {
    // Default to SMTP
    return nodemailer.createTransporter({
      host: process.env.SMTP_HOST || 'localhost',
      port: process.env.SMTP_PORT || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD
      }
    });
  }
};

const transporter = createTransporter();

// Email templates
const getVerificationEmailTemplate = (verificationToken) => {
  const verificationUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify-email?token=${verificationToken}`;

  return {
    subject: 'Verify your CodeCollab account',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Verify your CodeCollab account</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
          .header {
            text-align: center;
            margin-bottom: 30px;
          }
          .logo {
            font-size: 24px;
            font-weight: bold;
            color: #2563eb;
          }
          .button {
            display: inline-block;
            background-color: #2563eb;
            color: white;
            padding: 12px 24px;
            text-decoration: none;
            border-radius: 6px;
            margin: 20px 0;
          }
          .footer {
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #eee;
            font-size: 12px;
            color: #666;
            text-align: center;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo">CodeCollab</div>
        </div>

        <h2>Welcome to CodeCollab!</h2>
        <p>Thank you for signing up for CodeCollab, the collaborative IDE platform. To get started, please verify your email address by clicking the button below:</p>

        <div style="text-align: center;">
          <a href="${verificationUrl}" class="button">Verify Email Address</a>
        </div>

        <p>Or copy and paste this link into your browser:</p>
        <p style="word-break: break-all; color: #666;">${verificationUrl}</p>

        <p><strong>Note:</strong> This verification link will expire in 24 hours.</p>

        <p>If you didn't sign up for CodeCollab, you can safely ignore this email.</p>

        <div class="footer">
          <p>© 2024 CodeCollab. All rights reserved.</p>
          <p>If you have any questions, please contact our support team.</p>
        </div>
      </body>
      </html>
    `,
    text: `
      Welcome to CodeCollab!

      Thank you for signing up for CodeCollab. To get started, please verify your email address by visiting:

      ${verificationUrl}

      This verification link will expire in 24 hours.

      If you didn't sign up for CodeCollab, you can safely ignore this email.

      © 2024 CodeCollab. All rights reserved.
    `
  };
};

const getPasswordResetEmailTemplate = (resetToken) => {
  const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;

  return {
    subject: 'Reset your CodeCollab password',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Reset your CodeCollab password</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
          .header {
            text-align: center;
            margin-bottom: 30px;
          }
          .logo {
            font-size: 24px;
            font-weight: bold;
            color: #2563eb;
          }
          .button {
            display: inline-block;
            background-color: #dc2626;
            color: white;
            padding: 12px 24px;
            text-decoration: none;
            border-radius: 6px;
            margin: 20px 0;
          }
          .warning {
            background-color: #fef3c7;
            border: 1px solid #fbbf24;
            border-radius: 6px;
            padding: 12px;
            margin: 20px 0;
          }
          .footer {
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #eee;
            font-size: 12px;
            color: #666;
            text-align: center;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo">CodeCollab</div>
        </div>

        <h2>Reset your password</h2>
        <p>We received a request to reset the password for your CodeCollab account. Click the button below to reset your password:</p>

        <div style="text-align: center;">
          <a href="${resetUrl}" class="button">Reset Password</a>
        </div>

        <p>Or copy and paste this link into your browser:</p>
        <p style="word-break: break-all; color: #666;">${resetUrl}</p>

        <div class="warning">
          <strong>Important:</strong> This password reset link will expire in 10 minutes. If you didn't request a password reset, please ignore this email or contact support if you have concerns.
        </div>

        <div class="footer">
          <p>© 2024 CodeCollab. All rights reserved.</p>
          <p>If you have any questions, please contact our support team.</p>
        </div>
      </body>
      </html>
    `,
    text: `
      Reset your CodeCollab password

      We received a request to reset the password for your CodeCollab account. Visit this link to reset your password:

      ${resetUrl}

      Important: This password reset link will expire in 10 minutes. If you didn't request a password reset, please ignore this email or contact support if you have concerns.

      © 2024 CodeCollab. All rights reserved.
    `
  };
};

const getInvitationEmailTemplate = (projectName, inviterName, invitationUrl) => {
  return {
    subject: `You've been invited to collaborate on "${projectName}"`,
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Project Invitation - CodeCollab</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
          .header {
            text-align: center;
            margin-bottom: 30px;
          }
          .logo {
            font-size: 24px;
            font-weight: bold;
            color: #2563eb;
          }
          .button {
            display: inline-block;
            background-color: #10b981;
            color: white;
            padding: 12px 24px;
            text-decoration: none;
            border-radius: 6px;
            margin: 20px 0;
          }
          .project-info {
            background-color: #f8fafc;
            border-left: 4px solid #2563eb;
            padding: 16px;
            margin: 20px 0;
            border-radius: 0 6px 6px 0;
          }
          .footer {
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #eee;
            font-size: 12px;
            color: #666;
            text-align: center;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="logo">CodeCollab</div>
        </div>

        <h2>You're invited to collaborate!</h2>
        <p><strong>${inviterName}</strong> has invited you to collaborate on the project <strong>"${projectName}"</strong> on CodeCollab.</p>

        <div class="project-info">
          <h3>Project: ${projectName}</h3>
          <p>Join this collaborative IDE workspace to start coding together in real-time.</p>
        </div>

        <div style="text-align: center;">
          <a href="${invitationUrl}" class="button">Accept Invitation</a>
        </div>

        <p>Or copy and paste this link into your browser:</p>
        <p style="word-break: break-all; color: #666;">${invitationUrl}</p>

        <p>This invitation will expire in 7 days.</p>

        <div class="footer">
          <p>© 2024 CodeCollab. All rights reserved.</p>
          <p>If you have any questions, please contact our support team.</p>
        </div>
      </body>
      </html>
    `,
    text: `
      You're invited to collaborate!

      ${inviterName} has invited you to collaborate on the project "${projectName}" on CodeCollab.

      Join this collaborative IDE workspace to start coding together in real-time.

      Accept the invitation: ${invitationUrl}

      This invitation will expire in 7 days.

      © 2024 CodeCollab. All rights reserved.
    `
  };
};

// Send email functions
const sendEmail = async (to, emailTemplate) => {
  try {
    const mailOptions = {
      from: `"${process.env.EMAIL_FROM_NAME || 'CodeCollab'}" <${process.env.EMAIL_FROM_ADDRESS || 'noreply@codecollab.com'}>`,
      to,
      subject: emailTemplate.subject,
      html: emailTemplate.html,
      text: emailTemplate.text
    };

    const info = await transporter.sendMail(mailOptions);
    logger.info('Email sent successfully:', { messageId: info.messageId, to });
    return info;
  } catch (error) {
    logger.error('Failed to send email:', error);
    throw error;
  }
};

const sendVerificationEmail = async (email, verificationToken) => {
  const template = getVerificationEmailTemplate(verificationToken);
  return sendEmail(email, template);
};

const sendPasswordResetEmail = async (email, resetToken) => {
  const template = getPasswordResetEmailTemplate(resetToken);
  return sendEmail(email, template);
};

const sendInvitationEmail = async (email, projectName, inviterName, invitationUrl) => {
  const template = getInvitationEmailTemplate(projectName, inviterName, invitationUrl);
  return sendEmail(email, template);
};

// Bulk email sending for notifications
const sendBulkEmails = async (emails, emailTemplate) => {
  const results = [];

  for (const email of emails) {
    try {
      const result = await sendEmail(email, emailTemplate);
      results.push({ email, success: true, result });
    } catch (error) {
      results.push({ email, success: false, error: error.message });
    }
  }

  return results;
};

// Email queue for handling high-volume email sending
const emailQueue = [];
let isProcessingQueue = false;

const addToEmailQueue = async (emailData) => {
  emailQueue.push(emailData);

  if (!isProcessingQueue) {
    processEmailQueue();
  }
};

const processEmailQueue = async () => {
  if (emailQueue.length === 0) {
    isProcessingQueue = false;
    return;
  }

  isProcessingQueue = true;

  while (emailQueue.length > 0) {
    const emailData = emailQueue.shift();

    try {
      await sendEmail(emailData.to, emailData.template);
    } catch (error) {
      logger.error('Failed to send queued email:', { to: emailData.to, error: error.message });

      // Retry logic for failed emails
      if (emailData.retryCount < 3) {
        emailData.retryCount = (emailData.retryCount || 0) + 1;
        setTimeout(() => {
          emailQueue.push(emailData);
        }, 5000 * emailData.retryCount); // Exponential backoff
      }
    }

    // Rate limiting
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  isProcessingQueue = false;
};

module.exports = {
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendInvitationEmail,
  sendBulkEmails,
  addToEmailQueue,
  processEmailQueue
};