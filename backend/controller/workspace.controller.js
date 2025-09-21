import Workspace from '../model/workspace.model.js';
import Directory from '../model/directory.model.js';

export const createWorkspace = async (req, res) => {
    try {
        const { name, description = '', language = 'javascript', theme = 'vs-dark', code = '// Start coding...' } = req.body;
        const ownerId = req.user.userId;

        if (!name) {
            return res.status(400).json({ error: 'Workspace name is required' });
        }

        // Step 1: Create workspace document
        const newWorkspace = new Workspace({
            name,
            description,
            owner: ownerId,
            members: [ownerId],
            language,
            theme,
            code,
        });

        // Step 2: Save workspace to get _id
        await newWorkspace.save();

        // Emit socket event to notify user of new workspace
        req.io.to(ownerId).emit('workspaceCreated', {
            workspace: newWorkspace
        });

        // Step 3: Create root directory linked to this workspace
        const rootDir = new Directory({
            name: 'root',
            workspace: newWorkspace._id,
            parent: null,
            createdBy: ownerId,
            collaborators: [ownerId],
            path: '/',
        });

        await rootDir.save();

        // Step 4: Link rootDirectory in workspace
        newWorkspace.rootDirectory = rootDir._id;
        await newWorkspace.save();

        // Step 5: Send response with minimal workspace info
        return res.status(201).json({
            message: 'Workspace and root directory created successfully',
            workspace: {
                id: newWorkspace._id,
                name: newWorkspace.name,
                description: newWorkspace.description,
                owner: newWorkspace.owner,
                members: newWorkspace.members,
                language: newWorkspace.language,
                theme: newWorkspace.theme,
                code: newWorkspace.code,
                rootDirectory: newWorkspace.rootDirectory,
                lastEditedAt: newWorkspace.lastEditedAt,
                createdAt: newWorkspace.createdAt
            }
        });

    } catch (error) {
        console.error('Create workspace error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const getUserWorkspaces = async (req, res) => {
    try {
        const userId = req.user.userId;

        const workspaces = await Workspace.find({ members: userId, isActive: true })
            .select('name description owner members language theme lastEditedAt createdAt')
            .populate('owner', 'username email')
            .sort({ lastEditedAt: -1 }) // Newest edited workspaces first
            .lean();

        return res.status(200).json({
            success: true,
            total: workspaces.length,
            workspaces,
        });
    } catch (error) {
        console.error('Get user workspaces error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const getWorkspaceById = async (req, res) => {
    try {
        const userId = req.user.userId;
        const workspaceId = req.params.id;

        // ✅ Fetch workspace only if user is a member and it's active
        const workspace = await Workspace.findOne({
            _id: workspaceId,
            members: userId,
            isActive: true
        })
            .populate([
                { path: 'owner', select: 'username email' },
                { path: 'members', select: 'username email' },
                { path: 'rootDirectory', select: 'name path' }
            ])
            .lean(); // Faster and lighter response

        if (!workspace) {
            return res.status(404).json({ error: 'Workspace not found or access denied' });
        }

        return res.status(200).json({ workspace });

    } catch (error) {
        console.error('❌ Error fetching workspace:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const updateWorkspace = async (req, res) => {
    try {
        const { userId } = req.user;
        const { id: workspaceId } = req.params;
        const { name, description, language, theme, code } = req.body;

        // ✅ Check if user is a member of the workspace and workspace is active
        const workspace = await Workspace.findOne({
            _id: workspaceId,
            members: userId,
            isActive: true,
        });

        if (!workspace) {
            return res.status(404).json({ error: 'Workspace not found or access denied' });
        }

        // ✅ Only update fields if they exist in the request body
        if (typeof name === 'string') workspace.name = name.trim();
        if (typeof description === 'string') workspace.description = description.trim();
        if (typeof language === 'string') workspace.language = language;
        if (typeof theme === 'string') workspace.theme = theme;
        if (typeof code === 'string') workspace.code = code;

        // Save updated workspace
        await workspace.save();

        // Emit socket event to notify members of the update
        workspace.members.forEach(memberId => {
            req.io.to(memberId.toString()).emit('workspaceUpdated', { workspace });
        });

        return res.status(200).json({
            message: 'Workspace updated successfully',
            workspace: {
                id: workspace._id,
                name: workspace.name,
                description: workspace.description,
                owner: workspace.owner,
                members: workspace.members,
                language: workspace.language,
                theme: workspace.theme,
                code: workspace.code,
                lastEditedAt: workspace.lastEditedAt,
            },
        });

    } catch (error) {
        console.error('Update workspace error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const deleteWorkspace = async (req, res) => {
    try {
        const { userId } = req.user;
        const { id: workspaceId } = req.params;

        // ✅ Verify ownership and active status
        const workspace = await Workspace.findOne({
            _id: workspaceId,
            owner: userId,
            isActive: true
        });

        if (!workspace) {
            return res.status(404).json({ error: 'Workspace not found or access denied' });
        }

        // ✅ Soft delete
        workspace.isActive = false;
        await workspace.save();

        // Emit socket event to notify members of deletion
        workspace.members.forEach(memberId => {
            req.io.to(memberId.toString()).emit('workspaceDeleted', { workspaceId });
        });

        return res.status(200).json({ message: 'Workspace deleted successfully' });

    } catch (error) {
        console.error('❌ Delete workspace error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const addWorkspaceMember = async (req, res) => {
    try {
        const { userId } = req.user;
        const { id: workspaceId } = req.params;
        const { memberId } = req.body;

        if (!memberId) {
            return res.status(400).json({ error: 'Member ID is required' });
        }

        // ✅ Verify ownership and active status
        const workspace = await Workspace.findOne({
            _id: workspaceId,
            owner: userId,
            isActive: true
        });

        if (!workspace) {
            return res.status(404).json({ error: 'Workspace not found or access denied' });
        }

        // ✅ Check if member is already in the workspace
        if (workspace.members.includes(memberId)) {
            return res.status(400).json({ error: 'User is already a member of this workspace' });
        }

        // ✅ Add member
        workspace.members.push(memberId);
        await workspace.save();

        // Emit socket event to notify the new member
        req.io.to(memberId.toString()).emit('addedToWorkspace', { workspace });

        return res.status(200).json({ message: 'Member added successfully' });

    } catch (error) {
        console.error('Add workspace member error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const removeWorkspaceMember = async (req, res) => {
    try {
        const { userId } = req.user;
        const { id: workspaceId } = req.params;
        const { memberId } = req.body;

        if (!memberId) {
            return res.status(400).json({ error: 'Member ID is required' });
        }

        // Verify ownership and active status
        const workspace = await Workspace.findOne({
            _id: workspaceId,
            owner: userId,
            isActive: true
        });

        if (!workspace) {
            return res.status(404).json({ error: 'Workspace not found or access denied' });
        }

        // Check if member exists in the workspace
        if (!workspace.members.includes(memberId)) {
            return res.status(400).json({ error: 'User is not a member of this workspace' });
        }

        // Prevent owner from being removed
        if (workspace.owner.toString() === memberId) {
            return res.status(400).json({ error: 'Cannot remove the owner from the workspace' });
        }

        // Remove member
        workspace.members = workspace.members.filter(id => id.toString() !== memberId);
        await workspace.save();

        return res.status(200).json({ message: 'Member removed successfully' });

    } catch (error) {
        console.error('Remove workspace member error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const transferOwnership = async (req, res) => {
    try {
        const { userId } = req.user;
        const { id: workspaceId } = req.params;
        const { newOwnerId } = req.body;

        if (!newOwnerId) {
            return res.status(400).json({ error: 'New owner ID is required' });
        }

        // Verify current ownership and active status
        const workspace = await Workspace.findOne({
            _id: workspaceId,
            owner: userId,
            isActive: true
        });

        if (!workspace) {
            return res.status(404).json({ error: 'Workspace not found or access denied' });
        }

        // Check if new owner is a member
        if (!workspace.members.includes(newOwnerId)) {
            return res.status(400).json({ error: 'New owner must be a member of the workspace' });
        }

        // Transfer ownership
        workspace.owner = newOwnerId;
        await workspace.save();

        return res.status(200).json({ message: 'Ownership transferred successfully' });

    } catch (error) {
        console.error('Transfer ownership error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};