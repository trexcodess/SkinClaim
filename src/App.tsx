import { useEffect, useState } from 'react';
import { HeaderBar } from './components/HeaderBar';
import { ClaimCheckerPanel } from './components/ClaimCheckerPanel';
import { DealsPanel } from './components/DealsPanel';
import type { EndpointStatusSnapshot, PrimaryGoal, SkinType } from './types/api';

export default function App() {
  const [skinType, setSkinType] = useState<SkinType>('sensitive');
  const [primaryGoal, setPrimaryGoal] = useState<PrimaryGoal>('barrier');
  const [status, setStatus] = useState<EndpointStatusSnapshot | null>(null);
  const [statusError, setStatusError] = useState(false);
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

  const handleSelectMerchantForDeals = (merchantDomainOrBrand: string) => {
    setMerchantTrigger({ merchant: merchantDomainOrBrand, nonce: Date.now() });
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8F7] text-[#141916]">
      <HeaderBar
        skinType={skinType}
        onSkinTypeChange={setSkinType}
        primaryGoal={primaryGoal}
        onPrimaryGoalChange={setPrimaryGoal}
        status={status}
        statusError={statusError}
      />

      <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">
            <ClaimCheckerPanel
              skinType={skinType}
              primaryGoal={primaryGoal}
              onSelectMerchantForDeals={handleSelectMerchantForDeals}
            />
          </div>

          <div className="lg:col-span-5">
            <DealsPanel externalMerchantTrigger={merchantTrigger} />
          </div>
        </div>
      </main>

      <footer className="border-t border-[#DFE3DF] bg-white mt-12">
        <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#6E7872]">
          <span>SkinClaim &amp; Code · Facial care claim evaluation and verified checkout offers</span>
          <span>Factual claim verification runs independently of merchant discounts</span>
        </div>
      </footer>
    </div>
  );
}
