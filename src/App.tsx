import { useCallback, useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { HeaderBar } from './components/HeaderBar';
import { ClaimCheckerPanel } from './components/ClaimCheckerPanel';
import { DealsPanel } from './components/DealsPanel';
import type {
  BlemishType,
  EndpointStatusSnapshot,
  ProductCategory,
  SkinType,
} from './types/api';

export default function App() {
  const [skinType, setSkinType] = useState<SkinType>('oily');
  const [blemishType, setBlemishType] = useState<BlemishType>('blackheads');
  const [category, setCategory] = useState<ProductCategory>('exfoliant');
  const [status, setStatus] = useState<EndpointStatusSnapshot | null>(null);
  const [statusError, setStatusError] = useState(false);
  const [logRefreshSignal, setLogRefreshSignal] = useState(0);
  const [merchantTrigger, setMerchantTrigger] = useState<{
    merchant: string;
    nonce: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/status')
      .then((res) => {
        if (!res.ok) throw new Error('Status unavailable');
        return res.json();
      })
      .then((data: EndpointStatusSnapshot) => {
        if (active) {
          setStatus(data);
          setStatusError(false);
        }
      })
      .catch(() => {
        if (active) setStatusError(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleApiActivity = useCallback(() => {
    setLogRefreshSignal((n) => n + 1);
  }, []);

  const handleSelectMerchantForDeals = (merchantDomainOrBrand: string) => {
    setMerchantTrigger({ merchant: merchantDomainOrBrand, nonce: Date.now() });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#FFEBD6] text-[#18181B] overflow-x-hidden">
        <HeaderBar
          skinType={skinType}
          onSkinTypeChange={setSkinType}
          blemishType={blemishType}
          onBlemishTypeChange={setBlemishType}
          category={category}
          onCategoryChange={setCategory}
          status={status}
          statusError={statusError}
          logRefreshSignal={logRefreshSignal}
        />

        <main className="flex-1 w-full max-w-[1340px] mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            <div className="lg:col-span-7 min-w-0">
              <ClaimCheckerPanel
                skinType={skinType}
                blemishType={blemishType}
                category={category}
                onSelectMerchantForDeals={handleSelectMerchantForDeals}
                onApiActivity={handleApiActivity}
              />
            </div>

            <div className="lg:col-span-5 min-w-0">
              <DealsPanel
                externalMerchantTrigger={merchantTrigger}
                onApiActivity={handleApiActivity}
              />
            </div>
          </div>
        </main>

        <footer className="border-t border-[#FDBA74]/70 bg-white/90 mt-12">
          <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#52525B]">
            <span>SkinClaim &amp; Code · Built for teens 13+ · Simple skincare facts &amp; working codes</span>
            <span>Truth checks run independently of store discounts</span>
          </div>
        </footer>
      </div>
    </MotionConfig>
  );
}
