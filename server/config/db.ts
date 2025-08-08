// server/config/db.ts
import mongoose, { ConnectOptions } from 'mongoose'; // Import ConnectOptions from mongoose

const connectDB = async () => {
  try {
    // --- START CORRECTION for TS2345: Argument of type 'string | undefined' is not assignable to parameter of type 'string'. ---
    // Check if MONGO_URI is defined before attempting to connect.
    // This is the most robust way to handle potentially undefined environment variables.
    if (!process.env.MONGO_URI) {
      console.error('❌ FATAL ERROR: MONGO_URI environment variable is not defined.');
      process.exit(1); // Exit the application if a critical environment variable is missing
    }
    // --- END CORRECTION for TS2345 ---

    const conn = await mongoose.connect(process.env.MONGO_URI, {
      // useNewUrlParser and useUnifiedTopology are largely deprecated in Mongoose 6+
      // If you are using an older version of Mongoose, keep them.
      // If using Mongoose 6+, you can often remove them as they are default behavior now.
      useNewUrlParser: true,
      useUnifiedTopology: true,
    } as ConnectOptions); // Add 'as ConnectOptions' to explicitly type the options object

    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);
  } catch (error: unknown) { // --- START CORRECTION for TS18046: 'error' is of type 'unknown'. ---
    // TypeScript 4.4+ infers catch clause variables as 'unknown'.
    // We need to narrow the type before accessing properties like 'message'.
    if (error instanceof Error) {
      console.error(`❌ MongoDB connection error: ${error.message}`);
    } else {
      // Handle cases where the caught error is not an instance of Error
      console.error('❌ MongoDB connection error: An unexpected error occurred.');
    }
    // --- END CORRECTION for TS18046 ---
    process.exit(1);
  }
};

export default connectDB;