import express from 'express';
import { auth } from '../middleware/auth.js';
import {
  validateJobApplication,
  validateApplicationStatusUpdate,
  validateObjectId,
  validatePagination
} from '../middleware/validation.js';
import {
  applyForJob,
  getUserApplications,
  getApplicationById,
  getJobApplications,
  updateApplicationStatus,
  withdrawApplication,
  getMyApplications
} from '../controllers/applicationController.js';

const router = express.Router();

// @route   GET /api/applications/my-applications
// @desc    Get current user's applications
// @access  Private (Applicant only)
router.get('/my-applications', auth, validatePagination, getMyApplications);

// @route   GET /api/applications/job/:jobId
// @desc    Get applications for a specific job
// @access  Private (Employer only - own jobs)
router.get('/job/:jobId', auth, validateObjectId('jobId'), validatePagination, getJobApplications);

// @route   GET /api/applications/single/:id
// @desc    Get application by ID
// @access  Private
router.get('/single/:id', auth, validateObjectId('id'), getApplicationById);

// @route   GET /api/applications/:userId
// @desc    Get all applications of a user
// @access  Private (User can only see their own applications)
router.get('/:userId', auth, validateObjectId('userId'), validatePagination, getUserApplications);

// @route   POST /api/applications
// @desc    Apply for a job
// @access  Private (Applicant only)
router.post('/', auth, validateJobApplication, applyForJob);

// @route   PUT /api/applications/:id/status
// @desc    Update application status
// @access  Private (Employer only - for their job applications)
router.put('/:id/status', auth, validateObjectId('id'), validateApplicationStatusUpdate, updateApplicationStatus);

// @route   DELETE /api/applications/:id
// @desc    Withdraw application
// @access  Private (Applicant only - own applications)
router.delete('/:id', auth, validateObjectId('id'), withdrawApplication);

export default router;
