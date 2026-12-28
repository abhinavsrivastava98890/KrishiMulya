import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { MobileShell } from '../../components/layout/MobileShell';
import { useAuth } from '../../context/AuthContext';
import { TraderRatesPanel } from './TraderRatesPanel';

export function TraderRatesPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [offers, setOffers] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [workflowLoading, setWorkflowLoading] = useState(true);
  const [offersError, setOffersError] = useState('');
  const [workflowError, setWorkflowError] = useState('');

  const loadOffers = useCallback(async () => {
    setLoading(true);
    setOffersError('');
    try {
      const data = await apiRequest('/api/offers?scope=mine');
      setOffers(data.offers || []);
    } catch (error) {
      setOffersError(error.message);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadReceipts = useCallback(async () => {
    setWorkflowLoading(true);
    setWorkflowError('');
    try {
      const data = await apiRequest('/api/trader/receipts');
      setReceipts(data.receipts || []);
    } catch (error) {
      setWorkflowError(error.message);
    } finally {
      setWorkflowLoading(false);
    }
  }, []);

  const refresh = useCallback(() => Promise.all([loadOffers(), loadReceipts()]), [loadOffers, loadReceipts]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <MobileShell wide subtitle={user?.organization_name || 'Trader / FPO Portal'}>
      <TraderRatesPanel
        offers={offers}
        receipts={receipts}
        loading={loading}
        offersError={offersError}
        workflowLoading={workflowLoading}
        workflowError={workflowError}
        onRefresh={refresh}
        onViewReceipts={() => navigate('/trader?tab=receipts')}
      />
    </MobileShell>
  );
}
