import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();

// --- CRITICAL FIX: Ensure email credentials are defined ---
const EMAIL_SERVICE = process.env.EMAIL_SERVICE;
const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_PASS = process.env.EMAIL_PASS;

if (!EMAIL_SERVICE || !EMAIL_USER || !EMAIL_PASS) {
  console.error('❌ FATAL ERROR: EMAIL_SERVICE, EMAIL_USER, or EMAIL_PASS environment variables are not defined for Nodemailer (sendOTP).');
  // In a production environment, you might want to exit the process here to prevent startup issues.
  // process.exit(1);
}

const transporter = nodemailer.createTransport({
  service: EMAIL_SERVICE, // e.g., 'gmail', 'SendGrid', 'Mailgun'
  auth: {
    user: EMAIL_USER,     // Your email address
    pass: EMAIL_PASS,     // Your email password or app-specific password
  },
});

// --- START CORRECTION: Explicitly type parameters and error handling ---
const sendOTP = async (email: string, otp: string): Promise<void> => { // Explicitly type 'email' and 'otp'
  const mailOptions = {
    from: `"BuildMart OTP" <${EMAIL_USER}>`, // Consistent sender name
    to: email,
    subject: 'Your BuildMart Email Verification OTP', // Consistent subject line
    html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #333;">
        <h2 style="color: #0056b3;">Welcome to BuildMart!</h2>
        <p>Thank you for registering. To complete your registration or verify your action, please use the following One-Time Password (OTP):</p>
        <p style="font-size: 24px; font-weight: bold; color: #4CAF50; background-color: #f0f0f0; padding: 10px; border-radius: 5px; display: inline-block;">${otp}</p>
        <p>This OTP is valid for 5 minutes.</p>
        <p>If you did not request this, please ignore this email.</p>
        <p>Best regards,</p>
        <p>The BuildMart Team</p>
      </div>
    `,
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log('✅ Email OTP sent successfully to:', email);
  } catch (error: unknown) { // Explicitly type 'error' as unknown
    console.error('❌ Error sending email OTP:', error);
    if (error instanceof Error) { // Type guard for Error object
      throw new Error(`Failed to send email OTP: ${error.message}`);
    } else {
      throw new Error('Failed to send email OTP: An unknown error occurred.');
    }
  }
};
// --- END CORRECTION ---

export default sendOTP;