import { validationResult } from 'express-validator';
import Application from '../models/Application.js';
import Job from '../models/Job.js';
import User from '../models/User.js';

// @desc    Apply for a job
// @route   POST /api/applications
// @access  Private (Applicant only)
export const applyForJob = async (req, res) => {
  try {
    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    const { jobId, coverLetter, answers, expectedSalary, availability } = req.body;
    const userId = req.user.userId;

    // Check if user is applicant
    const user = await User.findById(userId);
    if (!user || user.role !== 'applicant') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only applicants can apply for jobs.'
      });
    }

    // Check if job exists and is active
    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    if (job.status !== 'active') {
      return res.status(400).json({
        success: false,
        message: 'This job is no longer accepting applications'
      });
    }

    // Check if job is expired
    if (job.applicationDeadline && new Date() > job.applicationDeadline) {
      return res.status(400).json({
        success: false,
        message: 'Application deadline has passed'
      });
    }

    // Check if maximum applications reached
    if (job.applicationCount >= job.maxApplications) {
      return res.status(400).json({
        success: false,
        message: 'This job has reached the maximum number of applications'
      });
    }

    // Check if user already applied
    const existingApplication = await Application.findOne({ jobId, userId });
    if (existingApplication) {
      return res.status(400).json({
        success: false,
        message: 'You have already applied for this job'
      });
    }

    // Check if user is trying to apply to their own job
    if (job.createdBy.toString() === userId) {
      return res.status(400).json({
        success: false,
        message: 'You cannot apply to your own job posting'
      });
    }

    // Create application data
    const applicationData = {
      jobId,
      userId,
      coverLetter,
      answers: answers || [],
      expectedSalary,
      availability
    };

    // Create application
    const application = await Application.create(applicationData);

    // Populate related data
    await application.populate([
      { path: 'jobId', select: 'title company.name location type' },
      { path: 'userId', select: 'name email profile.skills profile.experience' }
    ]);

    res.status(201).json({
      success: true,
      message: 'Application submitted successfully',
      data: {
        application
      }
    });

  } catch (error) {
    console.error('Apply for job error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while submitting application',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get all applications of a user
// @route   GET /api/applications/:userId
// @access  Private (User can only see their own applications, employers can see applications to their jobs)
export const getUserApplications = async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.user.userId;
    const {
      page = 1,
      limit = 10,
      status,
      sort = '-createdAt'
    } = req.query;

    // Check if user exists
    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Authorization check
    const currentUser = await User.findById(currentUserId);
    if (currentUserId !== userId && currentUser.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own applications.'
      });
    }

    // Build query
    const query = { userId };
    if (status) {
      query.status = status;
    }

    // Get applications with pagination
    const applications = await Application.find(query)
      .populate('jobId', 'title company.name location type status createdBy')
      .sort(sort)
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .lean();

    // Get total count
    const total = await Application.countDocuments(query);
    const pages = Math.ceil(total / parseInt(limit));

    // Get application statistics
    const stats = await Application.aggregate([
      { $match: { userId: targetUser._id } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const applicationStats = {
      total: 0,
      applied: 0,
      reviewed: 0,
      shortlisted: 0,
      interviewed: 0,
      rejected: 0,
      hired: 0,
      withdrawn: 0
    };

    stats.forEach(stat => {
      applicationStats[stat._id] = stat.count;
      applicationStats.total += stat.count;
    });

    res.json({
      success: true,
      message: 'Applications retrieved successfully',
      data: {
        applications,
        stats: applicationStats,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages,
          hasNext: parseInt(page) < pages,
          hasPrev: parseInt(page) > 1
        }
      }
    });

  } catch (error) {
    console.error('Get user applications error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching applications',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get application by ID
// @route   GET /api/applications/single/:id
// @access  Private
export const getApplicationById = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user.userId;

    const application = await Application.findById(id)
      .populate('jobId', 'title description company location type createdBy')
      .populate('userId', 'name email profile')
      .lean();

    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found'
      });
    }

    // Authorization check
    const currentUser = await User.findById(currentUserId);
    const isApplicant = application.userId._id.toString() === currentUserId;
    const isJobOwner = application.jobId.createdBy.toString() === currentUserId;
    const isAdmin = currentUser.role === 'admin';

    if (!isApplicant && !isJobOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view your own applications or applications to your jobs.'
      });
    }

    res.json({
      success: true,
      message: 'Application retrieved successfully',
      data: {
        application
      }
    });

  } catch (error) {
    console.error('Get application by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching application',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get applications for a job (employer only)
// @route   GET /api/applications/job/:jobId
// @access  Private (Employer only - own jobs)
export const getJobApplications = async (req, res) => {
  try {
    const { jobId } = req.params;
    const currentUserId = req.user.userId;
    const {
      page = 1,
      limit = 10,
      status,
      sort = '-createdAt'
    } = req.query;

    // Check if job exists and user owns it
    const job = await Job.findById(jobId);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    const currentUser = await User.findById(currentUserId);
    if (job.createdBy.toString() !== currentUserId && currentUser.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only view applications to your own jobs.'
      });
    }

    // Build query
    const query = { jobId };
    if (status) {
      query.status = status;
    }

    // Get applications with pagination
    const applications = await Application.find(query)
      .populate('userId', 'name email profile.skills profile.experience profile.location')
      .sort(sort)
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .lean();

    // Get total count
    const total = await Application.countDocuments(query);
    const pages = Math.ceil(total / parseInt(limit));

    // Get application statistics for this job
    const stats = await Application.aggregate([
      { $match: { jobId: job._id } },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const applicationStats = {
      total: 0,
      applied: 0,
      reviewed: 0,
      shortlisted: 0,
      interviewed: 0,
      rejected: 0,
      hired: 0,
      withdrawn: 0
    };

    stats.forEach(stat => {
      applicationStats[stat._id] = stat.count;
      applicationStats.total += stat.count;
    });

    res.json({
      success: true,
      message: 'Job applications retrieved successfully',
      data: {
        applications,
        job: {
          _id: job._id,
          title: job.title,
          company: job.company
        },
        stats: applicationStats,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages,
          hasNext: parseInt(page) < pages,
          hasPrev: parseInt(page) > 1
        }
      }
    });

  } catch (error) {
    console.error('Get job applications error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching job applications',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Update application status (employer only)
// @route   PUT /api/applications/:id/status
// @access  Private (Employer only)
export const updateApplicationStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, feedback, note } = req.body;
    const currentUserId = req.user.userId;

    // Validate status
    const validStatuses = ['applied', 'reviewed', 'shortlisted', 'interviewed', 'rejected', 'hired', 'withdrawn'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status'
      });
    }

    // Find application and check authorization
    const application = await Application.findById(id).populate('jobId');
    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found'
      });
    }

    // Check if current user owns the job
    if (application.jobId.createdBy.toString() !== currentUserId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only update applications to your own jobs.'
      });
    }

    // Update application status
    await application.updateStatus(status, note, currentUserId);

    // Add feedback if provided
    if (feedback) {
      await application.addFeedback(feedback.message, feedback.rating, currentUserId);
    }

    // Populate updated application
    await application.populate([
      { path: 'jobId', select: 'title company.name' },
      { path: 'userId', select: 'name email' }
    ]);

    res.json({
      success: true,
      message: 'Application status updated successfully',
      data: {
        application
      }
    });

  } catch (error) {
    console.error('Update application status error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating application status',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Withdraw application (applicant only)
// @route   DELETE /api/applications/:id
// @access  Private (Applicant only - own applications)
export const withdrawApplication = async (req, res) => {
  try {
    const { id } = req.params;
    const currentUserId = req.user.userId;

    // Find application
    const application = await Application.findById(id);
    if (!application) {
      return res.status(404).json({
        success: false,
        message: 'Application not found'
      });
    }

    // Check if current user owns the application
    if (application.userId.toString() !== currentUserId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only withdraw your own applications.'
      });
    }

    // Check if application can be withdrawn
    if (['hired', 'rejected'].includes(application.status)) {
      return res.status(400).json({
        success: false,
        message: 'Cannot withdraw application that has been finalized'
      });
    }

    // Update status to withdrawn
    await application.updateStatus('withdrawn', 'Application withdrawn by applicant', currentUserId);

    res.json({
      success: true,
      message: 'Application withdrawn successfully'
    });

  } catch (error) {
    console.error('Withdraw application error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while withdrawing application',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get current user's applications
// @route   GET /api/applications/my-applications
// @access  Private (Applicant only)
export const getMyApplications = async (req, res) => {
  try {
    const currentUserId = req.user.userId;
    const {
      page = 1,
      limit = 10,
      status,
      sort = '-createdAt'
    } = req.query;

    // Check if user is applicant
    const user = await User.findById(currentUserId);
    if (!user || user.role !== 'applicant') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only applicants can view their applications.'
      });
    }

    // Build query
    const query = { userId: currentUserId };
    if (status) {
      query.status = status;
    }

    // Get applications
    const applications = await Application.find(query)
      .populate('jobId', 'title company.name location type status')
      .sort(sort)
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .lean();

    // Get total count
    const total = await Application.countDocuments(query);
    const pages = Math.ceil(total / parseInt(limit));

    res.json({
      success: true,
      message: 'Your applications retrieved successfully',
      data: {
        applications,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages,
          hasNext: parseInt(page) < pages,
          hasPrev: parseInt(page) > 1
        }
      }
    });

  } catch (error) {
    console.error('Get my applications error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching your applications',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};
