import Directory from '../model/directory.model.js';
import Workspace from '../model/workspace.model.js';

// Utility: Check workspace membership
const isWorkspaceMember = async (workspaceId, userId) => {
    const workspace = await Workspace.findOne({ _id: workspaceId, members: userId, isActive: true });
    return !!workspace;
};

// ✅ Create a Directory
export const createDirectory = async (req, res) => {
    const { name, workspaceId, parentId } = req.body;
    const userId = req.user.userId;

    if (!name || !workspaceId) {
        return res.status(400).json({ error: 'Directory name and workspace ID are required.' });
    }

    try {
        const hasAccess = await isWorkspaceMember(workspaceId, userId);
        if (!hasAccess) {
            return res.status(403).json({ error: 'Access denied to workspace.' });
        }

        const existing = await Directory.findOne({
            name: name.trim(),
            parent: parentId || null,
            workspace: workspaceId,
            isActive: true
        });

        if (existing) {
            return res.status(409).json({ error: 'A directory with this name already exists in this location.' });
        }

        let path = '/';
        if (parentId) {
            const parent = await Directory.findById(parentId);
            if (!parent || parent.workspace.toString() !== workspaceId) {
                return res.status(400).json({ error: 'Invalid parent directory.' });
            }
            path = `${parent.path.replace(/\/$/, '')}/${name.trim()}`;
        }

        const newDir = new Directory({
            name: name.trim(),
            workspace: workspaceId,
            parent: parentId || null,
            createdBy: userId,
            collaborators: [userId],
            path
        });

        await newDir.save();

        if (parentId) {
            await Directory.findByIdAndUpdate(parentId, {
                $push: { subDirectories: newDir._id }
            });
        }

        return res.status(201).json({
            success: true,
            message: 'Directory created successfully.',
            data: newDir
        });

    } catch (err) {
        console.error('Create directory error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

// ✅ Get a Directory by ID
export const getDirectory = async (req, res) => {
    const { directoryId } = req.params;
    const userId = req.user.userId;

    try {
        const directory = await Directory.findOne({
            _id: directoryId,
            isActive: true,
            collaborators: userId
        }).populate('subDirectories files createdBy collaborators');

        if (!directory) {
            return res.status(404).json({ error: 'Directory not found or access denied.' });
        }

        return res.status(200).json({ success: true, data: directory });

    } catch (err) {
        console.error('Get directory error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

// ✅ Get All Directories by Workspace
export const getDirectoriesByWorkspace = async (req, res) => {
    const { workspaceId } = req.params;
    const userId = req.user.userId;

    try {
        const hasAccess = await isWorkspaceMember(workspaceId, userId);
        if (!hasAccess) {
            return res.status(403).json({ error: 'Access denied to workspace.' });
        }

        const directories = await Directory.find({
            workspace: workspaceId,
            isActive: true,
            collaborators: userId
        }).populate('subDirectories files createdBy collaborators');

        return res.status(200).json({ success: true, data: directories });

    } catch (err) {
        console.error('Get directories error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

// ✅ Update Directory
export const updateDirectory = async (req, res) => {
    const { directoryId } = req.params;
    const { name, parentId } = req.body;
    const userId = req.user.userId;

    if (!name) {
        return res.status(400).json({ error: 'New name is required.' });
    }

    try {
        const dir = await Directory.findOne({ _id: directoryId, isActive: true, collaborators: userId });
        if (!dir) {
            return res.status(404).json({ error: 'Directory not found or access denied.' });
        }

        if (parentId) {
            const parent = await Directory.findById(parentId);
            if (!parent || parent.workspace.toString() !== dir.workspace.toString()) {
                return res.status(400).json({ error: 'Invalid parent directory.' });
            }
            if (parent._id.toString() === dir._id.toString()) {
                return res.status(400).json({ error: 'Cannot set self as parent.' });
            }
            dir.parent = parentId;
            dir.path = `${parent.path.replace(/\/$/, '')}/${name.trim()}`;
        }

        dir.name = name.trim();
        dir.lastEditedAt = new Date();

        const updated = await dir.save();

        return res.status(200).json({ success: true, message: 'Directory updated.', data: updated });

    } catch (err) {
        console.error('Update directory error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

// ✅ Delete Directory
export const deleteDirectory = async (req, res) => {
    const { directoryId } = req.params;
    const userId = req.user.userId;

    try {
        const dir = await Directory.findOne({
            _id: directoryId,
            isActive: true,
            collaborators: userId
        });

        if (!dir) {
            return res.status(404).json({ error: 'Directory not found or access denied.' });
        }

        dir.isActive = false;
        dir.lastEditedAt = new Date();
        await dir.save();

        if (dir.parent) {
            await Directory.findByIdAndUpdate(dir.parent, {
                $pull: { subDirectories: dir._id }
            });
        }

        return res.status(200).json({ success: true, message: 'Directory deleted successfully.' });

    } catch (err) {
        console.error('Delete directory error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

// ✅ Get Directory Tree for a Workspace
export const getDirectoryTree = async (req, res) => {
    const { workspaceId } = req.params;
    const userId = req.user.userId;

    try {
        // Step 1: Check access
        const hasAccess = await isWorkspaceMember(workspaceId, userId);
        if (!hasAccess) {
            return res.status(403).json({ error: 'Access denied to workspace.' });
        }

        // Step 2: Get all active directories user has access to in this workspace
        const directories = await Directory.find({
            workspace: workspaceId,
            isActive: true,
            collaborators: userId,
        }).select('-__v -updatedAt')
            .lean();

        // Step 3: Build a map and empty children arrays
        const dirMap = {};
        directories.forEach(dir => {
            dir.subDirectories = [];
            dir.files = dir.files || [];
            dirMap[dir._id.toString()] = dir;
        });

        // Step 4: Build the nested tree
        const tree = [];
        directories.forEach(dir => {
            if (dir.parent) {
                const parent = dirMap[dir.parent.toString()];
                if (parent) {
                    parent.subDirectories.push(dir);
                }
            } else {
                tree.push(dir);
            }
        });

        // Optional: Sort directories alphabetically
        const sortDirectories = dirs => {
            dirs.sort((a, b) => a.name.localeCompare(b.name));
            dirs.forEach(d => sortDirectories(d.subDirectories));
        };
        sortDirectories(tree);

        return res.status(200).json({
            success: true,
            total: directories.length,
            tree,
        });

    } catch (err) {
        console.error('❌ Get directory tree error:', err);
        return res.status(500).json({ error: 'Internal server error' });
    }
};