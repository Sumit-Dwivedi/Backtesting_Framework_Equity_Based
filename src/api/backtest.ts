import axios from 'axios';

const api = axios.create({
  // Use relative path so setup works in proxy without port
  baseURL: '/api'
});

export const runBacktest = async (config: any) => {
  const response = await api.post('/backtest/run', config);
  return response.data;
};

export const getBacktestResult = async (runId: string | number) => {
  const response = await api.get(`/backtest/${runId}`);
  return response.data;
};

export const getHistory = async () => {
  const response = await api.get('/backtest/history');
  return response.data;
};

export const deleteRun = async (runId: string | number) => {
  const response = await api.delete(`/backtest/${runId}`);
  return response.data;
};

export const compareRuns = async (runIds: number[]) => {
  const response = await api.get(`/backtest/compare?run_ids=${runIds.join(',')}`);
  return response.data;
};

export const exportCSV = (runId: string | number) => {
  // Triggers file download in the browser
  window.open(`/api/backtest/${runId}/export/csv`, '_blank');
};

export const exportPortfolioLog = (runId: string | number) => {
  window.open(`/api/backtest/${runId}/export/portfolio-log`, '_blank');
};

export const getPrebuiltStrategies = async () => {
  const response = await api.get('/strategies/prebuilt');
  return response.data;
};
