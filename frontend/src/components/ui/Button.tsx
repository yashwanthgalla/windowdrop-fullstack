import React from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';
import { Loader2 } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends Omit<HTMLMotionProps<'button'>, 'children'> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      leftIcon,
      rightIcon,
      children,
      className = '',
      disabled,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      'inline-flex items-center justify-center font-medium rounded-[14px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4858C9] dark:focus-visible:ring-[#6375E8] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-black disabled:opacity-45 disabled:pointer-events-none select-none';

    const sizeStyles = {
      sm: 'h-9 px-3.5 text-xs tracking-tight gap-1.5',
      md: 'h-11 px-5 text-sm tracking-tight gap-2',
      lg: 'min-h-[52px] px-6 text-base tracking-tight gap-2.5',
    }[size];

    const variantStyles = {
      primary:
        'bg-[#4858C9] hover:bg-[#3D4CB5] text-white shadow-sm shadow-[#4858C9]/20 dark:bg-[#4858C9] dark:hover:bg-[#3D4CB5]',
      secondary:
        'bg-[#E4E9F3]/70 hover:bg-[#E4E9F3] text-[#182238] dark:bg-[#202A40] dark:hover:bg-[#29354D] dark:text-[#F1F4FA] border border-black/[0.06] dark:border-white/[0.08]',
      ghost:
        'bg-transparent hover:bg-black/[0.05] dark:hover:bg-white/[0.08] text-[#182238] dark:text-[#F1F4FA]',
      danger:
        'bg-[#C83939] hover:bg-[#E0352B] text-white shadow-sm shadow-[#C83939]/20',
    }[variant];

    return (
      <motion.button
        ref={ref}
        whileTap={disabled || isLoading ? undefined : { scale: 0.97 }}
        transition={{ type: 'spring', stiffness: 300, damping: 30 }}
        className={`${baseStyles} ${sizeStyles} ${variantStyles} ${className}`}
        disabled={disabled || isLoading}
        {...props}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            <span>Please wait...</span>
          </>
        ) : (
          <>
            {leftIcon && <span className="flex-shrink-0">{leftIcon}</span>}
            {children}
            {rightIcon && <span className="flex-shrink-0">{rightIcon}</span>}
          </>
        )}
      </motion.button>
    );
  }
);

Button.displayName = 'Button';
