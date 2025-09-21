import mongoose from "mongoose";

const workspaceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    trim: true,
    default: '',
  },
  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  members: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  ],
  rootDirectory: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Directory',
  },
  language: {
    type: String,
    default: 'javascript', // default language for new files or session
  },
  theme: {
    type: String,
    default: 'vs-dark', // default theme
  },
  code: {
    type: String,
    default: '// Start coding...', // initial code state
  },
  versions: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Version', // optional version history
    }
  ],
  isActive: {
    type: Boolean,
    default: true, // soft delete
  },
  lastEditedAt: {
    type: Date,
    default: Date.now,
  },
}, { timestamps: true });

// Automatically update lastEditedAt before save
workspaceSchema.pre('save', function (next) {
  this.lastEditedAt = new Date();
  next();
});

const Workspace = mongoose.model('Workspace', workspaceSchema);
export default Workspace;
