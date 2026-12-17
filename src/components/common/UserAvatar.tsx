import React from 'react';

interface UserAvatarProps {
  name: string;
  src?: string;
  sizeClass?: string;
  className?: string;
  textClassName?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  src,
  sizeClass = 'h-8 w-8 text-xs',
  className = '',
  textClassName = ''
}) => {
  const initials = (name || 'TH')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() || '')
    .join('') || 'TH';

  const hasCustomSize = /\bh-\S+/.test(className) || /\bw-\S+/.test(className);
  const hasCustomRadius = /\brounded-\S+/.test(className);
  const baseSize = hasCustomSize ? '' : sizeClass;
  const baseRadius = hasCustomRadius ? '' : 'rounded-full';

  if (src && src.trim().length > 0 && !src.includes('unsplash.com')) {
    return (
      <img
        src={src}
        alt={name}
        className={`${baseSize} ${baseRadius} object-cover shrink-0 ${className}`.trim()}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`${baseSize} ${baseRadius} bg-gradient-to-br from-[#086938] to-[#15803D] text-white font-black flex items-center justify-center shrink-0 select-none ${textClassName} ${className}`.trim()}
    >
      {initials}
    </div>
  );
};
