import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
    match: [/.+@.+\..+/, "Please enter a valid email address"]
  },
  passwordHash: {
    type: String,
    length: {
      min: 8,
      max: 128
    },
    required: true
  },
  role: {
    type: String,
    enum: ['admin', 'user'],
    default: 'user'
  },
  lastLogin: {
    type: Date
  },
  lastActiveAt: {
    type: Date
  },
  isActive: {
    type: Boolean,
    default: true
  },
  deletedAt: {
    type: Date
  },
  profilePicture: {
    type: String,
    default: 'https://i.pinimg.com/474x/27/5f/99/275f99923b080b18e7b474ed6155a17f.jpg?nii=t'
  },
  bio: {
    type: String,
    default: ''
  },
  githubProfile: {
    type: String,
    default: ''
  },
  linkedinProfile: {
    type: String,
    default: ''
  },
  themePreference: {
    type: String,
    enum: ['light', 'dark'],
    default: 'dark'
  },
  roomsJoined: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace'
    }
  ],
  createdWorkspaces: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace'
    }
  ],
}, { timestamps: true });

// Index email for fast queries
userSchema.index({ email: 1 });

const User = mongoose.model('User', userSchema);
export default User;
