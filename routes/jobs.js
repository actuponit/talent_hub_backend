import express from 'express';
import { auth, companyAuth } from '../middleware/auth.js';
import {
  validateJobCreation,
  validateJobUpdate,
  validateObjectId,
  validatePagination,
  validateSearch
} from '../middleware/validation.js';
import {
  getJobs,
  getJobById,
  createJob,
  updateJob,
  deleteJob,
  getMyJobs,
  searchJobs
} from '../controllers/jobController.js';

const router = express.Router();

// @route   GET /api/jobs
// @desc    Get all job listings with pagination and filtering
// @access  Public
router.get('/', validatePagination, getJobs);

// @route   GET /api/jobs/search
// @desc    Search jobs by keywords or skills
// @access  Public
router.get('/search', validatePagination, validateSearch, searchJobs);

// @route   GET /api/jobs/my-jobs
// @desc    Get jobs created by current employer
// @access  Private (Employer only)
router.get('/my-jobs', auth, companyAuth, validatePagination, getMyJobs);

// @route   GET /api/jobs/:id
// @desc    Get job by ID
// @access  Public
router.get('/:id', validateObjectId('id'), getJobById);

// @route   POST /api/jobs
// @desc    Create a new job listing
// @access  Private (Employer only)
router.post('/', auth, companyAuth, validateJobCreation, createJob);

// @route   PUT /api/jobs/:id
// @desc    Update job listing
// @access  Private (Employer only - own jobs)
router.put('/:id', auth, companyAuth, validateObjectId('id'), validateJobUpdate, updateJob);

// @route   DELETE /api/jobs/:id
// @desc    Delete job listing
// @access  Private (Employer only - own jobs)
router.delete('/:id', auth, companyAuth, validateObjectId('id'), deleteJob);

export default router;
