import mongoose from "mongoose";

const directorySchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true,
    },
    workspace: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Workspace',
        required: true,
    },
    parent: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Directory',
        default: null, // null means it's the root directory
    },
    subDirectories: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Directory',
        }
    ],
    files: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'File',
        }
    ],
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    collaborators: [
        {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User'
        }
    ],
    isActive: {
        type: Boolean,
        default: true, // soft delete
    },
    path: {
        type: String, // optional: store absolute path like '/src/components'
    },
    lastEditedAt: {
        type: Date,
        default: Date.now,
    }
}, { timestamps: true });

// Automatically update lastEditedAt before every save
directorySchema.pre('save', function (next) {
    this.lastEditedAt = new Date();
    next();
});

const Directory = mongoose.model('Directory', directorySchema);
export default Directory;
