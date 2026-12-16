import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';

interface CardProps extends HTMLMotionProps<'div'> {
  variant?: 'surface' | 'glass' | 'elevated';
  children: React.ReactNode;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ variant = 'glass', children, className = '', ...props }, ref) => (
    <motion.div ref={ref} className={`ui-card ui-card-${variant} rounded-[24px] p-5 sm:p-8 transition-colors ${className}`} {...props}>
      {children}
    </motion.div>
  )
);
Card.displayName = 'Card';
