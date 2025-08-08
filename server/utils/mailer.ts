// D:\Building Materials\project\server\utils\mailer.ts

import nodemailer from 'nodemailer';
import { Buffer } from 'buffer'; // Import Buffer type (Node.js global, but explicit import is harmless)
import dotenv from 'dotenv'; // Import dotenv to ensure environment variables are loaded if this file is run independently

dotenv.config(); // Load environment variables (important if this util is called before server.ts)

// --- CRITICAL FIX: Ensure email credentials and configuration are defined and typed correctly ---
const EMAIL_HOST = process.env.EMAIL_SERVICE_HOST; // Changed to EMAIL_SERVICE_HOST for consistency with .env standard
const EMAIL_PORT = process.env.EMAIL_SERVICE_PORT; // Changed to EMAIL_SERVICE_PORT
const EMAIL_SECURE_ENV = process.env.EMAIL_SERVICE_SECURE; // Use a distinct variable name for clarity if it's explicitly 'true'/'false'
const EMAIL_USER = process.env.EMAIL_SERVICE_USER; // Changed to EMAIL_SERVICE_USER
const EMAIL_PASS = process.env.EMAIL_SERVICE_PASS; // Changed to EMAIL_SERVICE_PASS
const SENDER_EMAIL = process.env.SENDER_EMAIL; // Changed to SENDER_EMAIL as per .env standard

// --- Basic validation for critical environment variables at module load time ---
if (!EMAIL_HOST || !EMAIL_PORT || !EMAIL_USER || !EMAIL_PASS || !SENDER_EMAIL) {
    console.error('❌ FATAL ERROR: One or more critical email environment variables are not defined.');
    console.error('Missing: EMAIL_SERVICE_HOST, EMAIL_SERVICE_PORT, EMAIL_SERVICE_USER, EMAIL_SERVICE_PASS, SENDER_EMAIL in .env');
    // In a production environment, uncommenting process.exit(1) is recommended to prevent silent failures.
    // process.exit(1);
}

// Convert EMAIL_PORT to number and EMAIL_SECURE_ENV to boolean reliably
const parsedEmailPort = parseInt(EMAIL_PORT || '587'); // Parse port as a number, provide default
const isEmailSecure = EMAIL_SECURE_ENV === 'true' || parsedEmailPort === 465; // 'true' string or default for port 465

// --- Nodemailer Transporter Configuration ---
const transporter = nodemailer.createTransport({
    host: EMAIL_HOST,
    port: parsedEmailPort,
    secure: isEmailSecure, // Use the parsed boolean value
    auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASS // Use App Password for Gmail/Outlook if 2FA is on
    },
    // Optional: Add logging for debugging in development. Uncomment for verbose output.
    // debug: process.env.NODE_ENV === 'development',
    // logger: process.env.NODE_ENV === 'development'
});

// --- Function to send email with optional PDF attachment ---
// @param to: Recipient email address
// @param subject: Email subject line
// @param htmlContent: HTML content for the email body
// @param pdfBuffer: Buffer containing the PDF data (e.g., invoice)
// @param filename: Desired filename for the PDF attachment (e.g., 'invoice.pdf')
// @returns Promise<nodemailer.SentMessageInfo> for success/failure tracking
export const sendInvoiceEmail = async (
    to: string,
    subject: string,
    htmlContent: string,
    pdfBuffer: Buffer,
    filename: string
): Promise<nodemailer.SentMessageInfo> => {
    try {
        // Double-check SENDER_EMAIL inside the function for robustness
        if (!SENDER_EMAIL) {
            throw new Error('Email sender (SENDER_EMAIL) environment variable is not configured. Cannot send email.');
        }

        const mailOptions = {
            from: `"BuildMart Orders" <${SENDER_EMAIL}>`, // Use SENDER_EMAIL for the 'from' address
            to, // Recipient email address
            subject,
            html: htmlContent, // HTML content for the email body
            attachments: [
                {
                    filename,
                    content: pdfBuffer,
                    contentType: 'application/pdf'
                }
            ]
        };

        const info = await transporter.sendMail(mailOptions);

        console.log(`Email sent successfully to ${to}. Message ID: ${info.messageId}`);
        return info; // Returns info object with messageId, response, etc.
    } catch (error: unknown) {
        console.error('Error sending invoice email:', error);
        // Provide a more specific error message based on the error type
        if (error instanceof Error) {
            throw new Error(`Failed to send invoice email: ${error.message}. Please check Nodemailer configuration and network.`);
        } else {
            throw new Error('Failed to send invoice email: An unknown error occurred.');
        }
    }
};