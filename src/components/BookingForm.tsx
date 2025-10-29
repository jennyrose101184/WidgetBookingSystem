import React, { useState, useEffect } from 'react';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import type { BookingFormData } from '../types/booking';
import { TIME_SLOTS, SERVICES } from '../types/booking';
import { bookingService } from '../services/bookingService';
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
  const [slotAvailability, setSlotAvailability] = useState<Record<string, { available: boolean; bookingCount: number; status: string }>>({});
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);

  // Check slot availability for a specific date
  const checkSlotAvailability = async (selectedDate: Date) => {
    if (!selectedDate) return;
    
    console.log('🔍 Checking availability for date:', selectedDate);
    setIsLoadingAvailability(true);
    const availability: Record<string, { available: boolean; bookingCount: number; status: string }> = {};
    
    try {
      for (const timeSlot of TIME_SLOTS) {
        const dateStr = selectedDate.toISOString().split('T')[0];
        console.log(`🕐 Checking slot ${timeSlot} for ${dateStr}`);
        const result = await bookingService.checkAvailability(dateStr, timeSlot);
        console.log(`📊 Result for ${timeSlot}:`, result);
        
        availability[timeSlot] = {
          available: result.available,
          bookingCount: result.bookingCount,
          status: result.status
        };
      }
      console.log('📋 Final availability:', availability);
      setSlotAvailability(availability);
    } catch (error) {
      console.error('❌ Error checking availability:', error);
    } finally {
      setIsLoadingAvailability(false);
    }
  };

  // Check availability when date changes
  useEffect(() => {
    if (formData.date) {
      checkSlotAvailability(formData.date);
    } else {
      setSlotAvailability({});
    }
  }, [formData.date]);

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
      newErrors.service = 'Service is required';
    }

    if (!formData.date) {
      newErrors.date = 'Date is required';
    }

    if (!formData.time) {
      newErrors.time = 'Time is required';
    } else if (formData.date && slotAvailability[formData.time] && !slotAvailability[formData.time].available) {
      newErrors.time = 'This time slot is not available';
    }

    if (!formData.caretaker) {
      newErrors.caretaker = 'Caretaker is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Submit form
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);
    try {
      await bookingService.createBooking(formData);
      
      // Refresh availability for the selected date
      if (formData.date) {
        await checkSlotAvailability(formData.date);
      }
      
      // Reset form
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
      
      onSuccess?.('Booking created successfully!');
    } catch (error) {
      onError?.(error instanceof Error ? error.message : 'Failed to create booking');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle input changes
  const handleInputChange = (field: keyof BookingFormData, value: any) => {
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

        {/* Contact Number & Email */}
        <div className="form-group">
          <label htmlFor="contactNumber" className="form-label">Contact Number *</label>
          <input
            type="tel"
            id="contactNumber"
            value={formData.contactNumber}
            onChange={(e) => handleInputChange('contactNumber', e.target.value)}
            className={`form-input ${errors.contactNumber ? 'error' : ''}`}
            placeholder="+63 XXX XXX XXXX"
          />
          {errors.contactNumber && <span className="error-message">{errors.contactNumber}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="email" className="form-label">Email *</label>
          <input
            type="email"
            id="email"
            value={formData.email}
            onChange={(e) => handleInputChange('email', e.target.value)}
            className={`form-input ${errors.email ? 'error' : ''}`}
            placeholder="your.email@example.com"
          />
          {errors.email && <span className="error-message">{errors.email}</span>}
        </div>

        {/* Service & Date */}
        <div className="form-group">
          <label htmlFor="service" className="form-label">Service *</label>
          <select
            id="service"
            value={formData.service}
            onChange={(e) => handleInputChange('service', e.target.value)}
            className={`form-input ${errors.service ? 'error' : ''}`}
          >
            <option value="">Select a service</option>
            {SERVICES.map((service) => (
              <option key={service} value={service}>
                {service}
              </option>
            ))}
          </select>
          {errors.service && <span className="error-message">{errors.service}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="date" className="form-label">Appointment Date *</label>
          <DatePicker
            id="date"
            selected={formData.date}
            onChange={(date) => handleInputChange('date', date)}
            minDate={new Date()}
            dateFormat="dd/MM/yyyy"
            placeholderText="Select date"
            className={`form-input ${errors.date ? 'error' : ''}`}
          />
          {errors.date && <span className="error-message">{errors.date}</span>}
        </div>

        {/* Time */}
        <div className="form-group" style={{ gridColumn: '1 / -1' }}>
          <label htmlFor="time" className="form-label">
            Appointment Time * 
            {isLoadingAvailability && <span style={{ fontSize: '0.85em', color: '#666', marginLeft: '8px' }}>(Checking availability...)</span>}
          </label>
          <select
            id="time"
            value={formData.time}
            onChange={(e) => handleInputChange('time', e.target.value)}
            className={`form-input ${errors.time ? 'error' : ''}`}
            disabled={!formData.date || isLoadingAvailability}
          >
            <option value="">Select a time</option>
            {TIME_SLOTS.map((slot) => {
              const availability = slotAvailability[slot];
              const isDisabled = availability && !availability.available;
              const statusText = availability ? ` - ${availability.status}` : '';
              
              console.log(`🎯 Rendering slot ${slot}:`, { availability, isDisabled, statusText });
              
              return (
                <option 
                  key={slot} 
                  value={slot}
                  disabled={isDisabled}
                  style={{
                    color: isDisabled ? '#999' : 
                           availability?.bookingCount === 1 ? '#ff9500' : '#000'
                  }}
                >
                  {slot}{statusText}
                </option>
              );
            })}
          </select>
          {errors.time && <span className="error-message">{errors.time}</span>}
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
              disabled={isSubmitting}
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