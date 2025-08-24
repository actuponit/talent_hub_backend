import { body, param, query } from 'express-validator';

// User registration validation
export const validateUserRegistration = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),

  body('email')
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),

  body('password')
    .isLength({ min: 6 })
    .withMessage('Password must be at least 6 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),

  body('role')
    .optional()
    .isIn(['employer', 'applicant'])
    .withMessage('Role must be either employer, applicant, or admin'),

  body('profile.bio')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Bio cannot exceed 500 characters'),

  body('profile.skills')
    .optional()
    .isArray()
    .withMessage('Skills must be an array'),

  body('profile.experience')
    .optional()
    .isNumeric()
    .withMessage('Experience must be a number')
    .isInt({ min: 0 })
    .withMessage('Experience cannot be negative'),

  body('company.name')
    .if(body('role').equals('employer'))
    .notEmpty()
    .withMessage('Company name is required for employers')
    .isLength({ max: 200 })
    .withMessage('Company name cannot exceed 200 characters'),

  body('company.description')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Company description cannot exceed 1000 characters')
];

// User login validation
export const validateUserLogin = [
  body('email')
    .isEmail()
    .withMessage('Please provide a valid email')
    .normalizeEmail(),

  body('password')
    .notEmpty()
    .withMessage('Password is required')
];

// Profile update validation
export const validateProfileUpdate = [
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),

  body('profile.bio')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Bio cannot exceed 500 characters'),

  body('profile.skills')
    .optional()
    .isArray()
    .withMessage('Skills must be an array'),

  body('profile.experience')
    .optional()
    .isNumeric()
    .withMessage('Experience must be a number')
    .isInt({ min: 0 })
    .withMessage('Experience cannot be negative'),

  body('company.name')
    .optional()
    .isLength({ max: 200 })
    .withMessage('Company name cannot exceed 200 characters'),

  body('company.description')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Company description cannot exceed 1000 characters')
];

// Change password validation
export const validatePasswordChange = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),

  body('newPassword')
    .isLength({ min: 6 })
    .withMessage('New password must be at least 6 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('New password must contain at least one lowercase letter, one uppercase letter, and one number')
];

// Job creation validation
export const validateJobCreation = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Job title is required')
    .isLength({ min: 3, max: 200 })
    .withMessage('Job title must be between 3 and 200 characters'),

  body('description')
    .notEmpty()
    .withMessage('Job description is required')
    .isLength({ min: 50, max: 5000 })
    .withMessage('Job description must be between 50 and 5000 characters'),

  body('shortDescription')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Short description cannot exceed 500 characters'),

  body('requirements')
    .optional()
    .isArray()
    .withMessage('Requirements must be an array'),

  body('responsibilities')
    .optional()
    .isArray()
    .withMessage('Responsibilities must be an array'),

  body('keywords')
    .isArray({ min: 1 })
    .withMessage('At least one keyword is required'),

  body('skills')
    .isArray({ min: 1 })
    .withMessage('At least one skill is required'),

  body('category')
    .notEmpty()
    .withMessage('Job category is required')
    .isIn([
      'software-development',
      'data-science',
      'design',
      'marketing',
      'sales',
      'finance',
      'hr',
      'operations',
      'customer-support',
      'other'
    ])
    .withMessage('Please select a valid category'),

  body('type')
    .optional()
    .isIn(['full-time', 'part-time', 'contract', 'internship', 'freelance'])
    .withMessage('Please select a valid job type'),

  body('level')
    .optional()
    .isIn(['entry', 'mid', 'senior', 'lead', 'executive'])
    .withMessage('Please select a valid experience level'),

  body('location.type')
    .optional()
    .isIn(['remote', 'onsite', 'hybrid'])
    .withMessage('Please select a valid location type'),

  body('salary.min')
    .optional()
    .isNumeric()
    .withMessage('Minimum salary must be a number')
    .isInt({ min: 0 })
    .withMessage('Minimum salary cannot be negative'),

  body('salary.max')
    .optional()
    .isNumeric()
    .withMessage('Maximum salary must be a number')
    .isInt({ min: 0 })
    .withMessage('Maximum salary cannot be negative'),

  body('salary.period')
    .optional()
    .isIn(['hourly', 'monthly', 'yearly'])
    .withMessage('Please select a valid salary period'),

  body('applicationDeadline')
    .optional()
    .isISO8601()
    .withMessage('Application deadline must be a valid date')
    .custom((value) => {
      if (new Date(value) <= new Date()) {
        throw new Error('Application deadline must be in the future');
      }
      return true;
    }),

  body('maxApplications')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Maximum applications must be at least 1')
];

// Job update validation (similar to creation but all fields optional)
export const validateJobUpdate = [
  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 200 })
    .withMessage('Job title must be between 3 and 200 characters'),

  body('description')
    .optional()
    .isLength({ min: 50, max: 5000 })
    .withMessage('Job description must be between 50 and 5000 characters'),

  body('shortDescription')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Short description cannot exceed 500 characters'),

  body('category')
    .optional()
    .isIn([
      'software-development',
      'data-science',
      'design',
      'marketing',
      'sales',
      'finance',
      'hr',
      'operations',
      'customer-support',
      'other'
    ])
    .withMessage('Please select a valid category'),

  body('type')
    .optional()
    .isIn(['full-time', 'part-time', 'contract', 'internship', 'freelance'])
    .withMessage('Please select a valid job type'),

  body('level')
    .optional()
    .isIn(['entry', 'mid', 'senior', 'lead', 'executive'])
    .withMessage('Please select a valid experience level'),

  body('status')
    .optional()
    .isIn(['active', 'paused', 'closed', 'draft'])
    .withMessage('Please select a valid status')
];

// Application validation
export const validateJobApplication = [
  body('jobId')
    .notEmpty()
    .withMessage('Job ID is required')
    .isMongoId()
    .withMessage('Please provide a valid job ID'),

  body('coverLetter')
    .optional()
    .isLength({ max: 2000 })
    .withMessage('Cover letter cannot exceed 2000 characters'),

  body('answers')
    .optional()
    .isArray()
    .withMessage('Answers must be an array'),

  body('answers.*.question')
    .if(body('answers').exists())
    .notEmpty()
    .withMessage('Question is required'),

  body('answers.*.answer')
    .if(body('answers').exists())
    .notEmpty()
    .withMessage('Answer is required')
    .isLength({ max: 1000 })
    .withMessage('Answer cannot exceed 1000 characters'),

  body('expectedSalary.amount')
    .optional()
    .isNumeric()
    .withMessage('Expected salary amount must be a number')
    .isInt({ min: 0 })
    .withMessage('Expected salary cannot be negative'),

  body('expectedSalary.period')
    .optional()
    .isIn(['hourly', 'monthly', 'yearly'])
    .withMessage('Please select a valid salary period'),

  body('availability.startDate')
    .optional()
    .isISO8601()
    .withMessage('Start date must be a valid date'),

  body('availability.noticePeriod')
    .optional()
    .isIn(['immediate', '2weeks', '1month', '2months', '3months'])
    .withMessage('Please select a valid notice period')
];

// Application status update validation
export const validateApplicationStatusUpdate = [
  body('status')
    .notEmpty()
    .withMessage('Status is required')
    .isIn(['applied', 'reviewed', 'shortlisted', 'interviewed', 'rejected', 'hired', 'withdrawn'])
    .withMessage('Please select a valid status'),

  body('note')
    .optional()
    .isLength({ max: 500 })
    .withMessage('Note cannot exceed 500 characters'),

  body('feedback.message')
    .optional()
    .isLength({ max: 1000 })
    .withMessage('Feedback message cannot exceed 1000 characters'),

  body('feedback.rating')
    .optional()
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5')
];

// MongoDB ObjectId validation
export const validateObjectId = (field) => [
  param(field)
    .isMongoId()
    .withMessage(`Please provide a valid ${field}`)
];

// Pagination validation
export const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer'),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100')
];

// Search validation
export const validateSearch = [
  query('q')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Search query must be between 1 and 100 characters'),

  query('skills')
    .optional()
    .custom((value) => {
      if (typeof value === 'string') {
        const skills = value.split(',');
        if (skills.length > 10) {
          throw new Error('Maximum 10 skills allowed');
        }
      }
      return true;
    })
];
