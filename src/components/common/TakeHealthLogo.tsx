import React from 'react';

interface LogoProps {
  variant?: 'dark' | 'light' | 'icon-only';
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showSlogan?: boolean;
  className?: string;
}

export const TakeHealthLogo: React.FC<LogoProps> = ({
  variant = 'dark',
  size = 'md',
  className = ''
}) => {
  const scales = {
    sm: { height: 38 },
    md: { height: 52 },
    lg: { height: 64 },
    xl: { height: 84 }
  };
  const currentScale = scales[size];

  if (variant === 'icon-only') {
    return (
      <span className={`inline-flex items-center justify-center bg-transparent ${className}`}>
        <svg
          viewBox="0 0 48 36"
          width={currentScale.height}
          height={Math.round(currentScale.height * 0.75)}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label="TakeHealth"
        >
          {/* Upper leaf lobe matching takehealthglobal.com official mark */}
          <path
            d="M8 25 C12 10, 25 2, 45 2 C41 11, 31 14, 19 15 C14 16, 10 20, 8 25 Z"
            fill="#6BB52B"
          />
          {/* Lower sweeping leaf lobe */}
          <path
            d="M3 33 C11 21, 21 16, 36 16 C32 25, 22 29, 12 29 C8 29, 5 31, 3 33 Z"
            fill="#7AC143"
          />
        </svg>
      </span>
    );
  }

  return (
    <img
      src={`${import.meta.env.BASE_URL}tklogo.png?v=2`}
      alt="takehealth"
      height={currentScale.height}
      className={`inline-block object-contain bg-transparent ${
        variant === 'light' ? 'brightness-115' : ''
      } ${className}`}
      style={{ height: currentScale.height, width: 'auto' }}
    />
  );
};
