import mongoose from 'mongoose';

const applicationSchema = new mongoose.Schema({
  jobId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Job',
    required: [true, 'Job ID is required']
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required']
  },
  status: {
    type: String,
    enum: {
      values: ['applied', 'reviewed', 'shortlisted', 'interviewed', 'rejected', 'hired', 'withdrawn'],
      message: 'Please select a valid status'
    },
    default: 'applied'
  },
  coverLetter: {
    type: String,
    maxLength: [2000, 'Cover letter cannot exceed 2000 characters']
  },
  resume: {
    filename: String,
    url: String,
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  },
  answers: [{
    question: {
      type: String,
      required: true
    },
    answer: {
      type: String,
      required: true,
      maxLength: [1000, 'Answer cannot exceed 1000 characters']
    }
  }],
  feedback: {
    message: {
      type: String,
      maxLength: [1000, 'Feedback cannot exceed 1000 characters']
    },
    rating: {
      type: Number,
      min: [1, 'Rating must be at least 1'],
      max: [5, 'Rating cannot exceed 5']
    },
    providedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    providedAt: {
      type: Date
    }
  },
  timeline: [{
    status: {
      type: String,
      enum: ['applied', 'reviewed', 'shortlisted', 'interviewed', 'rejected', 'hired', 'withdrawn']
    },
    note: String,
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    updatedAt: {
      type: Date,
      default: Date.now
    }
  }],
  interview: {
    scheduled: {
      type: Boolean,
      default: false
    },
    scheduledAt: Date,
    interviewType: {
      type: String,
      enum: ['phone', 'video', 'onsite', 'technical']
    },
    notes: String,
    result: {
      type: String,
      enum: ['passed', 'failed', 'pending']
    }
  },
  priority: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  source: {
    type: String,
    enum: ['direct', 'referral', 'linkedin', 'indeed', 'other'],
    default: 'direct'
  },
  expectedSalary: {
    amount: Number,
    currency: {
      type: String,
      default: 'USD'
    },
    period: {
      type: String,
      enum: ['hourly', 'monthly', 'yearly'],
      default: 'yearly'
    }
  },
  availability: {
    startDate: Date,
    noticePeriod: {
      type: String,
      enum: ['immediate', '2weeks', '1month', '2months', '3months']
    }
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Compound indexes for better query performance
applicationSchema.index({ jobId: 1, userId: 1 }, { unique: true }); // Prevent duplicate applications
applicationSchema.index({ userId: 1, createdAt: -1 });
applicationSchema.index({ jobId: 1, status: 1, createdAt: -1 });
applicationSchema.index({ status: 1, createdAt: -1 });

// Virtual for application age
applicationSchema.virtual('daysOld').get(function() {
  return Math.floor((Date.now() - this.createdAt) / (1000 * 60 * 60 * 24));
});

// Virtual for current status info
applicationSchema.virtual('currentStatusInfo').get(function() {
  const latestTimeline = this.timeline[this.timeline.length - 1];
  return {
    status: this.status,
    updatedAt: latestTimeline?.updatedAt || this.updatedAt,
    note: latestTimeline?.note
  };
});

// Pre-save middleware to add timeline entry on status change
applicationSchema.pre('save', function(next) {
  if (this.isModified('status') && !this.isNew) {
    this.timeline.push({
      status: this.status,
      updatedAt: new Date()
    });
  }
  
  // Add initial timeline entry for new applications
  if (this.isNew) {
    this.timeline.push({
      status: 'applied',
      updatedAt: new Date()
    });
  }
  
  next();
});

// Post-save middleware to update job application count
applicationSchema.post('save', async function(doc) {
  try {
    const Job = mongoose.model('Job');
    
    // If it's a new application, increment job's application count
    if (doc.isNew) {
      await Job.findByIdAndUpdate(doc.jobId, {
        $inc: { applicationCount: 1 }
      });
    }
  } catch (error) {
    console.error('Error updating job application count:', error);
  }
});

// Post-remove middleware to decrement job application count
applicationSchema.post('deleteOne', { document: true, query: false }, async function(doc) {
  try {
    const Job = mongoose.model('Job');
    await Job.findByIdAndUpdate(doc.jobId, {
      $inc: { applicationCount: -1 }
    });
  } catch (error) {
    console.error('Error updating job application count on delete:', error);
  }
});

// Method to update status with timeline
applicationSchema.methods.updateStatus = function(newStatus, note, updatedBy) {
  this.status = newStatus;
  this.timeline.push({
    status: newStatus,
    note,
    updatedBy,
    updatedAt: new Date()
  });
  return this.save();
};

// Method to add feedback
applicationSchema.methods.addFeedback = function(message, rating, providedBy) {
  this.feedback = {
    message,
    rating,
    providedBy,
    providedAt: new Date()
  };
  return this.save();
};

// Method to schedule interview
applicationSchema.methods.scheduleInterview = function(scheduledAt, interviewType, notes) {
  this.interview = {
    scheduled: true,
    scheduledAt,
    interviewType,
    notes
  };
  return this.save();
};

// Static method to get applications by user
applicationSchema.statics.getByUser = function(userId, options = {}) {
  const { page = 1, limit = 10, status, sort = '-createdAt' } = options;
  
  const query = { userId };
  if (status) query.status = status;
  
  return this.find(query)
    .populate('jobId', 'title company.name location type status')
    .sort(sort)
    .limit(limit * 1)
    .skip((page - 1) * limit);
};

// Static method to get applications for a job
applicationSchema.statics.getByJob = function(jobId, options = {}) {
  const { page = 1, limit = 10, status, sort = '-createdAt' } = options;
  
  const query = { jobId };
  if (status) query.status = status;
  
  return this.find(query)
    .populate('userId', 'name email profile.skills profile.experience')
    .sort(sort)
    .limit(limit * 1)
    .skip((page - 1) * limit);
};

// Static method to get applications by employer
applicationSchema.statics.getByEmployer = function(employerId, options = {}) {
  const { page = 1, limit = 10, status, sort = '-createdAt' } = options;
  
  return this.aggregate([
    {
      $lookup: {
        from: 'jobs',
        localField: 'jobId',
        foreignField: '_id',
        as: 'job'
      }
    },
    {
      $unwind: '$job'
    },
    {
      $match: {
        'job.createdBy': mongoose.Types.ObjectId(employerId),
        ...(status && { status })
      }
    },
    {
      $lookup: {
        from: 'users',
        localField: 'userId',
        foreignField: '_id',
        as: 'applicant'
      }
    },
    {
      $unwind: '$applicant'
    },
    {
      $sort: { [sort.startsWith('-') ? sort.slice(1) : sort]: sort.startsWith('-') ? -1 : 1 }
    },
    {
      $skip: (page - 1) * limit
    },
    {
      $limit: limit
    },
    {
      $project: {
        _id: 1,
        status: 1,
        coverLetter: 1,
        createdAt: 1,
        updatedAt: 1,
        timeline: 1,
        feedback: 1,
        'job.title': 1,
        'job._id': 1,
        'applicant.name': 1,
        'applicant.email': 1,
        'applicant.profile.skills': 1,
        'applicant.profile.experience': 1
      }
    }
  ]);
};

export default mongoose.model('Application', applicationSchema);
