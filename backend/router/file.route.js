import express from 'express';
import {
  createFile,
  getFileById,
  updateFile,
  deleteFile,
  listFilesInDirectory,
  renameFile,
  downloadFile,
  viewFileHistory,
  moveFile,
  addFileCollaborator,
  rollBackFile
} from '../controller/file.controller.js';
import { verifyUser } from '../utils/verifyUser.js';

const router = express.Router();

router.post('/create', verifyUser, createFile);
router.get('/:fileId', verifyUser, getFileById);
router.put('/update/:fileId', verifyUser, updateFile);
router.delete('/delete/:fileId', verifyUser, deleteFile);
router.get('/list/:directoryId', verifyUser, listFilesInDirectory);
router.patch('/rename/:fileId', verifyUser, renameFile);
router.get('/download/:fileId', verifyUser, downloadFile);
router.get('/history/:fileId', verifyUser, viewFileHistory);
router.patch('/move/:fileId', verifyUser, moveFile);
router.patch('/add-collaborator/:fileId', verifyUser, addFileCollaborator);
router.post('/rollback/:fileId', verifyUser, rollBackFile);

export default router;
