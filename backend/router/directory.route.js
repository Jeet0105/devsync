import express from 'express';
import { createDirectory, deleteDirectory, getDirectoriesByWorkspace, getDirectory, getDirectoryTree, updateDirectory } from '../controller/directory.controller.js';
import { verifyUser } from '../utils/verifyUser.js';

const router = express.Router();

router.get('/tree/:workspaceId', verifyUser,getDirectoryTree);
router.delete('/delete-directory/:id', verifyUser, deleteDirectory);
router.put('/update-directory/:directoryId', verifyUser, updateDirectory);
router.post('/create-directory', verifyUser, createDirectory);
router.get('/get-directory/:directoryId', verifyUser, getDirectory);
router.get('/get-directories/:workspaceId', verifyUser, getDirectoriesByWorkspace);

export default router;