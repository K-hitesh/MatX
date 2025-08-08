// D:\Building Materials\project\server\src\services\emailService.ts (Example filename)

import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

// It's generally best to call dotenv.config() only once in your main entry file (index.ts).
// However, leaving it here acts as a fallback if this module is imported directly
// without index.ts being fully initialized, or for testing this file in isolation.
dotenv.config();

// --- Access environment variables ---
// These are accessed here, but the broader checks might be elsewhere.
const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_PASS = process.env.EMAIL_PASS;
const EMAIL_FROM_ADDRESS = process.env.EMAIL_FROM || EMAIL_USER; // Use EMAIL_FROM if defined, else EMAIL_USER

// --- Local Check for this file's direct dependencies ---
// This check ensures that the Nodemailer transporter can be created with required auth.
// The "FATAL ERROR" you're seeing for 'EMAIL_SERVICE', 'EMAIL_HOST', 'EMAIL_PORT', 'EMAIL_FROM'
// is coming from somewhere *else* in your application's startup flow, not this specific check.
if (!EMAIL_USER || !EMAIL_PASS) {
  console.error('❌ FATAL ERROR: EMAIL_USER or EMAIL_PASS environment variables are not defined for Nodemailer (sendEmail).');
  // Since you said process.exit(1) is commented out here,
  // the server would proceed, but email sending would likely fail.
  // The actual FATAL_ERROR that stops your server is triggered by *other* missing vars like EMAIL_SERVICE,
  // which are checked elsewhere.
}


// Configure the Nodemailer transporter
const transporter = nodemailer.createTransport({
  service: 'gmail', // Explicitly using 'gmail' service as per your code
  auth: {
    user: EMAIL_USER,
    pass: EMAIL_PASS
  }
  // If you later decide to use custom SMTP (host/port), you'd change this to:
  // host: process.env.EMAIL_HOST,
  // port: parseInt(process.env.EMAIL_PORT || '587', 10),
  // secure: process.env.EMAIL_PORT === '465', // Use true for 465 (SSL), false for 587 (TLS/STARTTLS)
  // auth: {
  //   user: process.env.EMAIL_USER,
  //   pass: process.env.EMAIL_PASS,
  // },
});


/**
 * Sends an email using the configured Nodemailer transporter.
 * @param to - The recipient's email address.
 * @param subject - The subject line of the email.
 * @param html - The HTML content of the email.
 * @returns A Promise that resolves when the email is sent, or rejects on error.
 */
export const sendEmail = async (to: string, subject: string, html: string): Promise<void> => {
  // Ensure we have a sender address before sending
  if (!EMAIL_FROM_ADDRESS) {
      console.error('❌ Email send error: EMAIL_FROM address is not defined.');
      throw new Error('Failed to send email: Sender email address is missing.');
  }

  const mailOptions = {
    from: `"BuildMart" <${EMAIL_FROM_ADDRESS}>`, // Use the safely accessed variable
    to,
    subject,
    html
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ Email sent to ${to} (Subject: ${subject})`);
  } catch (err: unknown) {
    console.error('❌ Email send error:', err);
    if (err instanceof Error) {
      console.error('Error message:', err.message);
      // For more detailed Nodemailer errors, check 'err.responseCode' or 'err.response'
      if ('responseCode' in err) console.error('Nodemailer response code:', (err as any).responseCode);
      if ('response' in err) console.error('Nodemailer response:', (err as any).response);
      throw new Error(`Failed to send email: ${err.message}`);
    } else {
      throw new Error('Failed to send email: An unknown error occurred.');
    }
  }
};

// If you have a sendOTP function in this file, it might look like this:
// export const sendOTP = async (email: string, otp: string): Promise<void> => {
//    const subject = 'Your OTP for BuildMart';
//    const html = `<p>Your One-Time Password (OTP) is: <strong>${otp}</strong></p>`;
//
//    // The fatal error you're seeing for 'EMAIL_SERVICE' for sendOTP is likely here or its caller.
//    // If this function *itself* checks for EMAIL_SERVICE, add:
//    // if (!process.env.EMAIL_SERVICE) {
//    //     console.error('❌ FATAL ERROR: EMAIL_SERVICE environment variable is not defined for sendOTP.');
//    //     process.exit(1); // Or throw an error
//    // }
//
//    await sendEmail(email, subject, html);
// };