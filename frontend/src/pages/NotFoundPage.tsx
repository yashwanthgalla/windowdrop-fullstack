import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, ArrowLeft } from 'lucide-react';
import { Button } from '../components/ui/Button';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4 py-16">
      <div className="w-16 h-16 rounded-[20px] bg-black/[0.04] dark:bg-white/[0.08] text-[#4858C9] dark:text-[#6375E8] flex items-center justify-center mb-6 shadow-sm">
        <Compass className="w-8 h-8 stroke-[1.8]" />
      </div>

      <span className="font-mono text-sm font-semibold text-[#4858C9] dark:text-[#6375E8] mb-2 uppercase tracking-wider">
        404 Error
      </span>
      <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#182238] dark:text-[#F1F4FA] mb-3">
        Page Not Found
      </h1>
      <p className="text-base text-[#526079] dark:text-[#A4B0C8] max-w-md mb-8">
        The link you followed may be expired or the transfer code address does not exist.
      </p>

      <Link to="/">
        <Button variant="primary" size="md" leftIcon={<ArrowLeft className="w-4 h-4" />}>
          Return to WindowsDrop
        </Button>
      </Link>
    </div>
  );
};
