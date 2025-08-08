import mongoose from 'mongoose';

// Define the schema for a single item within the layout
const LayoutItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  image: { type: String, required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true },
  isArEnabled: { type: Boolean, default: false },
  x: { type: Number, required: true },
  y: { type: Number, required: true },
  scale: { type: Number, required: true },
  rotation: { type: Number, required: true },
  visible: { type: Boolean, default: true },
  glbUrl: { type: String }, // URL to the GLB model for AR
}, { _id: false }); // Do not create _id for subdocuments unless explicitly needed

// Define the main RoomLayout schema
const RoomLayoutSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', // Reference to your User model
    required: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  screenshotUrl: {
    type: String,
    required: false, // Make it optional if you want to save layouts without a screenshot initially
  },
  layoutItems: {
    type: [LayoutItemSchema], // Array of LayoutItem subdocuments
    default: [],
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

// Update `updatedAt` on save
RoomLayoutSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

// Ensure unique name per user for layouts (optional, but good for organization)
RoomLayoutSchema.index({ userId: 1, name: 1 }, { unique: true });

const RoomLayout = mongoose.models.RoomLayout || mongoose.model('RoomLayout', RoomLayoutSchema);

export default RoomLayout;
