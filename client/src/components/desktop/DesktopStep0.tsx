import React, { useEffect, useState } from 'react';
import { ArrowRight } from 'lucide-react';

// Breakpoint utilities
const queries = {
  sm: '(min-width: 640px)',
  md: '(min-width: 768px)',
  lg: '(min-width: 1024px)',
  xl: '(min-width: 1280px)',
  x2l: '(min-width: 1536px)'
};

function useMediaQuery(query: string) {
  const [matches, setMatches] = useState(
    typeof window !== 'undefined' ? window.matchMedia(query).matches : false
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia(query);
    const handler = (e: MediaQueryListEvent) => setMatches(e.matches);
    mql.addEventListener('change', handler);
    return () => mql.removeEventListener('change', handler);
  }, [query]);

  return matches;
}

function useBreakpoint() {
  const isSm = useMediaQuery(queries.sm);
  const isMd = useMediaQuery(queries.md);
  const isLg = useMediaQuery(queries.lg);
  const isXl = useMediaQuery(queries.xl);
  const is2Xl = useMediaQuery(queries.x2l);

  const width = typeof window !== 'undefined' ? window.innerWidth : 0;

  const device = React.useMemo(() => {
    if (isLg) return 'desktop';
    if (isMd) return 'tablet';
    return 'phone';
  }, [isLg, isMd]);

  return { width, device, isSm, isMd, isLg, isXl, is2Xl };
}

interface DesktopStep0Props {
  onNext: () => void;
  onBack: () => void;
}

export function DesktopStep0({ onNext, onBack }: DesktopStep0Props) {
  const { isLg, isXl, is2Xl } = useBreakpoint();
  
  // Calculate responsive values based on breakpoints
  const containerPadding = is2Xl ? 'px-32' : isXl ? 'px-16' : 'px-8';
  const headingSize = is2Xl ? 'text-7xl' : isXl ? 'text-6xl' : 'text-5xl';
  const cardWidth = is2Xl ? 'max-w-xl' : 'max-w-md';

  return (
    <div className="w-full min-h-screen bg-[#0a1f26] overflow-x-hidden flex items-center justify-center">
      <div className={`w-full max-w-5xl mx-auto py-12 px-4 sm:px-6`}>
        <div className="flex flex-col lg:flex-row items-center justify-center gap-8">
          {/* Left Side Content */}
          <div className="w-full lg:w-1/2 text-white text-center lg:text-left">
            <h1 className={`${headingSize} font-bold mb-6 leading-tight max-w-md`}>
              You're Almost There...
            </h1>
            
            <div className="mb-8 max-w-md">
              <p className="text-lg text-gray-300 leading-relaxed">
                You've Seen What Solar Can Do For You<br />
                Now Let Us Take Care Of The Rest
              </p>
            </div>
            
            <button 
              onClick={onNext}
              className="bg-white text-black px-6 py-2.5 rounded-full flex items-center gap-2 hover:bg-gray-100 transition-colors duration-300 mx-auto lg:mx-0 w-fit text-sm"
              data-testid="button-what-next"
            >
              <span className="font-medium">What Next</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          {/* Right Side - Recommendation Card */}
          <div className={`w-full max-w-xs bg-white/5 backdrop-blur-sm rounded-2xl p-5 border border-white/10`}>
            <div className="bg-[#1a2b33] text-white text-xs px-2.5 py-0.5 rounded-md inline-block mb-3">
              Recommended
            </div>
            <h2 className="text-white text-xl font-bold mb-4">
              20.00kW Solar Power + 5kWh Storage
            </h2>
            <div className="space-y-2">
              <p className="text-white text-base font-medium">
                6% Offset + 1 Hours Avg Backup
              </p>
              <p className="text-gray-400 text-xs">
                Estimated System Size Based On Your Reported<br />
                Electricity Use
              </p>
            </div>
          </div>
        </div>
        
        {/* Bottom Link */}
        <div className="mt-12 text-center">
          <button 
            onClick={onBack}
            className="text-white text-xs hover:underline"
            data-testid="button-back-to-main"
          >
            Back to the main
          </button>
        </div>
      </div>
    </div>
  );
}
