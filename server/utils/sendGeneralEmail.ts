// D:\Building Materials\project\server\utils\sendGeneralEmail.ts

import nodemailer from 'nodemailer';
import dotenv from 'dotenv';
dotenv.config();

// --- CRITICAL FIX: Ensure email credentials are defined ---
const EMAIL_SERVICE = process.env.EMAIL_SERVICE;
const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_PASS = process.env.EMAIL_PASS;

if (!EMAIL_SERVICE || !EMAIL_USER || !EMAIL_PASS) {
  console.error('❌ FATAL ERROR: EMAIL_SERVICE, EMAIL_USER, or EMAIL_PASS environment variables are not defined for general email sending.');
  // In a production environment, consider exiting the process.
  // process.exit(1);
}

const transporter = nodemailer.createTransport({
  service: EMAIL_SERVICE,
  auth: {
    user: EMAIL_USER,
    pass: EMAIL_PASS
  }
});
// --- END CRITICAL FIX ---

// --- Exported function for sending general emails with custom subject and HTML body ---
export const sendGeneralEmail = async (
  to: string,
  subject: string,
  html: string
): Promise<void> => {
  const mailOptions = {
    from: `"BuildMart" <${EMAIL_USER}>`, // Consistent sender name
    to,
    subject,
    html
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log(`✅ General email sent to ${to} with subject: "${subject}"`);
  } catch (err: unknown) {
    console.error('❌ General email send error:', err);
    if (err instanceof Error) {
      throw new Error(`Failed to send general email: ${err.message}`);
    } else {
      throw new Error('Failed to send general email: An unknown error occurred.');
    }
  }
};

// You can export this as default if that's your convention, but named export is also fine.
// export default sendGeneralEmail;