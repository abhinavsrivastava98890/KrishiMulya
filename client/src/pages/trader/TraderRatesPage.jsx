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
  const [inquiries, setInquiries] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [inquiriesLoading, setInquiriesLoading] = useState(true);
  const [workflowLoading, setWorkflowLoading] = useState(true);
  const [offersError, setOffersError] = useState('');
  const [inquiriesError, setInquiriesError] = useState('');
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

  const loadInquiries = useCallback(async () => {
    setInquiriesLoading(true);
    setInquiriesError('');
    try {
      const data = await apiRequest('/api/trader/inquiries');
      setInquiries(data.inquiries || []);
    } catch (error) {
      setInquiriesError(error.message);
    } finally {
      setInquiriesLoading(false);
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

  const refresh = useCallback(
    () => Promise.all([loadOffers(), loadInquiries(), loadReceipts()]),
    [loadOffers, loadInquiries, loadReceipts]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <MobileShell wide subtitle={user?.organization_name || 'Trader / FPO Portal'}>
      <TraderRatesPanel
        offers={offers}
        inquiries={inquiries}
        receipts={receipts}
        loading={loading}
        offersError={offersError}
        inquiriesLoading={inquiriesLoading}
        inquiriesError={inquiriesError}
        workflowLoading={workflowLoading}
        workflowError={workflowError}
        onRefresh={refresh}
        onViewReceipts={() => navigate('/trader?tab=receipts')}
        onViewInquiries={() => navigate('/trader?tab=inquiries')}
      />
    </MobileShell>
  );
}
