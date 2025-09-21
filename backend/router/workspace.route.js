import express from "express";
import { 
    addWorkspaceMember,
    createWorkspace,
    deleteWorkspace,
    getUserWorkspaces,
    getWorkspaceById,
    removeWorkspaceMember,
    transferOwnership,
    updateWorkspace
} from "../controller/workspace.controller.js";
import { verifyUser } from "../utils/verifyUser.js";

const router = express.Router();

// Protected Routes
router.post('/create-workspace', verifyUser, createWorkspace);
router.get('/getUserWorkspaces', verifyUser, getUserWorkspaces);
router.get('/getWorkspaceById/:id', verifyUser, getWorkspaceById);
router.put('/updateWorkspace/:id', verifyUser, updateWorkspace);
router.delete('/deleteWorkspace/:id', verifyUser, deleteWorkspace);
router.put('/addMember/:id', verifyUser, addWorkspaceMember);
router.delete('/removeMember/:id', verifyUser, removeWorkspaceMember);
router.put('/transferOwnership/:id', verifyUser, transferOwnership);

export default router;