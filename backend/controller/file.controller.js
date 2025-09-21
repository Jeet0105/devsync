import File from '../model/file.model.js';
import Directory from '../model/directory.model.js';

export const createFile = async (req, res) => {
  const { name, content = '', language = 'javascript', directory: directoryId } = req.body;
  const createdBy = req.user.userId;

  if (!name || !directoryId) {
    return res.status(400).json({ error: 'File name and directory ID are required.' });
  }

  try {
    // Validate parent directory and access
    const directory = await Directory.findOne({
      _id: directoryId,
      isActive: true,
      collaborators: createdBy
    });

    if (!directory) {
      return res.status(403).json({ error: 'Access denied or invalid directory.' });
    }

    // Prevent duplicate file names in same directory
    const existing = await File.findOne({
      name: name.trim(),
      directory: directoryId,
      isActive: true,
    });

    if (existing) {
      return res.status(409).json({ error: 'A file with this name already exists in this directory.' });
    }

    // Create and save the file
    const newFile = new File({
      name: name.trim(),
      content,
      language,
      directory: directoryId,
      createdBy,
      collaborators: [createdBy],
    });

    await newFile.save();

    // Link file to directory
    await Directory.findByIdAndUpdate(directoryId, {
      $push: { files: newFile._id }
    });

    return res.status(201).json({
      success: true,
      message: 'File created successfully',
      data: newFile
    });

  } catch (error) {
    console.error('❌ Error creating file:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

export const getFileById = async (req, res) => {
    const { fileId } = req.params;
    const userId = req.user.userId;

    try {
        const file = await File.findOne({
            _id: fileId,
            isActive: true,
            collaborators: userId
        }).populate('createdBy', 'username email')
          .populate('editedBy', 'username email')
          .populate('directory', 'name');
        if (!file) {
            return res.status(404).json({ error: 'File not found or access denied.' });
        }
        return res.status(200).json({
            success: true,
            data: file
        });
    } catch (error) {
        console.error('❌ Error fetching file:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const updateFile = async (req, res) => {
    const { fileId } = req.params;
    const { content, language } = req.body;
    const userId = req.user.userId;
    if (content === undefined && language === undefined) {
        return res.status(400).json({ error: 'At least one of content or language must be provided for update.' });
    }
    try {
        const file = await File.findOne({
            _id: fileId,
            isActive: true,
            collaborators: userId
        });
        if (!file) {
            return res.status(404).json({ error: 'File not found or access denied.' });
        }
        // Save current state to versions before updating
        file.versions.push({
            versionNumber: file.versionNumber,
            content: file.content,
            editedBy: file.editedBy,
            editedAt: new Date()
        });
        if (content !== undefined) file.content = content;
        if (language !== undefined) file.language = language;
        file.editedBy = userId;
        file.versionNumber += 1;
        await file.save();
        return res.status(200).json({
            success: true,
            message: 'File updated successfully',
            data: file
        });
    } catch (error) {
        console.error('❌ Error updating file:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const deleteFile = async (req, res) => {
    const { fileId } = req.params;
    const userId = req.user.userId;
    try {
        const file = await File.findOne({
            _id: fileId,
            isActive: true,
            collaborators: userId
        });
        if (!file) {
            return res.status(404).json({ error: 'File not found or access denied.' });
        }
        file.isActive = false;
        await file.save();
        // Optionally, remove file reference from directory
        await Directory.findByIdAndUpdate(file.directory, {
            $pull: { files: file._id }
        });
        return res.status(200).json({
            success: true,
            message: 'File deleted successfully'
        });
    } catch (error) {
        console.error('❌ Error deleting file:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const listFilesInDirectory = async (req, res) => {
    const { directoryId } = req.params;
    const userId = req.user.userId;
    try {
        // Validate directory access
        const directory = await Directory.findOne({
            _id: directoryId,
            isActive: true,
            collaborators: userId
        });
        if (!directory) {
            return res.status(403).json({ error: 'Access denied or invalid directory.' });
        }
        const files = await File.find({
            directory: directoryId,
            isActive: true,
            collaborators: userId
        }).select('name language versionNumber lastEditedAt createdBy editedBy').populate('createdBy', 'username').populate('editedBy', 'username');
        return res.status(200).json({
            success: true,
            data: files
        });
    } catch (error) {
        console.error('❌ Error listing files:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const renameFile = async (req, res) => {
    const { fileId } = req.params;
    const { newName } = req.body;
    const userId = req.user.userId;
    if (!newName || !newName.trim()) {
        return res.status(400).json({ error: 'New file name is required.' });
    }
    try {
        const file = await File.findOne({
            _id: fileId,
            isActive: true,
            collaborators: userId
        });
        if (!file) {
            return res.status(404).json({ error: 'File not found or access denied.' });
        }
        // Check for duplicate name in the same directory
        const duplicate = await File.findOne({
            name: newName.trim(),
            directory: file.directory,
            isActive: true,
            _id: { $ne: fileId }
        });
        if (duplicate) {
            return res.status(409).json({ error: 'A file with this name already exists in this directory.' });
        }
        file.name = newName.trim();
        file.editedBy = userId;
        file.versionNumber += 1;
        await file.save();
        return res.status(200).json({
            success: true,
            message: 'File renamed successfully',
            data: file
        });
    } catch (error) {
        console.error('❌ Error renaming file:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const downloadFile = async (req, res) => {
    const { fileId } = req.params;
    const userId = req.user.userId;
    try {
        const file = await File.findOne({
            _id: fileId,
            isActive: true,
            collaborators: userId
        });
        if (!file) {
            return res.status(404).json({ error: 'File not found or access denied.' });
        }
        res.setHeader('Content-Disposition', `attachment; filename="${file.name}"`);
        res.setHeader('Content-Type', 'text/plain');
        return res.status(200).send(file.content);
    } catch (error) {
        console.error('❌ Error downloading file:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const viewFileHistory = async (req, res) => {
    const { fileId } = req.params;
    const userId = req.user.userId;
    try {
        const file = await File.findOne({
            _id: fileId,
            isActive: true,
            collaborators: userId
        }).select('name versionNumber createdBy editedBy lastEditedAt');
        if (!file) {
            return res.status(404).json({ error: 'File not found or access denied.' });
        }
        return res.status(200).json({
            success: true,
            data: {
                name: file.name,
                versionNumber: file.versionNumber,
                createdBy: file.createdBy,
                editedBy: file.editedBy,
                lastEditedAt: file.lastEditedAt
            }
        });
    } catch (error) {
        console.error('❌ Error fetching file history:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const moveFile = async (req, res) => {
  const { fileId } = req.params;
  const { newDirectoryId } = req.body;
  const userId = req.user.userId;

  if (!newDirectoryId) {
    return res.status(400).json({ error: 'Target directory ID is required.' });
  }

  try {
    const file = await File.findOne({ _id: fileId, isActive: true, collaborators: userId });
    if (!file) {
      return res.status(404).json({ error: 'File not found or access denied.' });
    }

    const targetDir = await Directory.findOne({
      _id: newDirectoryId,
      isActive: true,
      collaborators: userId
    });

    if (!targetDir) {
      return res.status(403).json({ error: 'Access denied to target directory.' });
    }

    if (file.directory.toString() === newDirectoryId) {
      return res.status(400).json({ error: 'File is already in this directory.' });
    }

    // Remove from old directory
    await Directory.findByIdAndUpdate(file.directory, {
      $pull: { files: file._id }
    });

    // Add to new directory
    await Directory.findByIdAndUpdate(newDirectoryId, {
      $push: { files: file._id }
    });

    file.directory = newDirectoryId;
    file.editedBy = userId;
    file.versionNumber += 1;
    await file.save();

    return res.status(200).json({
      success: true,
      message: 'File moved successfully',
      data: file
    });
  } catch (error) {
    console.error('❌ Error moving file:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

export const addFileCollaborator = async (req, res) => {
  const { fileId } = req.params;
  const { userIdToAdd } = req.body;
  const userId = req.user.userId;

  if (!userIdToAdd) return res.status(400).json({ error: 'User ID to add is required.' });

  try {
    const file = await File.findOne({ _id: fileId, isActive: true, collaborators: userId });
    if (!file) {
      return res.status(404).json({ error: 'File not found or access denied.' });
    }

    if (file.collaborators.includes(userIdToAdd)) {
      return res.status(400).json({ error: 'User already a collaborator.' });
    }

    file.collaborators.push(userIdToAdd);
    await file.save();

    return res.status(200).json({
      success: true,
      message: 'Collaborator added successfully.',
      data: file
    });
  } catch (err) {
    console.error('❌ Error adding file collaborator:', err);
    return res.status(500).json({ error: 'Internal server error' });
  }
};

export const rollBackFile = async (req, res) => {
  const { fileId } = req.params;
  const { versionNumber } = req.body;
  const userId = req.user.userId;

  if (versionNumber === undefined || versionNumber < 1) {
    return res.status(400).json({ error: 'Valid version number is required for rollback.' });
  }

  try {
    const file = await File.findOne({
      _id: fileId,
      isActive: true,
      collaborators: userId
    });

    if (!file) {
      return res.status(404).json({ error: 'File not found or access denied.' });
    }

    if (versionNumber >= file.versionNumber) {
      return res.status(400).json({ error: 'Cannot roll back to the current or a future version.' });
    }

    const version = file.versions.find(v => v.versionNumber === versionNumber);
    if (!version) {
      return res.status(404).json({ error: 'Specified version not found.' });
    }

    // Save current state to versions before rollback
    file.versions.push({
      versionNumber: file.versionNumber,
      content: file.content,
      editedBy: file.editedBy,
      editedAt: new Date()
    });

    // Rollback
    file.content = version.content;
    file.editedBy = userId;
    file.versionNumber += 1;

    await file.save();

    return res.status(200).json({
      success: true,
      message: `File rolled back to version ${versionNumber} successfully.`,
      data: file
    });
  } catch (error) {
    console.error('❌ Error rolling back file:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
};
