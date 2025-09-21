import bcrypt from 'bcryptjs';
import User from '../model/user.model.js';
import jwt from 'jsonwebtoken';
import Workspace from '../model/workspace.model.js';

/**
 * Register a new user
 */
export const registerUser = async (req, res) => {
    try {
        const { username, email, password } = req.body;

        // Basic validation
        if (!username || !email || !password) {
            return res.status(400).json({ error: 'Username, email, and password are required' });
        }

        // Check if email is already in use
        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return res.status(409).json({ error: 'Email is already registered' });
        }

        // Check if username is already taken
        const existingUsername = await User.findOne({ username });
        if (existingUsername) {
            return res.status(409).json({ error: 'Username is already taken' });
        }

        // Hash the password securely
        const passwordHash = await bcrypt.hash(password, 10);

        // Create new user document
        const newUser = new User({
            username,
            email,
            passwordHash,
        });

        // Save to database
        await newUser.save();

        return res.status(201).json({ message: 'User registered successfully' });
    } catch (error) {
        console.error('Register error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

/**
 * Login user and issue JWT
 */
export const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

        // Basic validation
        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        // Look up the user by email
        const user = await User.findOne({ email });
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Compare hashed password with the provided one
        const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
        if (!isPasswordValid) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Generate JWT token
        const token = jwt.sign(
            { userId: user._id, role: user.role },   // payload
            process.env.JWT_SECRET,                  // secret
            { expiresIn: '1d' }                       // token expiry
        );

        // Update login info
        user.lastLogin = new Date();
        user.isActive = true;
        await user.save();

        // Respond with token and basic user info
        return res
            .status(200)
            .cookie("access_token", token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === "production",
                sameSite: "strict",
                maxAge: 5 * 60 * 60 * 1000
            }).json({
                message: 'Login successful',
                user: {
                    id: user._id,
                    name: user.username,
                    email: user.email,
                    role: user.role,
                }
            });

    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

/** 
  * Get user profile
  */
export const getUserProfile = async (req, res) => {
    try {
        const userId = req.user.userId; // Set by auth middleware

        const user = await User.findById(userId).select('-passwordHash -__v -deletedAt');

        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        return res.status(200).json({ user });
    } catch (error) {
        console.error('Get profile error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
}

/**
 * Logout user
 */
export const logoutUser = async (req, res) => {
    try {
        const userId = req.user.userId;

        // Update user status
        await User.findByIdAndUpdate(userId, { isActive: false });
        res.clearCookie("access_token");
        return res.status(200).json({ message: 'Logout successful' });
    } catch (error) {
        console.error('Logout error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

/**
 * Soft delete a user account
 * Marks the account as deleted and logs out the user by clearing the JWT cookie
 */
export const deleteUserAccount = async (req, res) => {
    try {
        const userId = req.user.userId; // Set by auth middleware

        // Soft delete: mark account as deleted and deactivate
        await User.findByIdAndUpdate(userId, {
            deletedAt: new Date(),
            isActive: false
        });

        // Clear JWT cookie to log out the user
        res.clearCookie("access_token", {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
        });

        return res.status(200).json({ message: 'Account deleted successfully' });
    } catch (error) {
        console.error('Delete account error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const joinWorkspace = async (req, res) => {
    try {
        const { userId } = req.user;
        const { id: workspaceId } = req.params;

        // Find the workspace
        const workspace = await Workspace.findOne({ _id: workspaceId, isActive: true });

        if (!workspace) {
            return res.status(404).json({ error: 'Workspace not found or has been deleted' });
        }

        // Prevent owner from re-joining and check if already a member
        if (workspace.owner.toString() === userId || workspace.members.includes(userId)) {
            return res.status(400).json({ error: 'Already a member or the owner of this workspace' });
        }

        // Add user to members only if not already present
        await Workspace.findByIdAndUpdate(
            workspaceId,
            { $addToSet: { members: userId } }, // ensures no duplicate
            { new: true }
        );

        return res.status(200).json({ message: 'Successfully joined workspace' });

    } catch (error) {
        console.error('❌ Join workspace error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};

export const leaveWorkspace = async (req, res) => {
    try {
        const { userId } = req.user;
        const { id: workspaceId } = req.params;

        // Find the workspace
        const workspace = await Workspace.findOne({ _id: workspaceId, isActive: true });

        if (!workspace) {
            return res.status(404).json({ error: 'Workspace not found or has been deleted' });
        }

        // Prevent owner from leaving their own workspace
        if (workspace.owner.toString() === userId) {
            return res.status(400).json({ error: 'Workspace owner cannot leave their own workspace' });
        }

        // Check if user is actually a member
        if (!workspace.members.includes(userId)) {
            return res.status(400).json({ error: 'You are not a member of this workspace' });
        }

        // Remove user from members
        await Workspace.findByIdAndUpdate(
            workspaceId,
            { $pull: { members: userId } },
            { new: true }
        );

        return res.status(200).json({ message: 'Successfully left workspace' });

    } catch (error) {
        console.error('Leave workspace error:', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};