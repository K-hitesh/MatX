// D:\Building Materials\project\server\utils\sendInvoiceEmail.ts

import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
import { Buffer } from 'buffer'; // Import Buffer type

dotenv.config();

// --- CRITICAL FIX: Ensure email credentials are defined ---
const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_PASS = process.env.EMAIL_PASS;

if (!EMAIL_USER || !EMAIL_PASS) {
  console.error('❌ FATAL ERROR: EMAIL_USER or EMAIL_PASS environment variables are not defined for Nodemailer (sendInvoiceEmail).');
  // In a production environment, you might want to exit the process here.
  // process.exit(1);
}

const transporter = nodemailer.createTransport({
  service: 'gmail', // Or your SMTP service details
  auth: {
    user: EMAIL_USER, // Use the safely accessed variable
    pass: EMAIL_PASS // Use the safely accessed variable
  }
});
// --- END CRITICAL FIX ---

// --- START CORRECTION for TS7006: Parameter 'to' implicitly has an 'any' type. ---
export const sendInvoiceEmail = async (
    to: string,
    subject: string,
    html: string,
    attachmentBuffer: Buffer, // Explicitly type as Buffer
    filename: string
): Promise<nodemailer.SentMessageInfo> => { // Explicitly define return type
  const mailOptions = {
    from: `"BuildMart" <${EMAIL_USER}>`, // Use a consistent brand name like "BuildMart"
    to,
    subject,
    html,
    attachments: [{
      filename,
      content: attachmentBuffer,
      contentType: 'application/pdf' // Specify content type for PDF attachments
    }]
  };

  try {
    // Return the promise from sendMail directly, or await it.
    // Awaiting it allows for catching errors within this function.
    const info = await transporter.sendMail(mailOptions);
    console.log(`✅ Invoice email sent to ${to} with subject: ${subject}`);
    return info;
  } catch (err: unknown) { // Explicitly type 'err' as unknown
    console.error('❌ Invoice email send error:', err);
    if (err instanceof Error) {
      throw new Error(`Failed to send invoice email: ${err.message}`);
    } else {
      throw new Error('Failed to send invoice email: An unknown error occurred.');
    }
  }
};
// --- END CORRECTION ---