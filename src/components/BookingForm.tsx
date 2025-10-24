import React, { useState, useEffect } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import type { BookingFormData } from '../types/booking';
import { TIME_SLOTS, SERVICES } from '../types/booking';
import { bookingService } from '../services/bookingService';
import { formatDateForServer } from '../utils/dateUtils';
import './BookingForm.css';

interface BookingFormProps {
  onSuccess?: (message: string) => void;
  onError?: (message: string) => void;
}

const BookingForm: React.FC<BookingFormProps> = ({ onSuccess, onError }) => {
  const [formData, setFormData] = useState<BookingFormData>({
    fullName: '',
    contactNumber: '',
    email: '',
    service: '',
    date: null,
    time: '',
    caretaker: '',
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [slotBookingCounts, setSlotBookingCounts] = useState<Record<string, number>>({});

  // Validate form fields
  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.fullName.trim()) {
      newErrors.fullName = 'Full name is required';
    }

    if (!formData.contactNumber.trim()) {
      newErrors.contactNumber = 'Contact number is required';
    } else if (!/^\+?[\d\s\-\(\)]{10,15}$/.test(formData.contactNumber)) {
      newErrors.contactNumber = 'Please enter a valid contact number';
    }

    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
    }

    if (!formData.service) {
      newErrors.service = 'Please select a service';
    }

    if (!formData.date) {
      newErrors.date = 'Please select a date';
    }

    if (!formData.time) {
      newErrors.time = 'Please select a time';
    }
    if (!formData.caretaker) {
      newErrors.caretaker = 'Please select who will take care of your pet';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      await bookingService.createBooking(formData);
      // Reset form including caretaker
      setFormData({
        fullName: '',
        contactNumber: '',
        email: '',
        service: '',
        date: null,
        time: '',
        caretaker: '',
      });
      setErrors({});
      onSuccess?.('Booking created successfully! We will contact you soon.');
    } catch (error: any) {
      // Log the full error object for debugging
      console.error('Booking error:', error);
      let errorMessage = 'Failed to create booking';
      if (error?.response) {
        errorMessage = `Error ${error.response.status}: ${error.response.data?.message || error.response.statusText}`;
      } else if (error instanceof Error) {
        // Try to include stack trace or JSON if available
        errorMessage = error.message;
        if (error.stack) {
          errorMessage += `\nStack: ${error.stack}`;
        }
        if ((error as any).toJSON) {
          errorMessage += `\nDetails: ${JSON.stringify((error as any).toJSON())}`;
        }
      } else if (typeof error === 'object' && error !== null) {
        errorMessage = JSON.stringify(error);
      } else if (typeof error === 'string') {
        errorMessage = error;
      }
      onError?.(errorMessage);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle input changes
  const handleInputChange = (field: keyof BookingFormData, value: string | Date | null) => {
    setFormData(prev => ({
      ...prev,
      [field]: value,
    }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => {
        const newErrors = { ...prev };
        delete newErrors[field];
        return newErrors;
      });
    }
  };

    // Check availability when date or service changes
  useEffect(() => {
    if (formData.date) {
      const checkSlots = async () => {
        const dateStr = formatDateForServer(formData.date!);
        
        console.log('🔍 Checking availability for date:', dateStr);
        console.log('🔍 Original date object:', formData.date);
        console.log('🔍 Formatted date string:', dateStr);
        
        try {
          // Make all requests in parallel for faster response
          const promises = TIME_SLOTS.map(async (slot) => {
            try {
              console.log(`🔍 Fetching count for slot ${slot} on ${dateStr}`);
              const bookingCount = await bookingService.getBookingCount(dateStr, slot);
              console.log(`📊 API returned for ${slot}: ${bookingCount} bookings`);
              return { slot, bookingCount };
            } catch (error) {
              console.error(`❌ Error checking slot ${slot}:`, error);
              return { slot, bookingCount: 0 };
            }
          });
          
          const results = await Promise.all(promises);
          
          // Convert results to counts object
          const counts: Record<string, number> = {};
          results.forEach(({ slot, bookingCount }) => {
            counts[slot] = bookingCount;
            if (bookingCount === 0) {
              console.log(`✅ Slot ${slot}: Available (${bookingCount}/2 bookings)`);
            } else if (bookingCount === 1) {
              console.log(`� Slot ${slot}: 1 spot left (${bookingCount}/2 bookings) - BLUE COLOR`);
            } else if (bookingCount >= 2) {
              console.log(`❌ Slot ${slot}: Full (${bookingCount}/2 bookings) - HIDDEN`);
            }
          });
          
          console.log('📊 All slot counts loaded:', counts);
          setSlotBookingCounts(counts);
          
          // Reset time if current selection is no longer available
          if (formData.time) {
            const currentSlotCount = counts[formData.time] || 0;
            const isCurrentSlotDisabled = currentSlotCount >= 2;
            
            if (isCurrentSlotDisabled) {
              console.log(`⚠️ Resetting time ${formData.time} - no longer available`);
              setFormData(prev => ({ ...prev, time: '' }));
            }
          }
        } catch (error) {
          console.error('❌ Error checking slot availability:', error);
        }
      };
      
      // Execute immediately without delay
      checkSlots();
    } else {
      // Clear slot counts when no date is selected
      setSlotBookingCounts({});
    }
  }, [formData.date]); // Remove formData.service dependency since we no longer use it

  return (
    <div className="booking-form-container">
      <form onSubmit={handleSubmit} className="booking-form">
        {/* Full Name & Contact Number */}
        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
          <label htmlFor="fullName" className="form-label">Full Name *</label>
          <input
            type="text"
            id="fullName"
            value={formData.fullName}
            onChange={(e) => handleInputChange('fullName', e.target.value)}
            className={`form-input ${errors.fullName ? 'error' : ''}`}
            placeholder="Enter your full name"
          />
          {errors.fullName && <span className="error-message">{errors.fullName}</span>}
        </div>
        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
          <label htmlFor="contactNumber" className="form-label">Contact Number *</label>
          <input
            type="tel"
            id="contactNumber"
            value={formData.contactNumber}
            onChange={(e) => handleInputChange('contactNumber', e.target.value)}
            className={`form-input ${errors.contactNumber ? 'error' : ''}`}
            placeholder="Enter your contact number"
          />
          {errors.contactNumber && <span className="error-message">{errors.contactNumber}</span>}
        </div>
        {/* Email & Service */}
        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
          <label htmlFor="email" className="form-label">Email Address *</label>
          <input
            type="email"
            id="email"
            value={formData.email}
            onChange={(e) => handleInputChange('email', e.target.value)}
            className={`form-input ${errors.email ? 'error' : ''}`}
            placeholder="Enter your email address"
          />
          {errors.email && <span className="error-message">{errors.email}</span>}
        </div>
        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
          <label htmlFor="service" className="form-label">Service *</label>
          <select
            id="service"
            value={formData.service}
            onChange={(e) => handleInputChange('service', e.target.value)}
            className={`form-input ${errors.service ? 'error' : ''}`}
          >
            <option value="">Select a service</option>
            {SERVICES.map((service) => (
              <option key={service} value={service}>{service}</option>
            ))}
          </select>
          {errors.service && <span className="error-message">{errors.service}</span>}
        </div>
        {/* Date & Time */}
        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
          <label className="form-label">Appointment Date *</label>
          <DatePicker
            selected={formData.date}
            onChange={(date) => handleInputChange('date', date)}
            dateFormat="dd/MM/yyyy"
            minDate={new Date()}
            className={`form-input date-picker ${errors.date ? 'error' : ''}`}
            placeholderText="Select appointment date"
          />
          {errors.date && <span className="error-message">{errors.date}</span>}
        </div>
        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
          <label htmlFor="time" className="form-label">Appointment Time *</label>
          <select
            id="time"
            value={formData.time}
            onChange={(e) => handleInputChange('time', e.target.value)}
            className={`form-input ${errors.time ? 'error' : ''}`}
            disabled={!formData.date}
          >
            <option value="">Select a time</option>
            {TIME_SLOTS.map((slot) => {
              const bookingCount = slotBookingCounts[slot] || 0;
              
              console.log(`🎯 Rendering slot ${slot}: bookingCount=${bookingCount}, slotBookingCounts=`, slotBookingCounts);
              
              // If slot has 2 bookings, don't show it at all (disabled)
              if (bookingCount >= 2) {
                console.log(`❌ Hiding slot ${slot} - full (${bookingCount} bookings)`);
                return null;
              }
              
              // Determine display text and style based on booking count
              let displayText = slot;
              let style: React.CSSProperties = {};
              
              if (bookingCount === 0) {
                displayText = `${slot} - Available`;
                style = { color: 'green', fontWeight: 'bold' };
                console.log(`✅ Slot ${slot} - GREEN (available)`);
              } else if (bookingCount === 1) {
                displayText = `${slot} - 1 spot left`;
                style = { color: 'blue', fontWeight: 'bold' };
                console.log(`🔵 Slot ${slot} - BLUE (1 spot left)`);
              }
              
              return (
                <option key={slot} value={slot} style={style}>
                  {displayText}
                </option>
              );
            }).filter(Boolean)}
          </select>
          {errors.time && <span className="error-message">{errors.time}</span>}
          {formData.date && (() => {
            const availableSlotCount = TIME_SLOTS.filter(slot => {
              const bookingCount = slotBookingCounts[slot] || 0;
              return bookingCount < 2;
            }).length;
            
            if (availableSlotCount === 0) {
              return (
                <span className="info-message">❌ No available slots for this date - all slots are fully booked</span>
              );
            }
            return null; // Remove the "X slots available" message
          })()}
        </div>
        {/* Caretaker & Submit */}
        <div className="form-group caretaker-row" style={{ gridColumn: '1 / -1', marginBottom: 0 }}>
          <label htmlFor="caretaker" className="form-label">Who will take care of my pet? *</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '16px', justifyContent: 'center' }}>
            <select
              id="caretaker"
              value={formData.caretaker}
              onChange={(e) => handleInputChange('caretaker', e.target.value)}
              className={`form-input ${errors.caretaker ? 'error' : ''}`}
              style={{ minWidth: '180px' }}
            >
              <option value="">Select caretaker</option>
              <option value="Jaja">Jaja</option>
              <option value="Joanna">Joanna</option>
              <option value="Whoever is available">Whoever is available</option>
            </select>
            <button
              type="submit"
              disabled={isSubmitting || (!!formData.date && (() => {
                const availableSlotCount = TIME_SLOTS.filter(slot => {
                  const bookingCount = slotBookingCounts[slot] || 0;
                  return bookingCount < 2;
                }).length;
                return availableSlotCount === 0;
              })())}
              className="submit-button"
              style={{ marginTop: 0 }}
            >
              {isSubmitting ? 'Booking...' : 'Book Appointment'}
            </button>
          </div>
          {errors.caretaker && <span className="error-message">{errors.caretaker}</span>}
          <div className="disclaimer" style={{ fontSize: '0.95em', color: '#666', marginTop: '4px', fontWeight: 'bold' }}>
            <span>Disclaimer: We will do our best to accommodate your preferred caretaker, but availability is not guaranteed.</span>
          </div>
        </div>
      </form>
    </div>
  );
};

export default BookingForm;