import React, { useState } from 'react'

export default function RatingStars({ value = 0, onChange, readOnly = false, maxStars = 10 }) {
  const [hoverValue, setHoverValue] = useState(null)
  
  const displayValue = hoverValue !== null ? hoverValue : value
  
  function handleClick(starValue) {
    if (!readOnly && onChange) {
      onChange(starValue)
    }
  }
  
  function handleMouseEnter(starValue) {
    if (!readOnly) {
      setHoverValue(starValue)
    }
  }
  
  function handleMouseLeave() {
    if (!readOnly) {
      setHoverValue(null)
    }
  }
  
  const stars = []
  for (let i = 1; i <= maxStars; i++) {
    const filled = displayValue >= i
    const halfFilled = displayValue >= i - 0.5 && displayValue < i
    
    stars.push(
      <span
        key={i}
        className={`star ${readOnly ? 'readonly' : 'interactive'} ${filled || halfFilled ? 'filled' : ''}`}
        onMouseEnter={() => handleMouseEnter(i - 0.5)}
        onClick={() => handleClick(i - 0.5)}
        style={{ 
          cursor: readOnly ? 'default' : 'pointer',
          fontSize: '1.8em',
          display: 'inline-block',
          transition: 'all 0.2s ease',
          filter: filled || halfFilled ? 'drop-shadow(0 2px 4px rgba(251, 191, 36, 0.4))' : 'none',
          transform: hoverValue === i - 0.5 ? 'scale(1.3) rotate(-10deg)' : 'scale(1)'
        }}
      >
        {halfFilled ? '⭐' : filled ? '⭐' : '☆'}
      </span>
    )
    
    // Agregar estrella completa para todos los valores, incluyendo el 10
    stars.push(
      <span
        key={`${i}-full`}
        className={`star ${readOnly ? 'readonly' : 'interactive'} ${displayValue >= i ? 'filled' : ''}`}
        onMouseEnter={() => handleMouseEnter(i)}
        onClick={() => handleClick(i)}
        style={{ 
          cursor: readOnly ? 'default' : 'pointer',
          marginRight: i < maxStars ? '4px' : '0',
          fontSize: '1.8em',
          display: 'inline-block',
          transition: 'all 0.2s ease',
          filter: displayValue >= i ? 'drop-shadow(0 2px 4px rgba(251, 191, 36, 0.4))' : 'none',
          transform: hoverValue === i ? 'scale(1.3) rotate(10deg)' : 'scale(1)'
        }}
      >
        {displayValue >= i ? '⭐' : '☆'}
      </span>
    )
  }
  
  return (
    <div 
      className="rating-stars" 
      onMouseLeave={handleMouseLeave}
      style={{ 
        display: 'inline-flex',
        alignItems: 'center',
        gap: '4px',
        padding: '12px',
        background: 'linear-gradient(135deg, #fef3c7, #fed7aa)',
        borderRadius: '20px',
        border: '2px solid #fde68a',
        boxShadow: '0 4px 12px rgba(251, 191, 36, 0.2)',
        flexWrap: 'wrap',
        maxWidth: '100%'
      }}
    >
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px' }}>
        {stars}
      </div>
      {!readOnly && (
        <span style={{ 
          marginLeft: 8, 
          fontSize: '1.2em', 
          color: '#92400e',
          fontWeight: '700',
          minWidth: '42px',
          background: 'white',
          padding: '6px 12px',
          borderRadius: '12px',
          border: '2px solid #fde68a',
          textAlign: 'center'
        }}>
          {displayValue.toFixed(1)}
        </span>
      )}
    </div>
  )
}
