import React from 'react';
import { useWms } from '../context/WmsContext';
import { ManagementDashboard } from '../components/dashboards/ManagementDashboard';
import { HeadDashboard } from '../components/dashboards/HeadDashboard';
import { StaffDashboard } from '../components/dashboards/StaffDashboard';

export const DashboardPage: React.FC = () => {
  const { activeRole } = useWms();

  if (activeRole === 'head') return <HeadDashboard />;
  if (activeRole === 'staff') return <StaffDashboard />;
  return <ManagementDashboard />;
};
