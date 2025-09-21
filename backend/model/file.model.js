import mongoose from "mongoose";

const fileSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  content: {
    type: String,
    default: '',
  },
  language: {
    type: String,
    default: 'javascript',
  },
  directory: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Directory',
    required: true,
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  editedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  },
  versionNumber: {
    type: Number,
    default: 1,
  },
  versions: [
    {
      versionNumber: Number,
      content: String,
      editedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      editedAt: { type: Date, default: Date.now }
    }
  ],
  isActive: {
    type: Boolean,
    default: true,
  },
  collaborators: [
    { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
  ],
  lastEditedAt: {
    type: Date,
    default: Date.now,
  },
}, { timestamps: true });

fileSchema.pre('save', function(next) {
  this.lastEditedAt = new Date();
  next();
});

const File = mongoose.model('File', fileSchema);
export default File;
