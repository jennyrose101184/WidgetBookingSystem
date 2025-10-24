// Development server without database dependency
// This file allows testing the booking form without needing a database

const express = require('express');
const cors = require('cors');
const { body, validationResult } = require('express-validator');

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: [
    'https://jaehubservices.com',
    'http://localhost:5173',
    'http://localhost:5174'
  ],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.json());

// In-memory storage for development (replace with database in production)
let bookings = [];
let nextId = 1;

// Validation middleware
const validateBooking = [
  body('fullName').trim().isLength({ min: 1 }).withMessage('Full name is required'),
  body('contactNumber').matches(/^\+?[\d\s\-\(\)]{10,15}$/).withMessage('Invalid contact number'),
  body('email').isEmail().withMessage('Invalid email address'),
  body('service').trim().isLength({ min: 1 }).withMessage('Service is required'),
  body('date').isISO8601().withMessage('Invalid date format'),
  body('time').matches(/^\d{2}:\d{2}$/).withMessage('Invalid time format'),
  body('caretaker').trim().isLength({ min: 1 }).withMessage('Caretaker is required'),
];

// Create a new booking
app.post('/api/bookings', validateBooking, async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ 
        error: 'Validation failed', 
        details: errors.array() 
      });
    }

    const { fullName, contactNumber, email, service, date, time, caretaker } = req.body;
    console.log('Booking request body:', req.body);

    // Check for duplicate bookings (same date, time) - allow maximum 2 bookings per slot
    const existingBookings = bookings.filter(b => b.date === date && b.time === time);
    
    if (existingBookings.length >= 2) {
      return res.status(409).json({ 
        error: 'Time slot is fully booked (maximum 2 appointments per slot)' 
      });
    }

    // Create new booking
    const newBooking = {
      id: nextId++,
      fullName,
      contactNumber,
      email,
      service,
      date,
      time,
      caretaker,
      createdAt: new Date().toISOString()
    };

    bookings.push(newBooking);

    res.status(201).json({
      message: 'Booking created successfully',
      booking: newBooking
    });

  } catch (error) {
    console.error('Error creating booking:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      details: error.message || error
    });
  }
});

// Get all bookings
app.get('/api/bookings', async (req, res) => {
  try {
    // Sort by date and time
    const sortedBookings = bookings.sort((a, b) => {
      if (a.date === b.date) {
        return a.time.localeCompare(b.time);
      }
      return a.date.localeCompare(b.date);
    });
    
    res.json(sortedBookings);
  } catch (error) {
    console.error('Error fetching bookings:', error);
    res.status(500).json({ 
      error: 'Internal server error' 
    });
  }
});

// Check availability for a specific date and time
app.get('/api/bookings/availability', async (req, res) => {
  try {
    const { date, time } = req.query;
    
    if (!date || !time) {
      return res.status(400).json({ 
        error: 'Date and time are required' 
      });
    }

    // Count existing bookings for this date and time
    const existingBookings = bookings.filter(b => b.date === date && b.time === time);
    const bookingCount = existingBookings.length;
    const isAvailable = bookingCount < 2; // Allow up to 2 bookings per slot
    
    res.json({ 
      available: isAvailable,
      bookingCount: bookingCount 
    });
  } catch (error) {
    console.error('Error checking availability:', error);
    res.status(500).json({ 
      error: 'Internal server error' 
    });
  }
});

// Delete a booking
app.delete('/api/bookings/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const bookingIndex = bookings.findIndex(b => b.id === parseInt(id));
    
    if (bookingIndex === -1) {
      return res.status(404).json({ 
        error: 'Booking not found' 
      });
    }
    
    bookings.splice(bookingIndex, 1);
    res.json({ message: 'Booking deleted successfully' });
  } catch (error) {
    console.error('Error deleting booking:', error);
    res.status(500).json({ 
      error: 'Internal server error' 
    });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Development server running',
    bookingsCount: bookings.length 
  });
});

app.listen(port, () => {
  console.log(`🚀 Development Booking API server running on port ${port}`);
  console.log(`📊 Using in-memory storage (${bookings.length} bookings)`);
  console.log(`🔗 Available at: http://localhost:${port}/api/health`);
});

// Export for testing purposes
module.exports = app;