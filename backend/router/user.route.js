import express from "express";
import { registerUser, loginUser, getUserProfile, logoutUser, deleteUserAccount, joinWorkspace, leaveWorkspace } from "../controller/user.controller.js";
import { verifyUser } from "../utils/verifyUser.js";

const router = express.Router();

// Public Routes
router.post('/register', registerUser);
router.post('/login', loginUser);

// Protected Routes
router.get('/profile', verifyUser, getUserProfile);
router.post('/profile', verifyUser, logoutUser);
router.delete('/delete', verifyUser, deleteUserAccount);
router.post('/join-workspace', verifyUser, joinWorkspace);
router.delete('/leave-workspace/:id', verifyUser, leaveWorkspace);

export default router;