import mongoose from 'mongoose';

const jobSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Job title is required'],
    trim: true,
    maxLength: [200, 'Job title cannot exceed 200 characters']
  },
  description: {
    type: String,
    required: [true, 'Job description is required'],
    maxLength: [5000, 'Job description cannot exceed 5000 characters']
  },
  shortDescription: {
    type: String,
    maxLength: [500, 'Short description cannot exceed 500 characters']
  },
  requirements: [{
    type: String,
    trim: true
  }],
  responsibilities: [{
    type: String,
    trim: true
  }],
  keywords: [{
    type: String,
    required: true,
    trim: true,
    lowercase: true
  }],
  skills: [{
    type: String,
    required: true,
    trim: true,
    lowercase: true
  }],
  category: {
    type: String,
    required: [true, 'Job category is required'],
    enum: {
      values: [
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
      ],
      message: 'Please select a valid category'
    }
  },
  type: {
    type: String,
    enum: {
      values: ['full-time', 'part-time', 'contract', 'internship', 'freelance'],
      message: 'Please select a valid job type'
    },
    default: 'full-time'
  },
  level: {
    type: String,
    enum: {
      values: ['entry', 'mid', 'senior', 'lead', 'executive'],
      message: 'Please select a valid experience level'
    },
    default: 'mid'
  },
  location: {
    type: {
      type: String,
      enum: ['remote', 'onsite', 'hybrid'],
      default: 'onsite'
    },
    city: {
      type: String,
      trim: true
    },
    country: {
      type: String,
      trim: true
    },
    address: {
      type: String,
      trim: true
    }
  },
  salary: {
    min: {
      type: Number,
      min: [0, 'Minimum salary cannot be negative']
    },
    max: {
      type: Number,
      min: [0, 'Maximum salary cannot be negative']
    },
    currency: {
      type: String,
      default: 'USD',
      uppercase: true
    },
    period: {
      type: String,
      enum: ['hourly', 'monthly', 'yearly'],
      default: 'yearly'
    }
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Job must be created by a user']
  },
  company: {
    name: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true
    },
    logo: {
      type: String,
      trim: true
    },
    website: {
      type: String,
      trim: true
    }
  },
  status: {
    type: String,
    enum: {
      values: ['active', 'paused', 'closed', 'draft'],
      message: 'Please select a valid status'
    },
    default: 'active'
  },
  applicationDeadline: {
    type: Date
  },
  maxApplications: {
    type: Number,
    min: [1, 'Maximum applications must be at least 1'],
    default: 100
  },
  applicationCount: {
    type: Number,
    default: 0
  },
  viewCount: {
    type: Number,
    default: 0
  },
  featured: {
    type: Boolean,
    default: false
  },
  tags: [{
    type: String,
    trim: true,
    lowercase: true
  }]
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
jobSchema.index({ title: 'text', description: 'text', keywords: 'text' });
jobSchema.index({ category: 1 });
jobSchema.index({ type: 1 });
jobSchema.index({ level: 1 });
jobSchema.index({ 'location.type': 1 });
jobSchema.index({ status: 1 });
jobSchema.index({ createdBy: 1 });
jobSchema.index({ createdAt: -1 });
jobSchema.index({ keywords: 1 });
jobSchema.index({ skills: 1 });
jobSchema.index({ featured: -1, createdAt: -1 });

// Virtual for checking if job is expired
jobSchema.virtual('isExpired').get(function() {
  if (!this.applicationDeadline) return false;
  return new Date() > this.applicationDeadline;
});

// Virtual for checking if accepting applications
jobSchema.virtual('isAcceptingApplications').get(function() {
  return this.status === 'active' && 
         !this.isExpired && 
         this.applicationCount < this.maxApplications;
});

// Pre-save middleware to populate company info from user
jobSchema.pre('save', async function(next) {
  if (this.isNew || this.isModified('createdBy')) {
    try {
      const User = mongoose.model('User');
      const employer = await User.findById(this.createdBy);
      
      if (employer && employer.role === 'employer' && employer.company) {
        this.company.name = employer.company.name || this.company.name;
        this.company.website = employer.company.website || this.company.website;
      }
    } catch (error) {
      console.error('Error populating company info:', error);
    }
  }
  next();
});

// Method to increment view count
jobSchema.methods.incrementViewCount = function() {
  this.viewCount += 1;
  return this.save({ validateBeforeSave: false });
};

// Method to increment application count
jobSchema.methods.incrementApplicationCount = function() {
  this.applicationCount += 1;
  return this.save({ validateBeforeSave: false });
};

// Method to decrement application count
jobSchema.methods.decrementApplicationCount = function() {
  if (this.applicationCount > 0) {
    this.applicationCount -= 1;
    return this.save({ validateBeforeSave: false });
  }
};

// Static method for search
jobSchema.statics.searchJobs = function(query, options = {}) {
  const {
    page = 1,
    limit = 10,
    category,
    type,
    level,
    location,
    salaryMin,
    salaryMax,
    skills,
    sort = '-createdAt'
  } = options;

  const searchQuery = { status: 'active' };

  // Text search
  if (query) {
    searchQuery.$text = { $search: query };
  }

  // Filters
  if (category) searchQuery.category = category;
  if (type) searchQuery.type = type;
  if (level) searchQuery.level = level;
  if (location) searchQuery['location.type'] = location;
  
  // Salary range
  if (salaryMin || salaryMax) {
    searchQuery.$or = [];
    if (salaryMin) {
      searchQuery.$or.push({ 'salary.min': { $gte: salaryMin } });
      searchQuery.$or.push({ 'salary.max': { $gte: salaryMin } });
    }
    if (salaryMax) {
      searchQuery.$or.push({ 'salary.max': { $lte: salaryMax } });
    }
  }

  // Skills filter
  if (skills && skills.length > 0) {
    searchQuery.skills = { $in: skills.map(skill => skill.toLowerCase()) };
  }

  return this.find(searchQuery)
    .populate('createdBy', 'name company.name')
    .sort(sort)
    .limit(limit * 1)
    .skip((page - 1) * limit);
};

export default mongoose.model('Job', jobSchema);
