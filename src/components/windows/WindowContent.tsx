import React from 'react';

export const WindowContent: React.FC<{ children: React.ReactNode; className?: string }> = ({
  children,
  className = '',
}) => {
  return (
    <div className={`flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden ${className}`}>
      {children}
    </div>
  );
};
