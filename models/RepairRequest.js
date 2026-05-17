import mongoose from 'mongoose';

const RepairRequestSchema = new mongoose.Schema(
  {
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email'],
    },
    phone: {
      type: String,
      required: true,
      match: [/^\d{10}$/, 'Please provide a valid 10-digit phone number'],
    },
    deviceModel: {
      type: String,
      required: true,
      trim: true,
    },
    issue: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['pending', 'in-progress', 'completed', 'cancelled'],
      default: 'pending',
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium',
    },
    estimatedCost: {
      type: Number,
      default: null,
    },
    actualCost: {
      type: Number,
      default: null,
    },
    notes: {
      type: String,
      default: '',
    },
    timeline: {
      createdAt: {
        type: Date,
        default: Date.now,
      },
      assignedAt: Date,
      completedAt: Date,
    },
  },
  { timestamps: true }
);

export default mongoose.model('RepairRequest', RepairRequestSchema);
