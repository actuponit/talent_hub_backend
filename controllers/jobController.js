import { validationResult } from 'express-validator';
import Job from '../models/Job.js';
import User from '../models/User.js';

// @desc    Get all jobs with search and filtering
// @route   GET /api/jobs
// @access  Public
export const getJobs = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      search,
      category,
      type,
      level,
      location,
      salaryMin,
      salaryMax,
      skills,
      sort = '-createdAt'
    } = req.query;

    // Build search query
    const searchQuery = { status: 'active' };

    // Text search across title, description, and keywords
    if (search) {
      searchQuery.$or = [
        { title: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { keywords: { $in: [new RegExp(search, 'i')] } },
        { skills: { $in: [new RegExp(search, 'i')] } }
      ];
    }

    // Category filter
    if (category) {
      searchQuery.category = category;
    }

    // Job type filter
    if (type) {
      searchQuery.type = type;
    }

    // Experience level filter
    if (level) {
      searchQuery.level = level;
    }

    // Location filter
    if (location) {
      if (location === 'remote') {
        searchQuery['location.type'] = 'remote';
      } else {
        searchQuery.$or = [
          { 'location.city': { $regex: location, $options: 'i' } },
          { 'location.country': { $regex: location, $options: 'i' } }
        ];
      }
    }

    // Salary range filter
    if (salaryMin || salaryMax) {
      const salaryQuery = {};
      if (salaryMin) {
        salaryQuery['salary.min'] = { $gte: parseInt(salaryMin) };
      }
      if (salaryMax) {
        salaryQuery['salary.max'] = { $lte: parseInt(salaryMax) };
      }
      Object.assign(searchQuery, salaryQuery);
    }

    // Skills filter
    if (skills) {
      const skillsArray = Array.isArray(skills) ? skills : skills.split(',');
      searchQuery.skills = { 
        $in: skillsArray.map(skill => new RegExp(skill.trim(), 'i')) 
      };
    }

    // Execute query with pagination
    const jobs = await Job.find(searchQuery)
      .populate('createdBy', 'name company.name company.logo')
      .sort(sort)
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .lean();

    // Get total count for pagination
    const total = await Job.countDocuments(searchQuery);
    const pages = Math.ceil(total / parseInt(limit));

    // Increment view count for each job (async, don't wait)
    jobs.forEach(job => {
      Job.findByIdAndUpdate(job._id, { $inc: { viewCount: 1 } }).exec();
    });

    res.json({
      success: true,
      message: 'Jobs retrieved successfully',
      data: {
        jobs,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages,
          hasNext: parseInt(page) < pages,
          hasPrev: parseInt(page) > 1
        },
        filters: {
          search,
          category,
          type,
          level,
          location,
          salaryMin,
          salaryMax,
          skills: skills ? (Array.isArray(skills) ? skills : skills.split(',')) : null
        }
      }
    });

  } catch (error) {
    console.error('Get jobs error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching jobs',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get job by ID
// @route   GET /api/jobs/:id
// @access  Public
export const getJobById = async (req, res) => {
  try {
    const { id } = req.params;

    const job = await Job.findById(id)
      .populate('createdBy', 'name email company')
      .lean();

    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    // Increment view count
    await Job.findByIdAndUpdate(id, { $inc: { viewCount: 1 } });

    res.json({
      success: true,
      message: 'Job retrieved successfully',
      data: {
        job: {
          ...job,
          viewCount: job.viewCount + 1
        }
      }
    });

  } catch (error) {
    console.error('Get job by ID error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching job',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Create a new job
// @route   POST /api/jobs
// @access  Private (Employer only)
export const createJob = async (req, res) => {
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

    // Check if user is employer
    const user = await User.findById(req.user.userId);
    if (!user || user.role !== 'employer') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only employers can create jobs.'
      });
    }

    const {
      title,
      description,
      shortDescription,
      requirements,
      responsibilities,
      keywords,
      skills,
      category,
      type,
      level,
      location,
      salary,
      applicationDeadline,
      maxApplications,
      tags
    } = req.body;

    // Create job data
    const jobData = {
      title,
      description,
      shortDescription,
      requirements: requirements || [],
      responsibilities: responsibilities || [],
      keywords: keywords ? keywords.map(k => k.toLowerCase()) : [],
      skills: skills ? skills.map(s => s.toLowerCase()) : [],
      category,
      type: type || 'full-time',
      level: level || 'mid',
      location: location || { type: 'onsite' },
      salary: salary || {},
      createdBy: req.user.userId,
      applicationDeadline: applicationDeadline ? new Date(applicationDeadline) : null,
      maxApplications: maxApplications || 100,
      tags: tags ? tags.map(t => t.toLowerCase()) : []
    };

    // Create job
    const job = await Job.create(jobData);

    // Populate creator info
    await job.populate('createdBy', 'name company.name company.logo');

    res.status(201).json({
      success: true,
      message: 'Job created successfully',
      data: {
        job
      }
    });

  } catch (error) {
    console.error('Create job error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while creating job',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Update job
// @route   PUT /api/jobs/:id
// @access  Private (Employer only - own jobs)
export const updateJob = async (req, res) => {
  try {
    const { id } = req.params;

    // Check for validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: errors.array()
      });
    }

    // Find job and check ownership
    const job = await Job.findById(id);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    // Check if user owns this job
    if (job.createdBy.toString() !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only update your own jobs.'
      });
    }

    // Update job with provided fields
    const updateFields = { ...req.body };
    
    // Process arrays to lowercase
    if (updateFields.keywords) {
      updateFields.keywords = updateFields.keywords.map(k => k.toLowerCase());
    }
    if (updateFields.skills) {
      updateFields.skills = updateFields.skills.map(s => s.toLowerCase());
    }
    if (updateFields.tags) {
      updateFields.tags = updateFields.tags.map(t => t.toLowerCase());
    }

    const updatedJob = await Job.findByIdAndUpdate(
      id,
      updateFields,
      { new: true, runValidators: true }
    ).populate('createdBy', 'name company.name company.logo');

    res.json({
      success: true,
      message: 'Job updated successfully',
      data: {
        job: updatedJob
      }
    });

  } catch (error) {
    console.error('Update job error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while updating job',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Delete job
// @route   DELETE /api/jobs/:id
// @access  Private (Employer only - own jobs)
export const deleteJob = async (req, res) => {
  try {
    const { id } = req.params;

    // Find job and check ownership
    const job = await Job.findById(id);
    if (!job) {
      return res.status(404).json({
        success: false,
        message: 'Job not found'
      });
    }

    // Check if user owns this job
    if (job.createdBy.toString() !== req.user.userId) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. You can only delete your own jobs.'
      });
    }

    // Check if job has applications
    const Application = (await import('../models/Application.js')).default;
    const applicationCount = await Application.countDocuments({ jobId: id });
    
    if (applicationCount > 0) {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete job with existing applications. Consider closing the job instead.'
      });
    }

    await Job.findByIdAndDelete(id);

    res.json({
      success: true,
      message: 'Job deleted successfully'
    });

  } catch (error) {
    console.error('Delete job error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while deleting job',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Get jobs created by current employer
// @route   GET /api/jobs/my-jobs
// @access  Private (Employer only)
export const getMyJobs = async (req, res) => {
  try {
    const {
      page = 1,
      limit = 10,
      status,
      sort = '-createdAt'
    } = req.query;

    // Check if user is employer
    const user = await User.findById(req.user.userId);
    if (!user || user.role !== 'employer') {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Only employers can view their jobs.'
      });
    }

    // Build query
    const query = { createdBy: req.user.userId };
    if (status) {
      query.status = status;
    }

    // Get jobs with pagination
    const jobs = await Job.find(query)
      .sort(sort)
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .lean();

    // Get total count
    const total = await Job.countDocuments(query);
    const pages = Math.ceil(total / parseInt(limit));

    res.json({
      success: true,
      message: 'Your jobs retrieved successfully',
      data: {
        jobs,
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
    console.error('Get my jobs error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while fetching your jobs',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};

// @desc    Search jobs by skills or keywords
// @route   GET /api/jobs/search
// @access  Public
export const searchJobs = async (req, res) => {
  try {
    const {
      q: query,
      skills,
      page = 1,
      limit = 10,
      sort = '-createdAt'
    } = req.query;

    if (!query && !skills) {
      return res.status(400).json({
        success: false,
        message: 'Please provide search query or skills'
      });
    }

    // Build search criteria
    const searchCriteria = { status: 'active' };
    const orConditions = [];

    // Search by query in multiple fields
    if (query) {
      orConditions.push(
        { title: { $regex: query, $options: 'i' } },
        { description: { $regex: query, $options: 'i' } },
        { keywords: { $in: [new RegExp(query, 'i')] } },
        { skills: { $in: [new RegExp(query, 'i')] } },
        { 'company.name': { $regex: query, $options: 'i' } }
      );
    }

    // Search by skills
    if (skills) {
      const skillsArray = Array.isArray(skills) ? skills : skills.split(',');
      orConditions.push({
        skills: { 
          $in: skillsArray.map(skill => new RegExp(skill.trim(), 'i')) 
        }
      });
    }

    if (orConditions.length > 0) {
      searchCriteria.$or = orConditions;
    }

    // Execute search
    const jobs = await Job.find(searchCriteria)
      .populate('createdBy', 'name company.name company.logo')
      .sort(sort)
      .limit(parseInt(limit))
      .skip((parseInt(page) - 1) * parseInt(limit))
      .lean();

    // Get total count
    const total = await Job.countDocuments(searchCriteria);
    const pages = Math.ceil(total / parseInt(limit));

    res.json({
      success: true,
      message: 'Search completed successfully',
      data: {
        jobs,
        searchQuery: query,
        searchSkills: skills ? (Array.isArray(skills) ? skills : skills.split(',')) : null,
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
    console.error('Search jobs error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error while searching jobs',
      error: process.env.NODE_ENV === 'development' ? error.message : {}
    });
  }
};
